// Vercel Serverless Function: /api/send-order-email
// Sends the complete dispatch sheet to suplementostopparg@gmail.com (and buyer confirmation) via Resend API.
// Hardened with strict CORS, rate limiting, anti-relay DB verification, and XSS/header-injection defenses.

import {
  applyCors,
  checkRateLimit,
  isDbConfigured,
  getSql,
  getOwnerNotificationEmail,
  extractBearerToken,
  verifyAdminToken,
  escapeHtml,
} from './_lib/db.js';

const FALLBACK_OWNER_EMAIL = process.env.OWNER_EMAIL || 'suplementostopparg@gmail.com';

function stripHeaderControl(str, maxLen = 140) {
  return String(str || '').replace(/[\r\n\t]/g, ' ').trim().slice(0, maxLen);
}

function buildOwnerHtml(order) {
  const isPickup = order.deliveryMethod === 'pickup';
  const itemsRows = (order.items || [])
    .map(
      (item) => `
      <tr>
        <td style="padding:10px 12px;border-bottom:1px solid #E4E4E7;font-size:14px;color:#18181B;">
          <strong>${escapeHtml(item.productName)}</strong><br/>
          <span style="font-size:12px;color:#71717A;">${escapeHtml(item.variantTitle || '')} ${item.sku ? `(SKU: ${escapeHtml(item.sku)})` : ''}</span>
        </td>
        <td style="padding:10px 12px;border-bottom:1px solid #E4E4E7;font-size:14px;text-align:center;color:#18181B;font-weight:700;">
          x${Math.max(1, Math.min(99, Number(item.quantity) || 1))}
        </td>
        <td style="padding:10px 12px;border-bottom:1px solid #E4E4E7;font-size:14px;text-align:right;color:#18181B;font-weight:700;">
          ${escapeHtml(item.totalFormatted || '')}
        </td>
      </tr>`
    )
    .join('');

  const buyerWa = String(order.customerPhone || '').replace(/\D/g, '');

  return `
  <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:640px;margin:0 auto;background:#FFFFFF;border:1px solid #E4E4E7;border-radius:8px;overflow:hidden;">
    <div style="background:#18181B;color:#FFFFFF;padding:20px 24px;">
      <div style="font-size:12px;text-transform:uppercase;letter-spacing:1px;color:#A1A1AA;">Suplementos Top — Alerta de Venta</div>
      <h1 style="margin:6px 0 0;font-size:22px;">Nuevo Pedido #${escapeHtml(order.orderNumber)}</h1>
    </div>

    <div style="padding:24px;">
      <div style="background:#F0FDF4;border:1px solid #BBF7D0;border-radius:6px;padding:14px 16px;margin-bottom:20px;">
        <div style="font-size:13px;color:#166534;font-weight:700;">
          Medio de pago: ${escapeHtml(order.paymentMethod || 'Mercado Pago')} (${order.paymentStatus === 'approved' ? 'PAGO ACREDITADO' : 'PENDIENTE DE ACREDITACIÓN'})
        </div>
        <div style="font-size:18px;color:#14532D;font-weight:800;margin-top:4px;">
          Total: ${escapeHtml(order.totalFormatted)}
        </div>
      </div>

      <h2 style="font-size:15px;text-transform:uppercase;letter-spacing:0.5px;color:#18181B;border-bottom:1px solid #E4E4E7;padding-bottom:8px;margin:0 0 12px;">
        1. Datos del Comprador
      </h2>
      <table style="width:100%;font-size:14px;color:#27272A;margin-bottom:22px;border-collapse:collapse;">
        <tr><td style="padding:4px 0;color:#71717A;width:140px;">Nombre:</td><td style="padding:4px 0;font-weight:700;">${escapeHtml(order.customerName)}</td></tr>
        <tr><td style="padding:4px 0;color:#71717A;">DNI / CUIL:</td><td style="padding:4px 0;font-weight:700;">${escapeHtml(order.customerDni)}</td></tr>
        <tr><td style="padding:4px 0;color:#71717A;">Teléfono:</td><td style="padding:4px 0;font-weight:700;"><a href="https://wa.me/549${buyerWa}" style="color:#16A34A;text-decoration:none;">${escapeHtml(order.customerPhone)} (Abrir WhatsApp)</a></td></tr>
        <tr><td style="padding:4px 0;color:#71717A;">Email:</td><td style="padding:4px 0;">${escapeHtml(order.customerEmail)}</td></tr>
      </table>

      <h2 style="font-size:15px;text-transform:uppercase;letter-spacing:0.5px;color:#18181B;border-bottom:1px solid #E4E4E7;padding-bottom:8px;margin:0 0 12px;">
        2. Modalidad de Entrega
      </h2>
      <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:6px;padding:14px 16px;margin-bottom:22px;font-size:14px;color:#18181B;">
        ${
          isPickup
            ? `<strong>RETIRO EN LOCAL RECOLETA</strong><br/>Uriburu 1163 (entre Av. Santa Fe y Arenales), CABA.<br/><span style="font-size:12px;color:#71717A;">El cliente retira presentando DNI ${escapeHtml(order.customerDni)}.</span>`
            : `<strong>ENVÍO A DOMICILIO</strong><br/>
               Dirección: <strong>${escapeHtml(order.shippingAddress?.street || '')} ${escapeHtml(order.shippingAddress?.number || '')} ${order.shippingAddress?.apartment ? `(${escapeHtml(order.shippingAddress.apartment)})` : ''}</strong><br/>
               Localidad: <strong>${escapeHtml(order.shippingAddress?.city || '')}, ${escapeHtml(order.shippingAddress?.province || '')} (CP: ${escapeHtml(order.shippingAddress?.postalCode || '')})</strong>
               ${order.shippingAddress?.deliveryNotes ? `<br/>Indicaciones: <em>${escapeHtml(order.shippingAddress.deliveryNotes)}</em>` : ''}`
        }
      </div>

      <h2 style="font-size:15px;text-transform:uppercase;letter-spacing:0.5px;color:#18181B;border-bottom:1px solid #E4E4E7;padding-bottom:8px;margin:0 0 12px;">
        3. Productos a Preparar
      </h2>
      <table style="width:100%;border-collapse:collapse;margin-bottom:20px;">
        <thead>
          <tr style="background:#F4F4F5;font-size:12px;text-transform:uppercase;color:#52525B;">
            <th style="padding:8px 12px;text-align:left;">Producto</th>
            <th style="padding:8px 12px;text-align:center;">Cant.</th>
            <th style="padding:8px 12px;text-align:right;">Subtotal</th>
          </tr>
        </thead>
        <tbody>
          ${itemsRows}
        </tbody>
      </table>

      <div style="text-align:right;font-size:14px;color:#27272A;line-height:1.7;">
        <div>Subtotal: <strong>${escapeHtml(order.subtotalFormatted || order.totalFormatted)}</strong></div>
        ${order.discountFormatted ? `<div style="color:#16A34A;">Descuento 10% Transferencia: <strong>-${escapeHtml(order.discountFormatted)}</strong></div>` : ''}
        <div>Envío: <strong>${escapeHtml(order.shippingFormatted || 'GRATIS')}</strong></div>
        <div style="font-size:18px;font-weight:800;color:#18181B;margin-top:6px;">Total: ${escapeHtml(order.totalFormatted)}</div>
      </div>
    </div>
  </div>`;
}

