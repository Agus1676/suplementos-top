import {
  applyCors,
  checkRateLimit,
  isDbConfigured,
  getSql,
  createPool,
  mapOrdersWithItems,
  mapPublicOrderTracking,
} from './_lib/db.js';

function sanitizeText(val, maxLen = 140) {
  if (typeof val !== 'string') return '';
  return val.replace(/[<>]/g, '').trim().slice(0, maxLen);
}

function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 140;
}

function resolveShippingFeeFromSettings(settingsRow, deliveryMethod, subtotalInCents, shippingZone) {
  if (deliveryMethod === 'pickup' || shippingZone === 'interior') return 0;
  const freeThreshold = Number(settingsRow?.free_shipping_threshold_in_cents ?? 0);
  if (freeThreshold > 0 && subtotalInCents >= freeThreshold) return 0;

  const rates = settingsRow?.shipping_rates || {};
  const zoneMap = {
    caba: Number(rates.cabaInCents ?? 500000),
    gba1: Number(rates.gba1InCents ?? 670000),
    gba2: Number(rates.gba2InCents ?? 870000),
    gba3: Number(rates.gba3InCents ?? 970000),
  };
  if (shippingZone && zoneMap[shippingZone] != null) {
    return Math.max(0, Math.round(zoneMap[shippingZone]));
  }
  return Math.max(0, Math.round(Number(settingsRow?.flat_shipping_rate_in_cents ?? 500000)));
}

