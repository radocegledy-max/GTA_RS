// Global cloud persistence for GTA: Rimavská Sobota virtual advertising billboards.
// Stores shared city-wide assignments, custom surfaces, surface overrides, and media catalog
// as versioned immutable JSON snapshots in Vercel Blob (fra1 EU) for instant zero-stale reads
// across all users and devices.

import { put, list, del } from '@vercel/blob';

const STATE_PREFIX = 'gta-rs-ads/state/';
const MAX_SNAPSHOTS = 6;

function emptyState(configured) {
  return {
    configured,
    version: 0,
    updatedAt: 0,
    assignments: {},
    customSurfaces: [],
    surfaceOverrides: {},
    media: [],
  };
}

function sanitizeNumber(v, fallback = 0, min = -1e6, max = 1e6) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function sanitizeString(v, maxLen = 400) {
  if (typeof v !== 'string') return '';
  return v.slice(0, maxLen);
}

function sanitizePayload(raw) {
  const body = raw && typeof raw === 'object' ? raw : {};

  // 1. assignments: Record<slotId, visualId>
  const assignments = {};
  if (body.assignments && typeof body.assignments === 'object' && !Array.isArray(body.assignments)) {
    for (const [k, v] of Object.entries(body.assignments)) {
      const sk = sanitizeString(k, 120).trim();
      const sv = sanitizeString(v, 120).trim();
      if (sk && sv) assignments[sk] = sv;
    }
  }

  // 2. customSurfaces: array of user-marked 3D surfaces
  const customSurfaces = [];
  if (Array.isArray(body.customSurfaces)) {
    for (const s of body.customSurfaces.slice(0, 500)) {
      if (!s || typeof s !== 'object') continue;
      const id = sanitizeString(s.id, 120).trim();
      if (!id) continue;
      customSurfaces.push({
        id,
        label: sanitizeString(s.label || 'Vlastná plocha', 200),
        district: sanitizeString(s.district || 'Rimavská Sobota', 120),
        kind: s.kind === 'custom_roadside' ? 'custom_roadside' : 'custom_wall',
        custom: true,
        x: sanitizeNumber(s.x, 0, -5000, 5000),
        z: sanitizeNumber(s.z, 0, -5000, 5000),
        yOff: sanitizeNumber(s.yOff, 6, 0.5, 60),
        rotY: sanitizeNumber(s.rotY, 0, -Math.PI * 4, Math.PI * 4),
        w: sanitizeNumber(s.w, 6, 1.0, 30),
        h: sanitizeNumber(s.h, 3.5, 0.8, 24),
        viewX: sanitizeNumber(s.viewX, 0, -5000, 5000),
        viewZ: sanitizeNumber(s.viewZ, 0, -5000, 5000),
        priority: sanitizeNumber(s.priority, 1, 0, 10),
        existingSlotId: sanitizeString(s.existingSlotId || '', 120),
      });
    }
  }

  // 3. surfaceOverrides: Record<slotId, { dx, dy, w, h }>
  const surfaceOverrides = {};
  if (body.surfaceOverrides && typeof body.surfaceOverrides === 'object' && !Array.isArray(body.surfaceOverrides)) {
    for (const [k, ov] of Object.entries(body.surfaceOverrides)) {
      const sk = sanitizeString(k, 120).trim();
      if (!sk || !ov || typeof ov !== 'object') continue;
      surfaceOverrides[sk] = {
        dx: sanitizeNumber(ov.dx, 0, -20, 20),
        dy: sanitizeNumber(ov.dy, 0, -15, 20),
        w: sanitizeNumber(ov.w, 6, 1.0, 30),
        h: sanitizeNumber(ov.h, 3.5, 0.8, 24),
      };
    }
  }

  // 4. media: cloud-hosted images & MP4 videos (URLs only — never base64 blobs)
  const media = [];
  const seenMedia = new Set();
  if (Array.isArray(body.media)) {
    for (const m of body.media.slice(0, 300)) {
      if (!m || typeof m !== 'object') continue;
      const id = sanitizeString(m.id, 120).trim();
      const mediaUrl = sanitizeString(m.mediaUrl, 1200).trim();
      if (!id || !mediaUrl || !/^https:\/\//i.test(mediaUrl) || seenMedia.has(id)) continue;
      seenMedia.add(id);
      const posterUrl = sanitizeString(m.posterUrl || '', 1200).trim();
      const width = Math.max(1, Math.round(sanitizeNumber(m.width, 1920, 1, 16000)));
      const height = Math.max(1, Math.round(sanitizeNumber(m.height, 1080, 1, 16000)));
      media.push({
        id,
        kind: m.kind === 'video' ? 'video' : 'image',
        name: sanitizeString(m.name || 'Vizuál', 180),
        fileName: sanitizeString(m.fileName || '', 220),
        mime: sanitizeString(m.mime || (m.kind === 'video' ? 'video/mp4' : 'image/jpeg'), 80),
        mediaUrl,
        posterUrl: /^https:\/\//i.test(posterUrl) ? posterUrl : (m.kind === 'image' ? mediaUrl : ''),
        width,
        height,
        duration: sanitizeNumber(m.duration, 0, 0, 3600),
        ratio: sanitizeNumber(m.ratio, width / height, 0.05, 20),
        orientation: ['tall', 'square', 'wide'].includes(m.orientation) ? m.orientation : 'wide',
        formatLabel: sanitizeString(m.formatLabel || '', 80),
        createdAt: Math.round(sanitizeNumber(m.createdAt, Date.now(), 0, 9e15)),
      });
    }
  }

  return { assignments, customSurfaces, surfaceOverrides, media };
}

async function readLatestState() {
  const { blobs } = await list({ prefix: STATE_PREFIX, limit: 50 });
  if (!blobs || !blobs.length) return { state: emptyState(true), blobs: [] };

  // Sort newest snapshot first by zero-padded pathname timestamp, then uploadedAt
  const sorted = [...blobs].sort((a, b) => {
    const pCmp = String(b.pathname || '').localeCompare(String(a.pathname || ''));
    if (pCmp !== 0) return pCmp;
    return new Date(b.uploadedAt || 0).getTime() - new Date(a.uploadedAt || 0).getTime();
  });

  for (const blob of sorted) {
    try {
      const r = await fetch(blob.url, { cache: 'no-store' });
      if (!r.ok) continue;
      const parsed = await r.json();
      if (parsed && typeof parsed === 'object') {
        return {
          state: {
            configured: true,
            version: Number(parsed.version) || 1,
            updatedAt: Number(parsed.updatedAt) || new Date(blob.uploadedAt || Date.now()).getTime(),
            assignments: parsed.assignments && typeof parsed.assignments === 'object' ? parsed.assignments : {},
            customSurfaces: Array.isArray(parsed.customSurfaces) ? parsed.customSurfaces : [],
            surfaceOverrides: parsed.surfaceOverrides && typeof parsed.surfaceOverrides === 'object' ? parsed.surfaceOverrides : {},
            media: Array.isArray(parsed.media) ? parsed.media : [],
          },
          blobs: sorted,
        };
      }
    } catch {
      // Try next snapshot if a blob is unreadable
    }
  }
  return { state: emptyState(true), blobs: sorted };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, PUT, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');

  if (req.method === 'OPTIONS') return res.status(204).end();

  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    if (req.method === 'GET') {
      return res.status(200).json(emptyState(false));
    }
    return res.status(503).json({
      error: 'Cloud úložisko (BLOB_READ_WRITE_TOKEN) nie je nakonfigurované.',
      configured: false,
    });
  }

  try {
    if (req.method === 'GET') {
      const { state } = await readLatestState();
      return res.status(200).json(state);
    }

    if (req.method === 'PUT' || req.method === 'POST') {
      let body = req.body;
      if (typeof body === 'string') {
        try { body = JSON.parse(body); } catch { body = {}; }
      }
      const clean = sanitizePayload(body);
      const { state: prev, blobs: existingBlobs } = await readLatestState();
      const now = Date.now();
      const nextState = {
        version: (Number(prev.version) || 0) + 1,
        updatedAt: now,
        ...clean,
      };

      const rand = Math.random().toString(36).slice(2, 8);
      const pathname = `${STATE_PREFIX}${String(now).padStart(15, '0')}_${rand}.json`;

      await put(pathname, JSON.stringify(nextState), {
        access: 'public',
        addRandomSuffix: false,
        contentType: 'application/json; charset=utf-8',
        cacheControlMaxAge: 31536000,
      });

      // Prune older snapshots beyond MAX_SNAPSHOTS (keeps rolling backups!)
      const toDelete = existingBlobs.slice(MAX_SNAPSHOTS - 1).map((b) => b.url);
      if (toDelete.length) {
        del(toDelete).catch(() => {});
      }

      return res.status(200).json({ ok: true, configured: true, ...nextState });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('[api/ads-state] error:', err);
    return res.status(500).json({
      error: err?.message || 'Chyba pri práci s cloud stavom reklám',
    });
  }
}
