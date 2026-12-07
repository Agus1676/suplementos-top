import { applyCors, isDbConfigured, getSql, fetchStorefrontPayload } from './_lib/db.js';

export default async function handler(req, res) {
  applyCors(req, res, 'GET, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!isDbConfigured()) {
    return res.status(200).json({ configured: false });
  }

  try {
    const sql = getSql();
    const fresh = req.query?.fresh === '1';

    if (fresh) {
      res.setHeader('Cache-Control', 'no-store');
    } else {
      res.setHeader('Cache-Control', 'public, s-maxage=15, stale-while-revalidate=60');
    }

    const data = await fetchStorefrontPayload(sql, { includeAllStatuses: false });

    return res.status(200).json({
      configured: true,
      ...data,
    });
  } catch (err) {
    console.error('[api/store] Error:', err);
    return res.status(500).json({
      error: 'Error cargando datos de la tienda desde PostgreSQL',
    });
  }
}
