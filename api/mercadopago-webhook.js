// Vercel Serverless Function: /api/mercadopago-webhook
// Receives official payment notifications from Mercado Pago, updates Neon Postgres orders idempotently,
// and emails suplementostopparg@gmail.com when approved.

import crypto from 'node:crypto';
import { isDbConfigured, getSql, getOwnerNotificationEmail, escapeHtml } from './_lib/db.js';

const FALLBACK_OWNER_EMAIL = process.env.OWNER_EMAIL || 'suplementostopparg@gmail.com';

function verifyMercadoPagoSignature(req, paymentId) {
  const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
  if (!secret) return true; // Optional until configured in Vercel env

  const xSignature = req.headers['x-signature'];
  const xRequestId = req.headers['x-request-id'];
  if (!xSignature || !xRequestId) return false;

  const parts = Object.fromEntries(
    String(xSignature)
      .split(',')
      .map((p) => p.trim().split('='))
      .filter(([k, v]) => k && v)
  );
  if (!parts.ts || !parts.v1) return false;

  const manifest = `id:${paymentId};request-id:${xRequestId};ts:${parts.ts};`;
  const expected = crypto.createHmac('sha256', secret).update(manifest).digest('hex');
  const a = Buffer.from(parts.v1, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function mapMpStatus(mpStatus) {
  switch (mpStatus) {
    case 'approved':
      return 'approved';
    case 'rejected':
      return 'rejected';
    case 'refunded':
    case 'charged_back':
      return 'refunded';
    case 'cancelled':
      return 'cancelled';
    default:
      return 'pending';
  }
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS' || req.method === 'GET') {
    return res.status(200).json({ ok: true });
  }

  try {
    const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
    const resendApiKey = process.env.RESEND_API_KEY;

    const body = req.body || {};
    const topic = body.type || body.topic || req.query?.topic || req.query?.type;
    const rawPaymentId = String(body.data?.id || req.query?.['data.id'] || req.query?.id || '').trim();
    const paymentId = /^\d{1,24}$/.test(rawPaymentId) ? rawPaymentId : '';

    if ((topic === 'payment' || body.action?.startsWith('payment.')) && paymentId && accessToken) {
      if (!verifyMercadoPagoSignature(req, paymentId)) {
        return res.status(401).json({ error: 'Invalid webhook signature' });
      }

      const mpRes = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      if (mpRes.ok) {
        const payment = await mpRes.json();
        const orderRef = payment.external_reference ? String(payment.external_reference) : null;
        const mappedStatus = mapMpStatus(payment.status);

        // 1. Persist idempotent payment event & update order in Neon Postgres
        let isDuplicate = false;
        let amountVerified = true;
        if (isDbConfigured()) {
          try {
            const sql = getSql();
            const eventKey = `mp-${payment.id}-${payment.status}`;
            const inserted = await sql`
              INSERT INTO payment_events (provider, event_id, order_number, status, payload)
              VALUES ('mercadopago', ${eventKey}, ${orderRef}, ${mappedStatus}, ${JSON.stringify(payment)}::jsonb)
              ON CONFLICT (event_id) DO NOTHING
              RETURNING id
            `;
            isDuplicate = inserted.length === 0;

            if (orderRef) {
              if (mappedStatus === 'approved') {
                const existingOrder = await sql`
                  SELECT total_in_cents FROM orders WHERE UPPER(order_number) = UPPER(${orderRef}) LIMIT 1
                `;
                if (existingOrder.length > 0) {
                  const expectedCents = Number(existingOrder[0].total_in_cents ?? 0);
                  const paidCents = Math.round(Number(payment.transaction_amount || 0) * 100);
                  if (expectedCents > 0 && paidCents < Math.floor(expectedCents * 0.99)) {
                    amountVerified = false;
                  }
                }

                if (amountVerified) {
                  await sql`
                    UPDATE orders
                    SET
                      payment_status = 'approved',
                      mercadopago_payment_id = ${String(payment.id)},
                      fulfillment_status = CASE WHEN fulfillment_status = 'unfulfilled' THEN 'preparing' ELSE fulfillment_status END,
                      updated_at = NOW()
                    WHERE UPPER(order_number) = UPPER(${orderRef})
                  `;
                }
              } else {
                await sql`
                  UPDATE orders
                  SET
                    payment_status = ${mappedStatus},
                    mercadopago_payment_id = ${String(payment.id)},
                    updated_at = NOW()
                  WHERE UPPER(order_number) = UPPER(${orderRef})
                `;
              }
            }
          } catch (dbErr) {
            console.error('[mercadopago-webhook] DB update warning:', dbErr);
          }
        }

        // 2. Send owner notification email when approved (skip duplicate webhook deliveries & unverified amounts)
        if (payment.status === 'approved' && amountVerified && resendApiKey && !isDuplicate) {
          const displayRef = escapeHtml(String(orderRef || payment.id));
          const amountARS = new Intl.NumberFormat('es-AR', {
            style: 'currency',
            currency: 'ARS',
            maximumFractionDigits: 0,
          }).format(payment.transaction_amount || 0);

          const itemsList = (payment.additional_info?.items || [])
            .map(
              (i) =>
                `<li><strong>${Math.max(1, Number(i.quantity) || 1)}x</strong> ${escapeHtml(String(i.title || ''))} — $${escapeHtml(String(i.unit_price || ''))}</li>`
            )
            .join('');

          const fromAddress = process.env.EMAIL_FROM || 'Suplementos Top <onboarding@resend.dev>';
          const ownerEmail = isDbConfigured() ? await getOwnerNotificationEmail(getSql()) : FALLBACK_OWNER_EMAIL;

          const emailBody = {
            from: fromAddress,
            to: [ownerEmail],
            subject: `PAGO ACREDITADO MP #${String(orderRef || payment.id).replace(/[\r\n]/g, '')} — ${amountARS}`,
            html: `
              <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #E4E4E7;border-radius:8px;padding:24px;">
                <h2 style="margin:0 0 12px;color:#166534;">Pago Acreditado en Mercado Pago</h2>
                <p><strong>Pedido:</strong> #${displayRef}</p>
                <p><strong>ID Transacción MP:</strong> #${escapeHtml(String(payment.id))}</p>
                <p><strong>Monto acreditado:</strong> ${escapeHtml(amountARS)}</p>
                <p><strong>Comprador:</strong> ${escapeHtml(payment.payer?.first_name || '')} ${escapeHtml(payment.payer?.last_name || '')} (${escapeHtml(payment.payer?.email || '')}) — DNI: ${escapeHtml(payment.payer?.identification?.number || '-')}</p>
                ${itemsList ? `<h3>Productos:</h3><ul>${itemsList}</ul>` : ''}
              </div>
            `,
          };

          const webhookEmailRes = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${resendApiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(emailBody),
          });

          const webhookData = await webhookEmailRes.json().catch(() => ({}));
          if (!webhookEmailRes.ok && webhookData?.statusCode === 403 && webhookData?.message?.includes('testing emails')) {
            const match = webhookData.message.match(/\(([^)]+)\)/);
            if (match && match[1]) {
              emailBody.to = [match[1]];
              await fetch('https://api.resend.com/emails', {
                method: 'POST',
                headers: {
                  Authorization: `Bearer ${resendApiKey}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify(emailBody),
              }).catch(() => {});
            }
          }
        }
      }
    }

    return res.status(200).json({ received: true });
  } catch (err) {
    return res.status(200).json({ received: true, warning: err.message });
  }
}
