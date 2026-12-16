import {
  applyCors,
  isDbConfigured,
  getSql,
  createPool,
  requireAdmin,
  fetchStorefrontPayload,
  mapOrdersWithItems,
  getOwnerNotificationEmail,
  ensureAdminSecurityTable,
  generateBase32Secret,
  verifyTotpCode,
  get2faStatus,
  escapeHtml,
} from './_lib/db.js';

async function upsertProductInTx(client, p, sortOrder = 0) {
  const variants = Array.isArray(p.variants) ? p.variants : [];
  const computedBasePrice =
    variants.length > 0
      ? Math.min(...variants.map((v) => Math.max(0, Math.round(Number(v.priceInCents || 0)))))
      : Math.max(0, Math.round(Number(p.basePriceInCents || 0)));

  await client.query(
    `INSERT INTO products (
      id, category_id, name, slug, tagline, description, brand, status,
      base_price_in_cents, compare_at_price_in_cents,
      is_featured, is_new_arrival, is_best_seller,
      rating, review_count, serving_info,
      nutritional_highlights, nutritional_table, how_to_use, ingredients, sort_order, updated_at
    ) VALUES (
      $1, $2, $3, $4, $5, $6, $7, $8,
      $9, $10,
      $11, $12, $13,
      $14, $15, $16,
      $17::jsonb, $18::jsonb, $19, $20, $21, NOW()
    )
    ON CONFLICT (id) DO UPDATE SET
      category_id = EXCLUDED.category_id,
      name = EXCLUDED.name,
      slug = EXCLUDED.slug,
      tagline = EXCLUDED.tagline,
      description = EXCLUDED.description,
      brand = EXCLUDED.brand,
      status = EXCLUDED.status,
      base_price_in_cents = EXCLUDED.base_price_in_cents,
      compare_at_price_in_cents = EXCLUDED.compare_at_price_in_cents,
      is_featured = EXCLUDED.is_featured,
      is_new_arrival = EXCLUDED.is_new_arrival,
      is_best_seller = EXCLUDED.is_best_seller,
      rating = EXCLUDED.rating,
      review_count = EXCLUDED.review_count,
      serving_info = EXCLUDED.serving_info,
      nutritional_highlights = EXCLUDED.nutritional_highlights,
      nutritional_table = EXCLUDED.nutritional_table,
      how_to_use = EXCLUDED.how_to_use,
      ingredients = EXCLUDED.ingredients,
      updated_at = NOW()`,
    [
      p.id,
      p.categoryId || p.category?.id || 'cat-proteinas',
      p.name,
      p.slug,
      p.tagline || '',
      p.description || '',
      p.brand || 'Star Nutrition',
      p.status || 'published',
      computedBasePrice,
      p.compareAtPriceInCents != null ? Math.round(Number(p.compareAtPriceInCents)) : null,
      Boolean(p.isFeatured),
      Boolean(p.isNewArrival),
      Boolean(p.isBestSeller),
      Number(p.rating ?? 5),
      Math.round(Number(p.reviewCount ?? 0)),
      p.servingInfo || null,
      JSON.stringify(p.nutritionalHighlights || []),
      JSON.stringify(p.nutritionalTable || []),
      p.howToUse || null,
      p.ingredients || null,
      sortOrder,
    ]
  );

  // Replace images cleanly
  await client.query('DELETE FROM product_images WHERE product_id = $1', [p.id]);
  const images = Array.isArray(p.images) ? p.images : [];
  for (let i = 0; i < images.length; i++) {
    const img = images[i];
    await client.query(
      `INSERT INTO product_images (id, product_id, url, alt_text, sort_order)
       VALUES ($1, $2, $3, $4, $5)`,
      [img.id || `${p.id}-img-${i}`, p.id, img.url, img.altText || p.name, img.sortOrder ?? i]
    );
  }

  // Sync variants (upsert kept ones, remove deleted ones)
  const keptVariantIds = [];
  for (let i = 0; i < variants.length; i++) {
    const v = variants[i];
    const vid = v.id || `${p.id}-var-${i + 1}`;
    keptVariantIds.push(vid);
    await client.query(
      `INSERT INTO product_variants (
        id, product_id, sku, title, flavor, size,
        price_in_cents, compare_at_price_in_cents, stock, weight_grams, is_default, sort_order, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW())
      ON CONFLICT (id) DO UPDATE SET
        sku = EXCLUDED.sku,
        title = EXCLUDED.title,
        flavor = EXCLUDED.flavor,
        size = EXCLUDED.size,
        price_in_cents = EXCLUDED.price_in_cents,
        compare_at_price_in_cents = EXCLUDED.compare_at_price_in_cents,
        stock = EXCLUDED.stock,
        weight_grams = EXCLUDED.weight_grams,
        is_default = EXCLUDED.is_default,
        sort_order = EXCLUDED.sort_order,
        updated_at = NOW()`,
      [
        vid,
        p.id,
        v.sku || `SKU-${vid.slice(-6).toUpperCase()}`,
        v.title || 'Estándar',
        v.flavor || null,
        v.size || null,
        Math.max(0, Math.round(Number(v.priceInCents || 0))),
        v.compareAtPriceInCents != null ? Math.round(Number(v.compareAtPriceInCents)) : null,
        Math.max(0, Math.round(Number(v.stock ?? 0))),
        v.weightGrams != null ? Math.round(Number(v.weightGrams)) : 1000,
        Boolean(v.isDefault),
        i,
      ]
    );
  }

  if (keptVariantIds.length > 0) {
    await client.query(
      `DELETE FROM product_variants WHERE product_id = $1 AND NOT (id = ANY($2::text[]))`,
      [p.id, keptVariantIds]
    );
  } else {
    await client.query('DELETE FROM product_variants WHERE product_id = $1', [p.id]);
  }
}

