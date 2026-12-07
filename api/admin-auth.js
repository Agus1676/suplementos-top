import { applyCors, verifyPin, signAdminToken, extractBearerToken, verifyAdminToken } from './_lib/db.js';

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

  // POST /api/admin-auth — Verify admin PIN server-side and return signed token
  if (req.method === 'POST') {
    const { pin } = req.body || {};
    if (!verifyPin(String(pin || ''))) {
      return res.status(401).json({ ok: false, error: 'Clave incorrecta.' });
    }

    const token = signAdminToken();
    return res.status(200).json({ ok: true, token });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
