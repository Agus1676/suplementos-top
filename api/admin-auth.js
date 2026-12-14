import {
  applyCors,
  checkRateLimit,
  isDbConfigured,
  getSql,
  get2faStatus,
  verifyTotpCode,
  verifyPin,
  signAdminToken,
  extractBearerToken,
  verifyAdminToken,
} from './_lib/db.js';

export default async function handler(req, res) {
  applyCors(req, res, 'GET, POST, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  res.setHeader('Cache-Control', 'no-store');

  // GET /api/admin-auth — Check if current Bearer token is still valid
  if (req.method === 'GET') {
    const token = extractBearerToken(req);
    const valid = verifyAdminToken(token);
    return res.status(valid ? 200 : 401).json({ authenticated: valid });
  }

  // POST /api/admin-auth — Verify admin PIN (+ 2FA TOTP when enabled), rate-limited against brute-force
  if (req.method === 'POST') {
    if (!checkRateLimit(req, res, 'admin-auth', { max: 8, windowMs: 15 * 60_000 })) {
      return;
    }
    const { pin, totpCode } = req.body || {};
    if (!verifyPin(String(pin || ''))) {
      return res.status(401).json({ ok: false, error: 'Clave incorrecta.' });
    }

    const sql = isDbConfigured() ? getSql() : null;
    const twoFa = await get2faStatus(sql);
    if (twoFa.enabled) {
      if (!totpCode) {
        return res.status(200).json({ ok: false, requires2fa: true });
      }
      if (!verifyTotpCode(twoFa.secret, String(totpCode))) {
        return res.status(401).json({
          ok: false,
          requires2fa: true,
          error: 'Código 2FA inválido o expirado.',
        });
      }
    }

    const token = signAdminToken();
    return res.status(200).json({ ok: true, token });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
