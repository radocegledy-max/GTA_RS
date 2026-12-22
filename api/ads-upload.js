// Direct client-to-Blob upload handler & cleanup endpoint for GTA: Rimavská Sobota ads.
// Supports images (JPG, PNG, WebP, SVG, GIF) and short films (MP4, WebM, MOV, M4V) up to 150 MB
// via @vercel/blob/client handleUpload (bypasses Vercel's 4.5 MB serverless body limit).

import { handleUpload } from '@vercel/blob/client';
import { del } from '@vercel/blob';

const MEDIA_PREFIX = 'gta-rs-ads/media/';
const ALLOWED_CONTENT_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/svg+xml',
  'image/gif',
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/x-m4v',
];

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');

  if (req.method === 'OPTIONS') return res.status(204).end();

  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return res.status(503).json({
      error: 'Cloud úložisko (BLOB_READ_WRITE_TOKEN) nie je nakonfigurované.',
    });
  }

  if (req.method === 'DELETE') {
    try {
      let body = req.body;
      if (typeof body === 'string') {
        try { body = JSON.parse(body); } catch { body = {}; }
      }
      const urls = Array.isArray(body?.urls) ? body.urls : [];
      const valid = urls.filter(
        (u) => typeof u === 'string' && /^https:\/\/[a-z0-9.-]+\.blob\.vercel-storage\.com\/gta-rs-ads\/media\//i.test(u)
      );
      if (valid.length) {
        await del(valid);
      }
      return res.status(200).json({ ok: true, deleted: valid.length });
    } catch (err) {
      console.error('[api/ads-upload DELETE] error:', err);
      return res.status(500).json({ error: err?.message || 'Chyba pri mazaní súboru z cloudu' });
    }
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    let body = req.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch { body = {}; }
    }

    const jsonResponse = await handleUpload({
      body,
      request: req,
      onBeforeGenerateToken: async (pathname) => {
        if (!pathname || !String(pathname).startsWith(MEDIA_PREFIX)) {
          throw new Error('Neplatná cesta súboru pre reklamné médiá.');
        }
        return {
          allowedContentTypes: ALLOWED_CONTENT_TYPES,
          maximumSizeInBytes: 150 * 1024 * 1024, // 150 MB for HD MP4 commercial videos
          addRandomSuffix: true,
          cacheControlMaxAge: 31536000,
        };
      },
      onUploadCompleted: async () => {
        // State catalog is persisted by client via PUT /api/ads-state with full dimensions & metadata
      },
    });

    return res.status(200).json(jsonResponse);
  } catch (err) {
    console.error('[api/ads-upload POST] error:', err);
    return res.status(400).json({ error: err?.message || 'Chyba pri príprave cloud uploadu' });
  }
}
