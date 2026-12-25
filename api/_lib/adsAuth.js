// Shared admin check for the ad endpoints (v68).
// Changing what the whole city sees (ad state, media uploads, media deletion) needs
// "Authorization: Bearer <ADS_ADMIN_TOKEN>". Reading the published state stays public.
// If the variable is missing the write is refused, never allowed.

import crypto from 'node:crypto';

export const MIN_TOKEN_LENGTH = 16;

export function bearerToken(req) {
  const header = req?.headers?.authorization;
  const m = /^Bearer\s+(.+)$/i.exec(typeof header === 'string' ? header.trim() : '');
  return m ? m[1].trim() : '';
}

// Both sides are hashed first, so the comparison takes the same time whatever the lengths are
// (timingSafeEqual throws on buffers of different length).
export function sameSecret(got, expected) {
  if (typeof got !== 'string' || typeof expected !== 'string' || !got || !expected) return false;
  const a = crypto.createHash('sha256').update(got).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

// 'ok' | 'denied' | 'unconfigured' (variable missing) | 'weak' (variable too short to be safe)
export function adminAccess(req, env = process.env) {
  const expected = String(env.ADS_ADMIN_TOKEN || '').trim();
  if (!expected) return 'unconfigured';
  if (expected.length < MIN_TOKEN_LENGTH) return 'weak';
  return sameSecret(bearerToken(req), expected) ? 'ok' : 'denied';
}

export function refuse(res, access) {
  if (access === 'denied') {
    res.setHeader('WWW-Authenticate', 'Bearer realm="gta-rs-ads"');
    return res.status(401).json({
      error: 'Na úpravu reklám treba platný kód správcu.',
      code: 'admin_code_required',
    });
  }
  return res.status(503).json({
    error: access === 'weak'
      ? `ADS_ADMIN_TOKEN je príliš krátky (treba aspoň ${MIN_TOKEN_LENGTH} znakov), preto je úprava reklám vypnutá.`
      : 'Na serveri nie je nastavený ADS_ADMIN_TOKEN, preto je úprava reklám vypnutá. Nastav ho vo Verceli (Settings → Environment Variables) a nasaď projekt znova.',
    code: 'admin_token_not_set',
  });
}

// Sends the refusal itself and returns false when the caller may not write.
export function requireAdmin(req, res, env = process.env) {
  const access = adminAccess(req, env);
  if (access === 'ok') return true;
  refuse(res, access);
  return false;
}

// The game and the report call these endpoints from their own origin, which needs no CORS at
// all. The headers are sent only when the page asking is this very host, never for other sites.
export function applyOwnOriginCors(req, res, methods) {
  res.setHeader('Vary', 'Origin');
  const origin = req?.headers?.origin;
  const host = req?.headers?.host;
  if (!origin || !host) return false;
  let originHost = '';
  try { originHost = new URL(origin).host; } catch { return false; }
  if (originHost.toLowerCase() !== String(host).toLowerCase()) return false;
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', methods);
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  return true;
}
