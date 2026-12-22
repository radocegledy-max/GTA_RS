// Client-side global cloud sync for GTA: Rimavská Sobota virtual advertising.
// - Reads & writes city-wide state via /api/ads-state (Vercel Blob fra1)
// - Uploads large images & MP4/WebM commercial videos directly to Vercel Blob CDN via /api/ads-upload

import { upload } from '@vercel/blob/client';

const MEDIA_PREFIX = 'gta-rs-ads/media/';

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
  const cloudMedia = (Array.isArray(media) ? media : []).map(toCloudMediaMeta).filter(Boolean);
  const res = await fetch('/api/ads-state', {
    method: 'PUT',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      assignments: assignments || {},
      customSurfaces: customSurfaces || [],
      surfaceOverrides: surfaceOverrides || {},
      media: cloudMedia,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `HTTP ${res.status}`);
  }
  return data;
}

export async function uploadBillboardMediaToCloud(item, onProgress = null) {
  if (!item) throw new Error('Chýba vizuál');
  if (isCloudSyncedVisual(item)) return item;

  const baseName = safeSlug(`${item.id}-${item.name || 'vizual'}`, item.id || 'vizual');

  if (item.kind === 'video') {
    if (!item.videoBlob) {
      throw new Error('Lokálny video súbor chýba — nahraj ho prosím znova.');
    }
    const { ext, mime } = videoExtFromItem(item);
    const vidBlob = item.videoBlob;
    const vidRes = await upload(`${MEDIA_PREFIX}${baseName}.${ext}`, vidBlob, {
      access: 'public',
      handleUploadUrl: '/api/ads-upload',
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
        const pRes = await upload(`${MEDIA_PREFIX}${baseName}_poster.jpg`, posterBlob, {
          access: 'public',
          handleUploadUrl: '/api/ads-upload',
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
  const imgRes = await upload(`${MEDIA_PREFIX}${baseName}.${ext}`, imgBlob, {
    access: 'public',
    handleUploadUrl: '/api/ads-upload',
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
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ urls: list }),
    });
  } catch {
    // Non-critical storage cleanup
  }
}
