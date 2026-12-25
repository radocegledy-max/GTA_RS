// Client-side global cloud sync for GTA: Rimavská Sobota virtual advertising.
// - Reads & writes city-wide state via /api/ads-state (Vercel Blob fra1)
// - Uploads large images & MP4/WebM commercial videos directly to Vercel Blob CDN via /api/ads-upload
// - v68: everything that changes what all visitors see (state, uploads, media deletion) carries
//   the admin code as "Authorization: Bearer <code>". Reading needs no code. The code is kept in
//   sessionStorage only, so it is gone when the browser tab closes.

import { upload } from '@vercel/blob/client';

const MEDIA_PREFIX = 'gta-rs-ads/media/';
const ADMIN_TOKEN_KEY = 'gta_rs_admin_token';

export const AUTH_MESSAGES = {
  missing: 'Úprava platí len na tomto zariadení. Aby ju videli všetci, zadaj kód správcu.',
  rejected: 'Kód správcu nesedí. Úprava platí len na tomto zariadení, zadaj kód znova.',
  server: 'Na serveri nie je nastavený ADS_ADMIN_TOKEN, preto sa reklamy nedajú uložiť pre všetkých.',
};

// reason: 'missing' (no code typed yet) | 'rejected' (server said 401) | 'server' (variable not set)
export class AdsAuthError extends Error {
  constructor(reason, message) {
    super(message || AUTH_MESSAGES[reason] || AUTH_MESSAGES.rejected);
    this.name = 'AdsAuthError';
    this.reason = reason;
  }
}

export function getAdminToken() {
  try { return (sessionStorage.getItem(ADMIN_TOKEN_KEY) || '').trim(); } catch { return ''; }
}

export function setAdminToken(token) {
  try { sessionStorage.setItem(ADMIN_TOKEN_KEY, String(token || '').trim()); } catch {}
}

export function clearAdminToken() {
  try { sessionStorage.removeItem(ADMIN_TOKEN_KEY); } catch {}
}

function adminHeaders(token = getAdminToken()) {
  if (!token) throw new AdsAuthError('missing');
  // A header may hold printable ASCII only; anything else cannot be the code.
  if (/[^\x20-\x7e]/.test(token)) throw new AdsAuthError('rejected');
  return { Authorization: `Bearer ${token}` };
}

function authErrorFrom(status, data) {
  if (status === 401) return new AdsAuthError('rejected');
  if (status === 503 && data?.code === 'admin_token_not_set') return new AdsAuthError('server', data.error);
  return null;
}

// Asks the server whether the code is right, without changing anything.
// Returns 'ok' | 'rejected' | 'server' | 'unreachable'.
export async function verifyAdminToken(token = getAdminToken()) {
  let headers;
  try { headers = adminHeaders(String(token || '').trim()); } catch { return 'rejected'; }
  try {
    const res = await fetch(`/api/ads-state?auth=check&t=${Date.now()}`, { method: 'GET', cache: 'no-store', headers });
    if (res.ok) return 'ok';
    const data = await res.json().catch(() => ({}));
    const err = authErrorFrom(res.status, data);
    return err ? err.reason : 'unreachable';
  } catch {
    return 'unreachable';
  }
}

async function uploadToCloud(pathname, blob, options = {}) {
  const headers = adminHeaders();
  try {
    return await upload(pathname, blob, { access: 'public', handleUploadUrl: '/api/ads-upload', headers, ...options });
  } catch (err) {
    // The Blob client hides why the token request failed, so ask the server what is wrong.
    if (/client token/i.test(err?.message || '')) {
      const why = await verifyAdminToken();
      if (why === 'rejected' || why === 'server') throw new AdsAuthError(why);
    }
    throw err;
  }
}

function dataUrlToBlob(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) return null;
  const comma = dataUrl.indexOf(',');
  if (comma < 0) return null;
  const meta = dataUrl.slice(5, comma);
  const mime = meta.split(';')[0] || 'image/jpeg';
  const isBase64 = /;base64/i.test(meta);
  const raw = dataUrl.slice(comma + 1);
  if (!isBase64) {
    return new Blob([decodeURIComponent(raw)], { type: mime });
  }
  const bin = atob(raw);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

function safeSlug(str, fallback = 'media') {
  const cleaned = String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || fallback;
}

function videoExtFromItem(item) {
  const mime = String(item?.mime || item?.videoBlob?.type || '').toLowerCase();
  const fn = String(item?.fileName || '').toLowerCase();
  if (mime.includes('webm') || fn.endsWith('.webm')) return { ext: 'webm', mime: 'video/webm' };
  if (mime.includes('quicktime') || fn.endsWith('.mov')) return { ext: 'mov', mime: 'video/quicktime' };
  return { ext: 'mp4', mime: 'video/mp4' };
}

