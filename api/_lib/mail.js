import nodemailer from 'nodemailer';

function getSmtpTransporter() {
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').trim();
  if (!user || !pass) return null;

  const host = (process.env.SMTP_HOST || 'smtp.gmail.com').trim();
  const port = Number(process.env.SMTP_PORT || 465);
  const secure = process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465;

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });
}

/**
 * Sends a transactional email via Resend (when a verified domain is configured)
 * or via SMTP (Gmail App Password / custom SMTP) so external buyers always receive emails.
 */
export async function sendTransactionalEmail({ to, replyTo, subject, html }) {
  const recipients = (Array.isArray(to) ? to : [to]).filter(Boolean);
  if (recipients.length === 0) {
    return { ok: false, provider: 'none', error: 'Sin destinatario.' };
  }

  const resendApiKey = (process.env.RESEND_API_KEY || '').trim();
  const emailFrom = (process.env.EMAIL_FROM || 'Suplementos Top <onboarding@resend.dev>').trim();
  const isResendSandboxSender = emailFrom.toLowerCase().includes('onboarding@resend.dev');
  const smtpTransporter = getSmtpTransporter();

  // If Resend is still using onboarding@resend.dev and SMTP is configured, prefer SMTP directly
  // so external buyer emails are delivered without hitting Resend's 403 sandbox block.
  if (smtpTransporter && (!resendApiKey || isResendSandboxSender)) {
    try {
      const smtpFrom = (process.env.SMTP_FROM || `Suplementos Top <${process.env.SMTP_USER.trim()}>`).trim();
      const info = await smtpTransporter.sendMail({
        from: smtpFrom,
        to: recipients.join(', '),
        replyTo: replyTo || undefined,
        subject,
        html,
      });
      return { ok: true, provider: 'smtp', id: info.messageId };
    } catch (smtpErr) {
      console.error('[mail] SMTP error:', smtpErr);
      if (!resendApiKey) {
        return { ok: false, provider: 'smtp', error: smtpErr?.message || 'Error enviando por SMTP' };
      }
    }
  }

  if (resendApiKey) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: emailFrom,
          to: recipients,
          ...(replyTo ? { reply_to: replyTo } : {}),
          subject,
          html,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        return { ok: true, provider: 'resend', id: data?.id };
      }

      const isSandbox403 = res.status === 403 && String(data?.message || '').includes('testing emails');
      if (isSandbox403 && smtpTransporter) {
        try {
          const smtpFrom = (process.env.SMTP_FROM || `Suplementos Top <${process.env.SMTP_USER.trim()}>`).trim();
          const info = await smtpTransporter.sendMail({
            from: smtpFrom,
            to: recipients.join(', '),
            replyTo: replyTo || undefined,
            subject,
            html,
          });
          return { ok: true, provider: 'smtp', id: info.messageId };
        } catch (smtpErr) {
          return { ok: false, provider: 'smtp', error: smtpErr?.message || 'Error enviando por SMTP' };
        }
      }

      return {
        ok: false,
        provider: 'resend',
        statusCode: res.status,
        sandboxBlocked: isSandbox403,
        error: data?.message || `Resend HTTP ${res.status}`,
      };
    } catch (err) {
      return { ok: false, provider: 'resend', error: err?.message || 'Error de red con Resend' };
    }
  }

  return {
    ok: false,
    provider: 'none',
    error: 'Falta configurar RESEND_API_KEY (con dominio verificado en EMAIL_FROM) o SMTP_USER/SMTP_PASS.',
  };
}