export default async function handler(req, res) {
  applyCors(req, res, 'GET, POST, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  res.setHeader('Cache-Control', 'no-store');

  if (!requireAdmin(req, res)) {
    return;
  }

  if (!isDbConfigured()) {
    return res.status(503).json({ error: 'Base de datos no configurada.' });
  }

  // GET /api/admin — Returns full admin dataset (all products including drafts + all orders + settings)
  if (req.method === 'GET') {
    try {
      const sql = getSql();
      const [storeData, orderRows, itemRows, twoFa] = await Promise.all([
        fetchStorefrontPayload(sql, { includeAllStatuses: true }),
        sql`SELECT * FROM orders ORDER BY created_at DESC LIMIT 500`,
        sql`SELECT * FROM order_items`,
        get2faStatus(sql),
      ]);

      const orders = mapOrdersWithItems(orderRows, itemRows);

      return res.status(200).json({
        ok: true,
        ...storeData,
        orders,
        twoFactorEnabled: twoFa.enabled,
        twoFactorSource: twoFa.source,
      });
    } catch (err) {
      console.error('[api/admin GET] Error:', err);
      return res.status(500).json({ error: 'Error obteniendo datos administrativos.' });
    }
  }

  // POST /api/admin — Authenticated mutations
  if (req.method === 'POST') {
    const { action, payload } = req.body || {};

    try {
      const sql = getSql();

      switch (action) {
        case 'update_stock': {
          const { productId, variantId, newStock } = payload || {};
          const cleanStock = Math.max(0, Math.round(Number(newStock ?? 0)));
          const existing = await sql`SELECT stock, product_id FROM product_variants WHERE id = ${variantId} LIMIT 1`;
          if (existing.length === 0) {
            return res.status(404).json({ error: 'Variante no encontrada.' });
          }
          const prevStock = Number(existing[0].stock ?? 0);
          await sql`
            UPDATE product_variants
            SET stock = ${cleanStock}, updated_at = NOW()
            WHERE id = ${variantId}
          `;
          await sql`
            INSERT INTO stock_movements (variant_id, product_id, movement_type, quantity_change, balance_after, notes)
            VALUES (${variantId}, ${productId || existing[0].product_id}, 'admin_edit', ${cleanStock - prevStock}, ${cleanStock}, 'Ajuste manual desde Panel Admin')
          `;
          return res.status(200).json({ ok: true });
        }

        case 'add_product':
        case 'update_product': {
          const product = payload?.product;
          if (!product || !product.id || !product.name) {
            return res.status(400).json({ error: 'Datos de producto incompletos.' });
          }
          const pool = createPool();
          const client = await pool.connect();
          try {
            await client.query('BEGIN');
            const sortOrder = action === 'add_product' ? -1 : 0;
            await upsertProductInTx(client, product, sortOrder);
            await client.query('COMMIT');
          } catch (txErr) {
            await client.query('ROLLBACK').catch(() => {});
            throw txErr;
          } finally {
            client.release();
            await pool.end().catch(() => {});
          }
          return res.status(200).json({ ok: true });
        }

        case 'delete_product': {
          const { productId } = payload || {};
          if (!productId) {
            return res.status(400).json({ error: 'Falta productId.' });
          }
          await sql`DELETE FROM products WHERE id = ${productId}`;
          return res.status(200).json({ ok: true });
        }

        case 'bulk_price_adjustment': {
          const {
            targetCategory = 'all',
            targetBrand = 'all',
            direction = 'increase',
            type = 'percent',
            amount = 0,
            roundHundreds = true,
          } = payload || {};

          const numericAmount = Number(amount);
          if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
            return res.status(400).json({ error: 'Monto de ajuste inválido.' });
          }

          const pool = createPool();
          const client = await pool.connect();
          try {
            await client.query('BEGIN');

            const { rows: matchingProducts } = await client.query(
              `SELECT p.id, p.category_id, c.slug AS category_slug, p.brand
               FROM products p
               LEFT JOIN categories c ON c.id = p.category_id`
            );

            const targetProductIds = matchingProducts
              .filter((p) => {
                if (targetCategory !== 'all' && p.category_slug !== targetCategory && p.category_id !== targetCategory) {
                  return false;
                }
                if (targetBrand !== 'all' && String(p.brand || '').toLowerCase() !== String(targetBrand).toLowerCase()) {
                  return false;
                }
                return true;
              })
              .map((p) => p.id);

            if (targetProductIds.length > 0) {
              const { rows: variantRows } = await client.query(
                `SELECT id, product_id, price_in_cents FROM product_variants WHERE product_id = ANY($1::text[])`,
                [targetProductIds]
              );

              const minByProduct = new Map();

              for (const v of variantRows) {
                let price = Number(v.price_in_cents);
                if (type === 'percent') {
                  const factor = direction === 'increase' ? 1 + numericAmount / 100 : Math.max(0.1, 1 - numericAmount / 100);
                  price = Math.round(price * factor);
                } else {
                  const deltaCents = Math.round(numericAmount * 100);
                  price = direction === 'increase' ? price + deltaCents : Math.max(10000, price - deltaCents);
                }

                if (roundHundreds) {
                  const pesos = price / 100;
                  price = Math.round(pesos / 100) * 100 * 100;
                }

                await client.query(
                  `UPDATE product_variants SET price_in_cents = $1, updated_at = NOW() WHERE id = $2`,
                  [price, v.id]
                );

                const curMin = minByProduct.get(v.product_id);
                if (curMin == null || price < curMin) {
                  minByProduct.set(v.product_id, price);
                }
              }

              for (const [prodId, minPrice] of minByProduct.entries()) {
                await client.query(
                  `UPDATE products SET base_price_in_cents = $1, updated_at = NOW() WHERE id = $2`,
                  [minPrice, prodId]
                );
              }
            }

            await client.query('COMMIT');
            return res.status(200).json({ ok: true, updatedProducts: targetProductIds.length });
          } catch (txErr) {
            await client.query('ROLLBACK').catch(() => {});
            throw txErr;
          } finally {
            client.release();
            await pool.end().catch(() => {});
          }
        }

        case 'update_order_status': {
          const { orderId, paymentStatus, fulfillmentStatus, trackingNumber, shippingCarrier } = payload || {};
          if (!orderId) {
            return res.status(400).json({ error: 'Falta orderId.' });
          }

          const prevRows = await sql`
            SELECT order_number, customer_name, customer_email, total_in_cents, delivery_method, payment_status
            FROM orders WHERE id = ${orderId} LIMIT 1
          `;
          const prevOrder = prevRows[0];

          await sql`
            UPDATE orders
            SET
              payment_status = COALESCE(${paymentStatus || null}, payment_status),
              fulfillment_status = COALESCE(${fulfillmentStatus || null}, fulfillment_status),
              tracking_number = COALESCE(${trackingNumber !== undefined ? trackingNumber : null}, tracking_number),
              shipping_carrier = COALESCE(${shippingCarrier !== undefined ? shippingCarrier : null}, shipping_carrier),
              updated_at = NOW()
            WHERE id = ${orderId}
          `;

          // Email #2 al comprador cuando el administrador aprueba el pago (ej. transferencia verificada)
          const resendApiKey = process.env.RESEND_API_KEY;
          let emailSent = false;
          let emailError = null;
          if (
            paymentStatus === 'approved' &&
            prevOrder &&
            prevOrder.payment_status !== 'approved' &&
            prevOrder.customer_email &&
            resendApiKey
          ) {
            const totalARS = new Intl.NumberFormat('es-AR', {
              style: 'currency',
              currency: 'ARS',
              maximumFractionDigits: 0,
            }).format(Number(prevOrder.total_in_cents || 0) / 100);
            const fromAddress = process.env.EMAIL_FROM || 'Suplementos Top <onboarding@resend.dev>';
            try {
              const emailRes = await fetch('https://api.resend.com/emails', {
                method: 'POST',
                headers: {
                  Authorization: `Bearer ${resendApiKey}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  from: fromAddress,
                  to: [prevOrder.customer_email],
                  subject: `✅ ¡Pago Aprobado! Pedido #${prevOrder.order_number} — Suplementos Top`,
                  html: `
                    <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:600px;margin:0 auto;background:#FFFFFF;border:1px solid #E4E4E7;border-radius:8px;overflow:hidden;">
                      <div style="background:#166534;color:#FFFFFF;padding:20px 24px;">
                        <h1 style="margin:0;font-size:20px;">¡Confirmamos tu pago con éxito!</h1>
                        <div style="font-size:13px;opacity:0.9;margin-top:4px;">Pedido #${escapeHtml(prevOrder.order_number)}</div>
                      </div>
                      <div style="padding:24px;font-size:14px;color:#27272A;line-height:1.6;">
                        <p>Hola <strong>${escapeHtml(prevOrder.customer_name || 'Cliente')}</strong>, ya acreditamos tu pago por <strong>${escapeHtml(totalARS)}</strong> correspondiente al pedido <strong>#${escapeHtml(prevOrder.order_number)}</strong>.</p>
                        <p>${prevOrder.delivery_method === 'pickup' ? 'Ya estamos preparando tu pedido para que retires en Pres. José E. Uriburu 1163 (Gimnasio Top Shape, Recoleta).' : 'Ya estamos preparando tu pedido para despacharlo a tu domicilio.'}</p>
                        <p>Podés seguir el estado en cualquier momento usando tu número de pedido <strong>#${escapeHtml(prevOrder.order_number)}</strong> o tu DNI en <a href="https://suplementos-top.vercel.app/seguimiento" style="color:#166534;font-weight:700;">Seguimiento de Pedido</a>.</p>
                      </div>
                    </div>
                  `,
                }),
              });
              if (emailRes.ok) {
                emailSent = true;
              } else {
                const errJson = await emailRes.json().catch(() => ({}));
                emailError = errJson?.message || `Resend HTTP ${emailRes.status}`;
                console.error('[api/admin] Email #2 Resend error:', emailError);
              }
            } catch (mailErr) {
              emailError = mailErr?.message || 'Error de red enviando email';
              console.error('[api/admin] Email #2 fetch error:', emailError);
            }
          }

          return res.status(200).json({ ok: true, emailSent, emailError });
        }

        case 'update_settings': {
          const s = payload?.settings;
          if (!s || typeof s !== 'object') {
            return res.status(400).json({ error: 'Configuración inválida.' });
          }
          await sql`
            INSERT INTO store_settings (
              id, store_name, legal_name, support_phone, support_email,
              instagram, instagram_handle, instagram_reel_urls,
              google_reviews_url, google_write_review_url, google_rating, google_reviews,
              hours_description, pickup_address, dispatch_address,
              free_shipping_threshold_in_cents, flat_shipping_rate_in_cents,
              shipping_rates, transfer_discount_percent, bank_alias, bank_cvu, bank_holder, updated_at
            ) VALUES (
              'default',
              ${s.storeName || 'Suplementos Top'},
              ${s.legalName || 'Suplementos Top Argentina'},
              ${s.supportPhone || '+54 9 11 6565-2990'},
              ${s.supportEmail || 'suplementostopparg@gmail.com'},
              ${s.instagram || ''},
              ${s.instagramHandle || '@suplementos_topp'},
              ${JSON.stringify(s.instagramReelUrls || [])}::jsonb,
              ${s.googleReviewsUrl || ''},
              ${s.googleWriteReviewUrl || 'https://www.google.com/search?kgmid=/g/11zzzv7wvh&hl=es-419&q=Suplementos+Top#lkt=LocalPoiReviews'},
              ${s.googleRating || '5.0'},
              ${JSON.stringify(s.googleReviews || [])}::jsonb,
              ${s.hoursDescription || ''},
              ${s.pickupAddress || ''},
              ${s.dispatchAddress || ''},
              ${Math.max(0, Math.round(Number(s.freeShippingThresholdInCents ?? 0)))},
              ${Math.max(0, Math.round(Number(s.flatShippingRateInCents ?? 500000)))},
              ${JSON.stringify(s.shippingRates || {})}::jsonb,
              ${Math.max(0, Math.min(50, Math.round(Number(s.transferDiscountPercent ?? 10))))},
              ${s.bankAlias || 'Suplementos.top'},
              ${s.bankCvu || '0000076500000020117357'},
              ${s.bankHolder || 'Camila Cettour'},
              NOW()
            )
            ON CONFLICT (id) DO UPDATE SET
              store_name = EXCLUDED.store_name,
              legal_name = EXCLUDED.legal_name,
              support_phone = EXCLUDED.support_phone,
              support_email = EXCLUDED.support_email,
              instagram = EXCLUDED.instagram,
              instagram_handle = EXCLUDED.instagram_handle,
              instagram_reel_urls = EXCLUDED.instagram_reel_urls,
              google_reviews_url = EXCLUDED.google_reviews_url,
              google_write_review_url = EXCLUDED.google_write_review_url,
              google_rating = EXCLUDED.google_rating,
              google_reviews = EXCLUDED.google_reviews,
              hours_description = EXCLUDED.hours_description,
              pickup_address = EXCLUDED.pickup_address,
              dispatch_address = EXCLUDED.dispatch_address,
              free_shipping_threshold_in_cents = EXCLUDED.free_shipping_threshold_in_cents,
              flat_shipping_rate_in_cents = EXCLUDED.flat_shipping_rate_in_cents,
              shipping_rates = EXCLUDED.shipping_rates,
              transfer_discount_percent = EXCLUDED.transfer_discount_percent,
              bank_alias = EXCLUDED.bank_alias,
              bank_cvu = EXCLUDED.bank_cvu,
              bank_holder = EXCLUDED.bank_holder,
              updated_at = NOW()
          `;
          return res.status(200).json({ ok: true });
        }

        case 'test_order_email': {
          const resendApiKey = process.env.RESEND_API_KEY;
          if (!resendApiKey) {
            return res.status(200).json({
              ok: false,
              error: 'Falta configurar RESEND_API_KEY en las variables de entorno de Vercel.',
            });
          }

          const targetEmail =
            (payload?.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(payload.email).trim())
              ? String(payload.email).trim()
              : await getOwnerNotificationEmail(sql));

          const fromAddress = process.env.EMAIL_FROM || 'Suplementos Top <onboarding@resend.dev>';
          const testRes = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${resendApiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              from: fromAddress,
              to: [targetEmail],
              subject: '✅ Prueba de Aviso de Venta — Suplementos Top',
              html: `
                <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:560px;margin:0 auto;border:1px solid #E2E8F0;border-radius:10px;overflow:hidden;">
                  <div style="background:#0F172A;color:#FFFFFF;padding:18px 22px;">
                    <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#86EFAC;">Suplementos Top • Notificaciones</div>
                    <h2 style="margin:6px 0 0;font-size:19px;">Aviso de Venta Configurado Correctamente</h2>
                  </div>
                  <div style="padding:20px 22px;font-size:14px;color:#334155;line-height:1.6;">
                    <p>Este es un email de prueba enviado desde el Panel Administrador.</p>
                    <p>Cada vez que un cliente realice una compra por <strong>Transferencia Bancaria</strong> o acredite un pago por <strong>Mercado Pago</strong>, recibirás la planilla completa del pedido en <strong>${targetEmail}</strong>.</p>
                  </div>
                </div>
              `,
            }),
          });

          const testData = await testRes.json().catch(() => ({}));
          if (!testRes.ok) {
            return res.status(200).json({
              ok: false,
              intendedEmail: targetEmail,
              error: testData?.message || `Error Resend (${testRes.status})`,
            });
          }

          return res.status(200).json({
            ok: true,
            deliveredTo: targetEmail,
            id: testData?.id,
          });
        }

        case 'setup_2fa': {
          const twoFa = await get2faStatus(sql);
          if (twoFa.source === 'env' && twoFa.enabled) {
            return res.status(400).json({ error: '2FA ya está gestionado por variable de entorno ADMIN_TOTP_SECRET.' });
          }
          await ensureAdminSecurityTable(sql);
          const secret = generateBase32Secret(20);
          await sql`
            INSERT INTO admin_security (id, totp_enabled, totp_secret, updated_at)
            VALUES ('default', FALSE, ${secret}, NOW())
            ON CONFLICT (id) DO UPDATE SET
              totp_secret = EXCLUDED.totp_secret,
              totp_enabled = FALSE,
              updated_at = NOW()
          `;
          const otpauthUrl = `otpauth://totp/Suplementos%20Top:Admin?secret=${secret}&issuer=Suplementos%20Top&algorithm=SHA1&digits=6&period=30`;
          return res.status(200).json({ ok: true, secret, otpauthUrl });
        }

        case 'enable_2fa': {
          const code = String(payload?.code || '').trim();
          await ensureAdminSecurityTable(sql);
          const rows = await sql`SELECT totp_secret FROM admin_security WHERE id = 'default' LIMIT 1`;
          const secret = rows[0]?.totp_secret;
          if (!secret) {
            return res.status(400).json({ error: 'Primero generá el código QR de 2FA.' });
          }
          if (!verifyTotpCode(secret, code)) {
            return res.status(400).json({ error: 'Código de 6 dígitos incorrecto. Verificá la hora de tu teléfono.' });
          }
          await sql`
            UPDATE admin_security SET totp_enabled = TRUE, updated_at = NOW() WHERE id = 'default'
          `;
          return res.status(200).json({ ok: true, twoFactorEnabled: true });
        }

        case 'disable_2fa': {
          const code = String(payload?.code || '').trim();
          const twoFa = await get2faStatus(sql);
          if (twoFa.source === 'env') {
            return res.status(400).json({ error: '2FA está forzado por ADMIN_TOTP_SECRET en Vercel.' });
          }
          if (twoFa.enabled && !verifyTotpCode(twoFa.secret, code)) {
            return res.status(400).json({ error: 'Ingresá tu código actual de 6 dígitos para desactivar 2FA.' });
          }
          await ensureAdminSecurityTable(sql);
          await sql`
            UPDATE admin_security SET totp_enabled = FALSE, totp_secret = NULL, updated_at = NOW() WHERE id = 'default'
          `;
          return res.status(200).json({ ok: true, twoFactorEnabled: false });
        }

        case 'reset_factory_products': {
          const products = Array.isArray(payload?.products) ? payload.products : [];
          if (products.length === 0) {
            return res.status(400).json({ error: 'Lista de productos de fábrica vacía.' });
          }
          const pool = createPool();
          const client = await pool.connect();
          try {
            await client.query('BEGIN');
            await client.query('DELETE FROM products');
            for (let i = 0; i < products.length; i++) {
              await upsertProductInTx(client, products[i], i);
            }
            await client.query('COMMIT');
          } catch (txErr) {
            await client.query('ROLLBACK').catch(() => {});
            throw txErr;
          } finally {
            client.release();
            await pool.end().catch(() => {});
          }
          return res.status(200).json({ ok: true, count: products.length });
        }

        default:
          return res.status(400).json({ error: `Acción desconocida: ${action}` });
      }
    } catch (err) {
      console.error(`[api/admin POST ${action}] Error:`, err);
      return res.status(500).json({ error: 'Error aplicando el cambio en la base de datos.' });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