export function isCloudSyncedVisual(item) {
  return !!(item && typeof item.mediaUrl === 'string' && /^https:\/\//i.test(item.mediaUrl));
}

export function toCloudMediaMeta(item) {
  if (!isCloudSyncedVisual(item)) return null;
  const width = Math.max(1, Math.round(Number(item.width) || 1920));
  const height = Math.max(1, Math.round(Number(item.height) || 1080));
  return {
    id: item.id,
    kind: item.kind === 'video' ? 'video' : 'image',
    name: item.name || 'Vizuál',
    fileName: item.fileName || '',
    mime: item.mime || (item.kind === 'video' ? 'video/mp4' : 'image/jpeg'),
    mediaUrl: item.mediaUrl,
    posterUrl:
      typeof item.posterUrl === 'string' && /^https:\/\//i.test(item.posterUrl)
        ? item.posterUrl
        : item.kind === 'image'
          ? item.mediaUrl
          : '',
    width,
    height,
    duration: Number(item.duration) || 0,
    ratio: Number(item.ratio) || width / height,
    orientation: item.orientation || (width / height < 0.9 ? 'tall' : width / height <= 1.15 ? 'square' : 'wide'),
    formatLabel: item.formatLabel || '',
    createdAt: Number(item.createdAt) || Date.now(),
  };
}

export async function fetchCloudAdsState() {
  const res = await fetch(`/api/ads-state?t=${Date.now()}`, {
    method: 'GET',
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const data = await res.json();
  return {
    configured: data?.configured !== false,
    version: Number(data?.version) || 0,
    updatedAt: Number(data?.updatedAt) || 0,
    assignments: data?.assignments && typeof data.assignments === 'object' ? data.assignments : {},
    customSurfaces: Array.isArray(data?.customSurfaces) ? data.customSurfaces : [],
    surfaceOverrides: data?.surfaceOverrides && typeof data.surfaceOverrides === 'object' ? data.surfaceOverrides : {},
    media: Array.isArray(data?.media) ? data.media : [],
  };
}

export async function saveCloudAdsState({ assignments, customSurfaces, surfaceOverrides, media }) {
  const auth = adminHeaders();
  const cloudMedia = (Array.isArray(media) ? media : []).map(toCloudMediaMeta).filter(Boolean);
  const res = await fetch('/api/ads-state', {
    method: 'PUT',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json', ...auth },
    body: JSON.stringify({
      assignments: assignments || {},
      customSurfaces: customSurfaces || [],
      surfaceOverrides: surfaceOverrides || {},
      media: cloudMedia,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw authErrorFrom(res.status, data) || new Error(data?.error || `HTTP ${res.status}`);
  }
  return data;
}

export async function uploadBillboardMediaToCloud(item, onProgress = null) {
  if (!item) throw new Error('Chýba vizuál');
  if (isCloudSyncedVisual(item)) return item;
  adminHeaders(); // no code, no upload: fail before any file is prepared

  const baseName = safeSlug(`${item.id}-${item.name || 'vizual'}`, item.id || 'vizual');

  if (item.kind === 'video') {
    if (!item.videoBlob) {
      throw new Error('Lokálny video súbor chýba — nahraj ho prosím znova.');
    }
    const { ext, mime } = videoExtFromItem(item);
    const vidBlob = item.videoBlob;
    const vidRes = await uploadToCloud(`${MEDIA_PREFIX}${baseName}.${ext}`, vidBlob, {
      contentType: mime,
      multipart: vidBlob.size > 4 * 1024 * 1024,
      onUploadProgress: (ev) => {
        if (onProgress && ev && typeof ev.percentage === 'number') {
          onProgress(Math.round(ev.percentage));
        }
      },
    });

    let posterUrl = '';
    const posterBlob = dataUrlToBlob(item.dataUrl);
    if (posterBlob && posterBlob.size > 0) {
      try {
        const pRes = await uploadToCloud(`${MEDIA_PREFIX}${baseName}_poster.jpg`, posterBlob, {
          contentType: posterBlob.type || 'image/jpeg',
        });
        posterUrl = pRes.url;
      } catch {
        // Video still works even if optional poster fails
      }
    }

    return {
      ...item,
      mime,
      mediaUrl: vidRes.url,
      posterUrl,
      cloudSynced: true,
    };
  }

  // Image visual (already rasterized to clean 1:1 JPEG/PNG/WebP dataUrl)
  const imgBlob = dataUrlToBlob(item.dataUrl);
  if (!imgBlob || imgBlob.size === 0) {
    throw new Error('Obrázok sa nepodarilo pripraviť na upload.');
  }
  const mime = imgBlob.type || 'image/jpeg';
  const ext = mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : 'jpg';
  const imgRes = await uploadToCloud(`${MEDIA_PREFIX}${baseName}.${ext}`, imgBlob, {
    contentType: mime,
    multipart: imgBlob.size > 4 * 1024 * 1024,
    onUploadProgress: (ev) => {
      if (onProgress && ev && typeof ev.percentage === 'number') {
        onProgress(Math.round(ev.percentage));
      }
    },
  });

  return {
    ...item,
    mime,
    mediaUrl: imgRes.url,
    posterUrl: imgRes.url,
    cloudSynced: true,
  };
}

export async function deleteCloudMediaUrls(urls) {
  const list = (Array.isArray(urls) ? urls : []).filter((u) => typeof u === 'string' && /^https:\/\//i.test(u));
  if (!list.length) return;
  try {
    await fetch('/api/ads-upload', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', ...adminHeaders() },
      body: JSON.stringify({ urls: list }),
    });
  } catch {
    // Non-critical storage cleanup
  }
}