function buildBuyerHtml(order) {
  const isPickup = order.deliveryMethod === 'pickup';
  const isTransfer = String(order.paymentMethod || '').toLowerCase().includes('transferencia') && order.paymentStatus !== 'approved';
  const bankAlias = process.env.BANK_ALIAS || 'Suplementos.top';
  const bankCvu = process.env.BANK_CVU || '0000076500000020117357';
  const bankHolder = process.env.BANK_HOLDER || 'Camila Cettour';
  const waReceiptUrl = `https://wa.me/5491165652990?text=${encodeURIComponent(
    `Hola Suplementos Top! Realicé la transferencia para mi Pedido #${order.orderNumber} por ${order.totalFormatted}. Adjunto comprobante:`
  )}`;

  return `
  <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:600px;margin:0 auto;background:#FFFFFF;border:1px solid #E4E4E7;border-radius:8px;overflow:hidden;">
    <div style="background:#5B8C2A;color:#FFFFFF;padding:20px 24px;">
      <h1 style="margin:0;font-size:20px;">${isTransfer ? '¡Pedido registrado! Pendiente de transferencia' : '¡Gracias por tu compra en Suplementos Top!'}</h1>
      <div style="font-size:13px;opacity:0.9;margin-top:4px;">Pedido #${escapeHtml(order.orderNumber)}</div>
    </div>
    <div style="padding:24px;font-size:14px;color:#27272A;line-height:1.6;">
      <p>Hola <strong>${escapeHtml(order.customerName)}</strong>, registramos tu pedido <strong>#${escapeHtml(order.orderNumber)}</strong> por un total de <strong>${escapeHtml(order.totalFormatted)}</strong>.</p>
      ${
        isTransfer
          ? `<div style="background:#F0FDF4;border:1px dashed #22C55E;border-radius:8px;padding:16px;margin:16px 0;">
               <div style="font-weight:800;color:#166534;margin-bottom:8px;">Datos para transferir (Estado: Pendiente de pago):</div>
               <div><strong>Alias:</strong> ${escapeHtml(bankAlias)}</div>
               <div><strong>CVU:</strong> ${escapeHtml(bankCvu)}</div>
               <div><strong>Titular:</strong> ${escapeHtml(bankHolder)}</div>
               <div><strong>Monto a transferir:</strong> ${escapeHtml(order.totalFormatted)}</div>
               <div style="margin-top:12px;">
                 <a href="${waReceiptUrl}" style="display:inline-block;background:#16A34A;color:#FFFFFF;font-weight:700;padding:10px 16px;border-radius:6px;text-decoration:none;">
                   Enviar comprobante por WhatsApp (11 6565-2990)
                 </a>
               </div>
             </div>`
          : ''
      }
      <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:6px;padding:14px 16px;margin:16px 0;">
        ${
          isPickup
            ? `<strong>Punto de retiro sin cargo:</strong><br/>Uriburu 1163 (entre Av. Santa Fe y Arenales), Recoleta, CABA.<br/>Horarios: Lunes a Viernes de 8:00 a 23:00 hs | Sábados de 10:00 a 18:00 hs.<br/>Presentate con tu DNI (${escapeHtml(order.customerDni)}).`
            : `<strong>Envío a domicilio:</strong><br/>${escapeHtml(order.shippingAddress?.street || '')} ${escapeHtml(order.shippingAddress?.number || '')}, ${escapeHtml(order.shippingAddress?.city || '')} (CP ${escapeHtml(order.shippingAddress?.postalCode || '')}).`
        }
      </div>
      <p>Cuando confirmemos tu pago te va a llegar otro correo con la confirmación final. Por cualquier consulta podés escribirnos a nuestro WhatsApp oficial: <a href="https://wa.me/5491165652990" style="color:#5B8C2A;font-weight:700;">11 6565-2990</a>.</p>
    </div>
  </div>`;
}

export default async function handler(req, res) {
  applyCors(req, res, 'POST, OPTIONS');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  if (!checkRateLimit(req, res, 'send-order-email', { max: 8, windowMs: 10 * 60_000 })) {
    return;
  }

  const resendApiKey = process.env.RESEND_API_KEY;
  const order = req.body;

  if (!order || !order.orderNumber) {
    return res.status(400).json({ error: 'Faltan datos del pedido' });
  }

  if (!resendApiKey) {
    return res.status(200).json({
      sent: false,
      configured: false,
      message: 'RESEND_API_KEY no configurada aún en Vercel.',
    });
  }

  const isAdmin = verifyAdminToken(extractBearerToken(req));
  const cleanOrderNumber = stripHeaderControl(order.orderNumber, 40);

  // Anti-relay protection: public callers can only trigger email once for a real persisted DB order
  if (isDbConfigured() && !isAdmin) {
    try {
      const sql = getSql();
      let dbOrders = await sql`
        SELECT id, order_number FROM orders WHERE UPPER(order_number) = UPPER(${cleanOrderNumber}) LIMIT 1
      `;
      if (dbOrders.length === 0) {
        await new Promise((r) => setTimeout(r, 600));
        dbOrders = await sql`
          SELECT id, order_number FROM orders WHERE UPPER(order_number) = UPPER(${cleanOrderNumber}) LIMIT 1
        `;
      }
      if (dbOrders.length === 0) {
        return res.status(403).json({ error: 'Pedido no verificado en base de datos.' });
      }
      const eventKey = `email-${dbOrders[0].order_number}`;
      const inserted = await sql`
        INSERT INTO payment_events (provider, event_id, order_number, status, payload)
        VALUES ('resend', ${eventKey}, ${dbOrders[0].order_number}, 'sent', '{}'::jsonb)
        ON CONFLICT (event_id) DO NOTHING
        RETURNING id
      `;
      if (inserted.length === 0) {
        return res.status(200).json({ sent: true, deduplicated: true });
      }
    } catch (guardErr) {
      console.error('[send-order-email] Guard warning:', guardErr);
    }
  }

  const safeSubject = stripHeaderControl(
    `NUEVA VENTA #${cleanOrderNumber} — ${order.customerName || 'Cliente'} (${order.totalFormatted || ''})`,
    160
  );
  const safeReplyTo =
    typeof order.customerEmail === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(order.customerEmail.trim())
      ? order.customerEmail.trim()
      : undefined;

  try {
    const fromAddress = process.env.EMAIL_FROM || 'Suplementos Top <onboarding@resend.dev>';
    const ownerEmail = isDbConfigured() ? await getOwnerNotificationEmail(getSql()) : FALLBACK_OWNER_EMAIL;

    // 1. Enviar planilla completa al dueño (configurable desde Admin -> Configuración)
    let ownerRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [ownerEmail],
        reply_to: safeReplyTo,
        subject: safeSubject,
        html: buildOwnerHtml(order),
      }),
    });

    let ownerData = await ownerRes.json();
    let deliveredTo = ownerEmail;
    let sandboxNotice = null;

    // Si la cuenta de Resend está en modo sandbox (sin dominio propio verificado todavía),
    // Resend exige enviar al email propietario de la cuenta de Resend:
    if (!ownerRes.ok && ownerData?.statusCode === 403 && ownerData?.message?.includes('testing emails')) {
      const match = ownerData.message.match(/\(([^)]+)\)/);
      const sandboxEmail = match ? match[1] : 'agustinpollanceo@gmail.com';
      sandboxNotice = `Resend está en modo prueba (sin dominio verificado) y redirigió el aviso a ${sandboxEmail} en lugar de ${ownerEmail}.`;
      deliveredTo = sandboxEmail;
      ownerRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [sandboxEmail],
          reply_to: safeReplyTo,
          subject: safeSubject,
          html: buildOwnerHtml(order),
        }),
      });
      ownerData = await ownerRes.json();
    }
    if (order.customerEmail) {
      await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [order.customerEmail],
          subject: `Confirmación de pedido #${order.orderNumber} — Suplementos Top`,
          html: buildBuyerHtml(order),
        }),
      }).catch(() => {});
    }

    return res.status(200).json({
      sent: ownerRes.ok,
      configured: true,
      deliveredTo,
      intendedEmail: ownerEmail,
      sandboxNotice,
      id: ownerData?.id,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Error enviando email' });
  }
}
