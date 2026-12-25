// Ad measurement for GTA: Rimavská Sobota (v67).
//   POST /api/ads-metrics                    a batch of what one visit could see (sent by the game)
//   GET  /api/ads-metrics?from=&to=          daily totals per ad surface (for the report at /meranie)
// Data lives in the same Vercel Blob store as the ad state. If ADS_ADMIN_TOKEN is set in the
// project, reading the totals needs "Authorization: Bearer <token>"; sending batches never does.
// The code is checked by the same helper as ad editing (v68, _lib/adsAuth.js).

import { put, list, del } from '@vercel/blob';
import { BadRequest, recordBatch, readStats } from './_lib/adsMetricsCore.js';
import { adminAccess, refuse } from './_lib/adsAuth.js';

const blobStore = {
  async list(prefix) {
    const out = [];
    let cursor;
    do {
      const page = await list({ prefix, limit: 1000, cursor });
      for (const b of page.blobs || []) out.push({ pathname: b.pathname, url: b.url });
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor && out.length < 20000);
    return out;
  },
  async read(entry) {
    try {
      const r = await fetch(entry.url, { cache: 'no-store' });
      return r.ok ? await r.json() : null;
    } catch {
      return null;
    }
  },
  async write(pathname, value) {
    await put(pathname, JSON.stringify(value), {
      access: 'public',
      addRandomSuffix: false,
      contentType: 'application/json; charset=utf-8',
      cacheControlMaxAge: 31536000,
    });
  },
  async remove(entries) {
    for (let i = 0; i < entries.length; i += 500) await del(entries.slice(i, i + 500).map((e) => e.url));
  },
};

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  if (req.method === 'OPTIONS') return res.status(204).end();
  const configured = !!process.env.BLOB_READ_WRITE_TOKEN;

  try {
    if (req.method === 'POST') {
      if (!configured) return res.status(503).json({ configured: false });
      let body = req.body;
      if (typeof body === 'string') {
        if (body.length > 16000) return res.status(413).json({ error: 'príliš veľká dávka' });
        body = body ? JSON.parse(body) : {};
      }
      return res.status(200).json(await recordBatch(blobStore, body));
    }
    if (req.method === 'GET') {
      // Without the variable the report stays open, as before; once it is set, the same code
      // that allows editing ads is needed to read the results.
      const access = adminAccess(req);
      if (access === 'denied') return res.status(401).json({ error: 'treba prístupový kód', protected: true, code: 'admin_code_required' });
      if (access === 'weak') return refuse(res, access);
      if (!configured) return res.status(200).json({ configured: false, rows: [] });
      const url = new URL(req.url, 'http://x');
      const rows = await readStats(blobStore, { from: url.searchParams.get('from'), to: url.searchParams.get('to') });
      return res.status(200).json({ configured: true, protected: access === 'ok', rows });
    }
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    if (err instanceof BadRequest || err instanceof SyntaxError) return res.status(400).json({ error: err.message });
    console.error('[api/ads-metrics] error:', err);
    return res.status(500).json({ error: 'Chyba pri práci s meraním reklám' });
  }
}
