// Vercel Serverless Function: /api/create-preference
// Creates an official Mercado Pago Checkout Pro preference using MERCADOPAGO_ACCESS_TOKEN.
// Hardened with strict CORS, rate limiting, and server-side DB price verification.

import { applyCors, checkRateLimit, isDbConfigured, getSql } from './_lib/db.js';

function sanitizeText(val, maxLen = 100) {
  if (typeof val !== 'string') return '';
  return val
    .replace(/[<>'"`;(){}]/g, '')
    .trim()
    .slice(0, maxLen);
}

function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 120;
}

export default async function handler(req, res) {
  applyCors(req, res, 'POST, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!checkRateLimit(req, res, 'create-preference', { max: 10, windowMs: 5 * 60_000 })) {
    return;
  }

  const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!accessToken) {
    return res.status(200).json({
      configured: false,
      message: 'MERCADOPAGO_ACCESS_TOKEN no configurado aún en variables de entorno.',
    });
  }

  try {
    const { items, customer, shippingFeeInCents = 0, orderNumber, siteUrl } = req.body || {};

    if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
      return res.status(400).json({ error: 'Lista de productos inválida o vacía.' });
    }

    if (!customer || typeof customer !== 'object') {
      return res.status(400).json({ error: 'Datos de comprador inválidos.' });
    }

    const cleanFirstName = sanitizeText(customer.firstName, 60);
    const cleanLastName = sanitizeText(customer.lastName, 60);
    const cleanEmail = String(customer.email || '').trim().toLowerCase();
    const cleanPhone = String(customer.phone || '').replace(/[^\d+]/g, '').slice(0, 20);
    const cleanDni = String(customer.dni || '').replace(/\D/g, '').slice(0, 12);
    const cleanOrderNumber = sanitizeText(orderNumber || `ST-${Date.now().toString().slice(-6)}`, 30);

    if (!cleanFirstName || !cleanLastName) {
      return res.status(400).json({ error: 'Nombre y apellido requeridos.' });
    }

    if (!isValidEmail(cleanEmail)) {
      return res.status(400).json({ error: 'Email con formato inválido.' });
    }

    if (cleanDni.length < 6) {
      return res.status(400).json({ error: 'DNI inválido.' });
    }

    // Look up authoritative prices from Neon DB when configured
    const variantPriceMap = new Map();
    let listFactor = 0.9;
    if (isDbConfigured()) {
      const sql = getSql();
      const settingsRows = await sql`SELECT transfer_discount_percent FROM store_settings WHERE id = 'default' LIMIT 1`;
      const discountPct = Math.max(0, Math.min(50, Number(settingsRows[0]?.transfer_discount_percent ?? 10)));
      listFactor = Math.max(0.5, 1 - discountPct / 100);
      const variantIds = items
        .map((i) => sanitizeText(String(i.variantId || ''), 80))
        .filter(Boolean);
      if (variantIds.length > 0) {
        const rows = await sql`
          SELECT v.id, v.price_in_cents, v.title, p.name AS product_name
          FROM product_variants v
          JOIN products p ON p.id = v.product_id
          WHERE v.id = ANY(${variantIds}) AND p.status = 'published'
        `;
        for (const r of rows) {
          variantPriceMap.set(r.id, r);
        }
      }
    }

    const mpItems = [];
    for (const item of items) {
      const variantId = sanitizeText(String(item.variantId || ''), 80);
      const quantity = Math.round(Number(item.quantity));

      if (!Number.isFinite(quantity) || quantity < 1 || quantity > 99) {
        return res.status(400).json({ error: 'Cantidad de unidades inválida detectada.' });
      }

      const dbVariant = variantId ? variantPriceMap.get(variantId) : null;
      if (isDbConfigured() && variantPriceMap.size > 0 && !dbVariant) {
        return res.status(400).json({ error: 'Producto no encontrado o no disponible.' });
      }

      const priceCents = dbVariant
        ? Math.round(Number(dbVariant.price_in_cents) / listFactor)
        : Math.round(Number(item.priceInCents));

      if (!Number.isFinite(priceCents) || priceCents <= 0 || priceCents > 1000000000) {
        return res.status(400).json({ error: 'Monto de producto inválido detectado.' });
      }

      const cleanTitle = dbVariant
        ? sanitizeText(`${dbVariant.product_name} (${dbVariant.title})`, 120)
        : sanitizeText(`${item.productName || 'Producto'}${item.variantTitle ? ` (${item.variantTitle})` : ''}`, 120);

      mpItems.push({
        id: variantId || sanitizeText(String(item.productId || 'item'), 40),
        title: cleanTitle,
        unit_price: Number((priceCents / 100).toFixed(2)),
        quantity,
        currency_id: 'ARS',
      });
    }

    const cleanShippingFee = Math.round(Number(shippingFeeInCents));
    if (cleanShippingFee > 0 && cleanShippingFee <= 5000000) {
      mpItems.push({
        id: 'shipping',
        title: 'Envío a domicilio protegido',
        unit_price: Number((cleanShippingFee / 100).toFixed(2)),
        quantity: 1,
        currency_id: 'ARS',
      });
    }

    const baseOrigin =
      siteUrl && (siteUrl.startsWith('https://suplementos-top') || siteUrl.startsWith('http://localhost'))
        ? siteUrl
        : 'https://suplementos-top.vercel.app';

    const preferencePayload = {
      items: mpItems,
      payer: {
        name: cleanFirstName,
        surname: cleanLastName,
        email: cleanEmail,
        phone: { number: cleanPhone },
        identification: {
          type: 'DNI',
          number: cleanDni,
        },
      },
      external_reference: cleanOrderNumber,
      statement_descriptor: 'SUPLEMENTOS TOP',
      back_urls: {
        success: `${baseOrigin}/pago-resultado?orden=${encodeURIComponent(cleanOrderNumber)}&status=approved`,
        pending: `${baseOrigin}/pago-resultado?orden=${encodeURIComponent(cleanOrderNumber)}&status=pending`,
        failure: `${baseOrigin}/pago-resultado?orden=${encodeURIComponent(cleanOrderNumber)}&status=rejected`,
      },
      auto_return: 'approved',
      notification_url: `${baseOrigin}/api/mercadopago-webhook`,
    };

    const mpResponse = await fetch('https://api.mercadopago.com/checkout/preferences', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(preferencePayload),
    });

    const mpData = await mpResponse.json();

    if (!mpResponse.ok || !mpData.init_point) {
      return res.status(502).json({
        error: 'Error creando preferencia en Mercado Pago',
        details: mpData?.message || 'Error de pasarela',
      });
    }

    return res.status(200).json({
      configured: true,
      preferenceId: mpData.id,
      initPoint: mpData.init_point,
      sandboxInitPoint: mpData.sandbox_init_point,
    });
  } catch (err) {
    return res.status(500).json({ error: 'Error procesando solicitud de pago' });
  }
}
