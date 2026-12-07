import { applyCors, isDbConfigured, getSql, createPool, mapOrdersWithItems } from './_lib/db.js';

function sanitizeText(val, maxLen = 140) {
  if (typeof val !== 'string') return '';
  return val.replace(/[<>]/g, '').trim().slice(0, maxLen);
}

export default async function handler(req, res) {
  applyCors(req, res, 'GET, POST, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (!isDbConfigured()) {
    return res.status(200).json({ configured: false });
  }

  // GET /api/orders?orderNumber=ST-2026-XXXX — Public safe order tracking
  if (req.method === 'GET') {
    const orderNumber = sanitizeText(String(req.query?.orderNumber || ''), 40).toUpperCase();
    if (!orderNumber || orderNumber.length < 4) {
      return res.status(400).json({ error: 'Número de pedido inválido.' });
    }

    try {
      res.setHeader('Cache-Control', 'no-store');
      const sql = getSql();
      const orderRows = await sql`
        SELECT * FROM orders
        WHERE UPPER(order_number) = ${orderNumber}
        LIMIT 1
      `;

      if (orderRows.length === 0) {
        return res.status(404).json({ error: 'Pedido no encontrado.' });
      }

      const itemRows = await sql`
        SELECT * FROM order_items
        WHERE order_id = ${orderRows[0].id}
      `;

      const [mapped] = mapOrdersWithItems(orderRows, itemRows);
      return res.status(200).json({ configured: true, order: mapped });
    } catch (err) {
      console.error('[api/orders GET] Error:', err);
      return res.status(500).json({ error: 'Error consultando el pedido.' });
    }
  }

  // POST /api/orders — Create order & atomically decrement stock in PostgreSQL transaction
  if (req.method === 'POST') {
    const body = req.body || {};
    const order = body.order || body;

    if (!order || typeof order !== 'object' || !Array.isArray(order.items) || order.items.length === 0) {
      return res.status(400).json({ error: 'El pedido no contiene productos válidos.' });
    }

    const orderId = sanitizeText(String(order.id || `ord-${Date.now()}`), 64);
    const orderNumber = sanitizeText(String(order.orderNumber || `ST-${Date.now().toString().slice(-6)}`), 40);
    const customerName = sanitizeText(String(order.customerName || ''), 120);
    const customerEmail = sanitizeText(String(order.customerEmail || ''), 140).toLowerCase();
    const customerPhone = sanitizeText(String(order.customerPhone || ''), 40);
    const customerDni = sanitizeText(String(order.customerDni || ''), 24);
    const deliveryMethod = order.deliveryMethod === 'pickup' ? 'pickup' : 'shipping';
    const paymentMethod = sanitizeText(String(order.paymentMethod || 'Transferencia Bancaria'), 80);

    if (!customerName || !customerEmail || !customerPhone) {
      return res.status(400).json({ error: 'Faltan datos obligatorios del comprador.' });
    }

    const allowedPaymentStatuses = new Set(['pending', 'approved', 'rejected', 'refunded', 'cancelled']);
    const allowedFulfillmentStatuses = new Set([
      'unfulfilled',
      'preparing',
      'ready_for_pickup',
      'shipped',
      'delivered',
      'cancelled',
    ]);

    const paymentStatus = allowedPaymentStatuses.has(order.paymentStatus) ? order.paymentStatus : 'pending';
    const fulfillmentStatus = allowedFulfillmentStatuses.has(order.fulfillmentStatus)
      ? order.fulfillmentStatus
      : 'unfulfilled';

    const subtotalInCents = Math.max(0, Math.round(Number(order.subtotalInCents || 0)));
    const shippingFeeInCents = Math.max(0, Math.round(Number(order.shippingFeeInCents || 0)));
    const discountInCents = Math.max(0, Math.round(Number(order.discountInCents || 0)));
    const totalInCents = Math.max(0, Math.round(Number(order.totalInCents || 0)));

    const pool = createPool();
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      // Insert order record
      await client.query(
        `INSERT INTO orders (
          id, order_number, customer_name, customer_email, customer_phone, customer_dni,
          delivery_method, shipping_address,
          subtotal_in_cents, shipping_fee_in_cents, discount_in_cents, total_in_cents,
          payment_status, fulfillment_status, payment_method, mercadopago_payment_id,
          tracking_number, shipping_carrier, created_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6,
          $7, $8::jsonb,
          $9, $10, $11, $12,
          $13, $14, $15, $16,
          $17, $18, COALESCE($19::timestamptz, NOW())
        )
        ON CONFLICT (order_number) DO NOTHING`,
        [
          orderId,
          orderNumber,
          customerName,
          customerEmail,
          customerPhone,
          customerDni || '-',
          deliveryMethod,
          order.shippingAddress ? JSON.stringify(order.shippingAddress) : null,
          subtotalInCents,
          shippingFeeInCents,
          discountInCents,
          totalInCents,
          paymentStatus,
          fulfillmentStatus,
          paymentMethod,
          order.mercadopagoPaymentId ? sanitizeText(String(order.mercadopagoPaymentId), 80) : null,
          order.trackingNumber ? sanitizeText(String(order.trackingNumber), 80) : null,
          order.shippingCarrier ? sanitizeText(String(order.shippingCarrier), 80) : null,
          order.createdAt || null,
        ]
      );

      // Insert order items & atomically lock/decrement variant stock
      for (let i = 0; i < order.items.length; i++) {
        const item = order.items[i];
        const qty = Math.max(1, Math.min(99, Math.round(Number(item.quantity || 1))));
        const unitPrice = Math.max(0, Math.round(Number(item.unitPriceInCents || 0)));
        const totalPrice = Math.max(0, Math.round(Number(item.totalPriceInCents || unitPrice * qty)));
        const itemId = sanitizeText(String(item.id || `${orderId}-item-${i + 1}`), 80);
        const productId = sanitizeText(String(item.productId || ''), 80);
        const variantId = sanitizeText(String(item.variantId || ''), 80);
        const productName = sanitizeText(String(item.productName || 'Producto'), 180);
        const variantTitle = sanitizeText(String(item.variantTitle || 'Estándar'), 140);
        const sku = sanitizeText(String(item.sku || ''), 60);

        await client.query(
          `INSERT INTO order_items (
            id, order_id, product_id, product_name, variant_id, variant_title,
            sku, unit_price_in_cents, quantity, total_price_in_cents
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
          ON CONFLICT (id) DO NOTHING`,
          [itemId, orderId, productId, productName, variantId, variantTitle, sku, unitPrice, qty, totalPrice]
        );

        // Lock variant row and decrement stock atomically
        if (variantId) {
          const { rows: vRows } = await client.query(
            `SELECT id, product_id, stock FROM product_variants WHERE id = $1 FOR UPDATE`,
            [variantId]
          );
          if (vRows.length > 0) {
            const currentStock = Number(vRows[0].stock ?? 0);
            const nextStock = Math.max(0, currentStock - qty);
            await client.query(
              `UPDATE product_variants SET stock = $1, updated_at = NOW() WHERE id = $2`,
              [nextStock, variantId]
            );
            await client.query(
              `INSERT INTO stock_movements (variant_id, product_id, movement_type, quantity_change, balance_after, reference_id, notes)
               VALUES ($1, $2, 'sale', $3, $4, $5, $6)`,
              [variantId, vRows[0].product_id, -qty, nextStock, orderNumber, `Pedido ${orderNumber}`]
            );
          }
        }
      }

      await client.query('COMMIT');
      return res.status(201).json({
        configured: true,
        ok: true,
        orderId,
        orderNumber,
      });
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      console.error('[api/orders POST] Error:', err);
      return res.status(500).json({ error: 'Error guardando el pedido en la base de datos.' });
    } finally {
      client.release();
      await pool.end().catch(() => {});
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