export default async function handler(req, res) {
  applyCors(req, res, 'GET, POST, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (!isDbConfigured()) {
    return res.status(200).json({ configured: false });
  }

  // GET /api/orders?orderNumber=ST-... or DNI — Public safe order tracking (PII masked)
  if (req.method === 'GET') {
    if (!checkRateLimit(req, res, 'orders-get', { max: 20, windowMs: 60_000 })) {
      return;
    }

    const rawQuery = sanitizeText(String(req.query?.orderNumber || ''), 40).replace(/^#/, '').trim();
    const orderNumber = rawQuery.toUpperCase();
    const dniDigits = rawQuery.replace(/\D/g, '');
    if (!orderNumber || (orderNumber.length < 4 && dniDigits.length < 6)) {
      return res.status(400).json({ error: 'Número de pedido o DNI inválido.' });
    }

    try {
      res.setHeader('Cache-Control', 'no-store');
      const sql = getSql();
      const orderRows =
        dniDigits.length >= 6 && !orderNumber.startsWith('ST-')
          ? await sql`
              SELECT * FROM orders
              WHERE REGEXP_REPLACE(customer_dni, '\D', '', 'g') = ${dniDigits}
                 OR UPPER(order_number) = ${orderNumber}
              ORDER BY created_at DESC
              LIMIT 20
            `
          : await sql`
              SELECT * FROM orders
              WHERE UPPER(order_number) = ${orderNumber}
              LIMIT 1
            `;

      if (orderRows.length === 0) {
        return res.status(404).json({ error: 'Pedido no encontrado.' });
      }

      const orderIds = orderRows.map((r) => r.id);
      const itemRows = await sql`
        SELECT * FROM order_items
        WHERE order_id = ANY(${orderIds}::text[])
      `;

      const mappedOrders = mapOrdersWithItems(orderRows, itemRows).map(mapPublicOrderTracking);
      return res.status(200).json({
        configured: true,
        order: mappedOrders[0],
        orders: mappedOrders,
      });
    } catch (err) {
      console.error('[api/orders GET] Error:', err);
      return res.status(500).json({ error: 'Error consultando el pedido.' });
    }
  }

  // POST /api/orders — Create order with server-enforced prices, stock & atomic transaction
  if (req.method === 'POST') {
    if (!checkRateLimit(req, res, 'orders-post', { max: 8, windowMs: 10 * 60_000 })) {
      return;
    }

    const body = req.body || {};
    const order = body.order || body;

    if (!order || typeof order !== 'object' || !Array.isArray(order.items) || order.items.length === 0 || order.items.length > 50) {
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

    if (!customerName || !isValidEmail(customerEmail) || !customerPhone) {
      return res.status(400).json({ error: 'Faltan datos obligatorios o válidos del comprador.' });
    }

    const pool = createPool();
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const { rows: settingsRows } = await client.query(
        `SELECT transfer_discount_percent, free_shipping_threshold_in_cents, flat_shipping_rate_in_cents, shipping_rates
         FROM store_settings WHERE id = 'default' LIMIT 1`
      );
      const settingsRow = settingsRows[0] || {};

      // Validate every item against authoritative DB prices & lock stock
      const verifiedItems = [];
      let serverSubtotalInCents = 0;
      let serverListSubtotalInCents = 0;

      for (let i = 0; i < order.items.length; i++) {
        const item = order.items[i];
        const qty = Math.max(1, Math.min(99, Math.round(Number(item.quantity || 1))));
        const itemId = sanitizeText(String(item.id || `${orderId}-item-${i + 1}`), 80);
        const variantId = sanitizeText(String(item.variantId || ''), 80);

        if (!variantId) {
          await client.query('ROLLBACK');
          return res.status(400).json({ error: 'Falta identificador de variante en un producto.' });
        }

        const { rows: vRows } = await client.query(
          `SELECT v.id, v.product_id, v.sku, v.title, v.price_in_cents, v.stock, p.name AS product_name
           FROM product_variants v
           JOIN products p ON p.id = v.product_id
           WHERE v.id = $1 AND p.status = 'published'
           FOR UPDATE`,
          [variantId]
        );

        if (vRows.length === 0) {
          await client.query('ROLLBACK');
          return res.status(400).json({ error: 'Uno de los productos del carrito ya no está disponible.' });
        }

        const v = vRows[0];
        const currentStock = Number(v.stock ?? 0);
        if (currentStock < qty) {
          await client.query('ROLLBACK');
          return res.status(409).json({
            error: `Stock insuficiente para ${v.product_name} (${v.title}). Disponible: ${currentStock}.`,
          });
        }

        const unitPrice = Math.max(0, Math.round(Number(v.price_in_cents)));
        const totalPrice = unitPrice * qty;
        serverSubtotalInCents += totalPrice;
        serverListSubtotalInCents += Math.round(unitPrice * 1.235) * qty;

        verifiedItems.push({
          itemId,
          productId: v.product_id,
          variantId: v.id,
          productName: v.product_name,
          variantTitle: v.title || 'Estándar',
          sku: v.sku || '',
          unitPrice,
          qty,
          totalPrice,
          nextStock: currentStock - qty,
        });
      }

      const isTransferOrCash =
        paymentMethod.toLowerCase().includes('transferencia') ||
        paymentMethod.toLowerCase().includes('efectivo');
      // Catalog prices (`serverSubtotalInCents`) are already the Transferencia / Efectivo price.
      // List / Mercado Pago price = Transferencia + 23.50% real markup per item.
      const listSubtotalInCents = serverListSubtotalInCents;
      const serverDiscountInCents = isTransferOrCash
        ? Math.max(0, listSubtotalInCents - serverSubtotalInCents)
        : 0;

      const shippingZone = sanitizeText(String(order.shippingAddress?.shippingZone || ''), 30);
      const serverShippingFeeInCents = resolveShippingFeeFromSettings(
        settingsRow,
        deliveryMethod,
        serverSubtotalInCents,
        shippingZone
      );
      const serverTotalInCents = Math.max(
        0,
        (isTransferOrCash ? serverSubtotalInCents : listSubtotalInCents) + serverShippingFeeInCents
      );

      // Public order creation always starts as pending/unfulfilled (never client-self-approved)
      await client.query(
        `INSERT INTO orders (
          id, order_number, customer_name, customer_email, customer_phone, customer_dni,
          delivery_method, shipping_address,
          subtotal_in_cents, shipping_fee_in_cents, discount_in_cents, total_in_cents,
          payment_status, fulfillment_status, payment_method, created_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6,
          $7, $8::jsonb,
          $9, $10, $11, $12,
          'pending', 'unfulfilled', $13, NOW()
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
          listSubtotalInCents,
          serverShippingFeeInCents,
          serverDiscountInCents,
          serverTotalInCents,
          paymentMethod,
        ]
      );

      for (const vi of verifiedItems) {
        await client.query(
          `INSERT INTO order_items (
            id, order_id, product_id, product_name, variant_id, variant_title,
            sku, unit_price_in_cents, quantity, total_price_in_cents
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
          ON CONFLICT (id) DO NOTHING`,
          [
            vi.itemId,
            orderId,
            vi.productId,
            vi.productName,
            vi.variantId,
            vi.variantTitle,
            vi.sku,
            vi.unitPrice,
            vi.qty,
            vi.totalPrice,
          ]
        );

        await client.query(
          `UPDATE product_variants SET stock = $1, updated_at = NOW() WHERE id = $2`,
          [vi.nextStock, vi.variantId]
        );
        await client.query(
          `INSERT INTO stock_movements (variant_id, product_id, movement_type, quantity_change, balance_after, reference_id, notes)
           VALUES ($1, $2, 'sale', $3, $4, $5, $6)`,
          [vi.variantId, vi.productId, -vi.qty, vi.nextStock, orderNumber, `Pedido ${orderNumber}`]
        );
      }

      await client.query('COMMIT');
      return res.status(201).json({
        configured: true,
        ok: true,
        orderId,
        orderNumber,
        totalInCents: serverTotalInCents,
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
