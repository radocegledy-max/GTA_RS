/**
 * Persistent IndexedDB Store for User-Uploaded Real Visuals & MP4 Video Ads
 * Supports: JPG, PNG, WebP, SVG, PDF (2400px rasterized), MP4, WebM, MOV, M4V.
 * Preserves existing DB_NAME ('gta_rs_real_billboards_v1') & STORE ('billboards')
 * so all previously uploaded visuals remain intact across upgrades!
 */

const DB_NAME = 'gta_rs_real_billboards_v1';
const STORE = 'billboards';

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('IndexedDB nedostupná'));
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB open error'));
  });
}

export async function listRealBillboards() {
  try {
    const db = await Promise.race([
      openDb(),
      new Promise((_, rej) => setTimeout(() => rej(new Error('IDB timeout')), 3000)),
    ]);
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).getAll();
      req.onsuccess = () => {
        const items = (req.result || [])
          .map((it) => ({
            ...it,
            kind: it.kind || (it.videoBlob ? 'video' : 'image'),
            ratio: it.width && it.height ? (it.width / it.height) : (it.ratio || 16 / 9),
          }))
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveRealBillboard(item) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(item);
    tx.oncomplete = () => resolve(item);
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteRealBillboard(id) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

function classifyFormat(width, height, isVideo) {
  const ratio = width / Math.max(1, height);
  const orientation = ratio < 0.90 ? 'tall' : ratio <= 1.15 ? 'square' : 'wide';
  const ratioTxt = ratio >= 1
    ? `${(Math.round(ratio * 100) / 100).toFixed(2).replace(/\.00$/, '')}:1`
    : `1:${(Math.round((1 / ratio) * 100) / 100).toFixed(2).replace(/\.00$/, '')}`;
  const kindLabel = isVideo
    ? (orientation === 'tall' ? 'MP4 Vertikál' : orientation === 'square' ? 'MP4 Štvorec' : 'MP4 Video')
    : (ratio >= 2.25 ? 'Megaboard' : ratio >= 1.30 ? 'Na šírku' : ratio >= 0.90 ? 'Štvorec' : 'Na výšku');
  return { ratio, orientation, formatLabel: `${kindLabel} · ${ratioTxt}` };
}

/**
 * Extracts exact native dimensions, duration, and a crisp first-frame poster JPEG from an MP4/WebM/MOV File.
 */
async function probeVideoFile(file) {
  const objUrl = URL.createObjectURL(file);
  try {
    return await new Promise((resolve, reject) => {
      const vid = document.createElement('video');
      vid.muted = true;
      vid.playsInline = true;
      vid.preload = 'auto';
      vid.crossOrigin = 'anonymous';
      let done = false;
      const finish = (posterUrl, w, h, dur) => {
        if (done) return;
        done = true;
        resolve({ posterUrl, width: w, height: h, duration: dur });
      };
      const timer = setTimeout(() => {
        if (!done) finish('', vid.videoWidth || 1280, vid.videoHeight || 720, vid.duration || 0);
      }, 6500);

      vid.onloadedmetadata = () => {
        const dur = Number.isFinite(vid.duration) ? vid.duration : 0;
        const seekTo = dur > 0.4 ? Math.min(0.35, dur * 0.15) : 0.01;
        try { vid.currentTime = seekTo; } catch {}
      };
      const captureFrame = () => {
        clearTimeout(timer);
        const w = Math.max(1, vid.videoWidth || 1280);
        const h = Math.max(1, vid.videoHeight || 720);
        const dur = Number.isFinite(vid.duration) ? Math.round(vid.duration * 10) / 10 : 0;
        let posterUrl = '';
        try {
          const maxDim = 960;
          const sc = Math.min(1, maxDim / Math.max(w, h));
          const cv = document.createElement('canvas');
          cv.width = Math.max(1, Math.round(w * sc));
          cv.height = Math.max(1, Math.round(h * sc));
          cv.getContext('2d').drawImage(vid, 0, 0, cv.width, cv.height);
          posterUrl = cv.toDataURL('image/jpeg', 0.86);
        } catch {}
        finish(posterUrl, w, h, dur);
      };
      vid.onseeked = captureFrame;
      vid.onloadeddata = () => {
        if (vid.readyState >= 2 && vid.currentTime <= 0.02) {
          setTimeout(() => { if (!done) captureFrame(); }, 250);
        }
      };
      vid.onerror = () => {
        clearTimeout(timer);
        reject(new Error('Nepodporovaný alebo poškodený video súbor (použi MP4 H.264 / WebM).'));
      };
      vid.src = objUrl;
      vid.load();
    });
  } finally {
    URL.revokeObjectURL(objUrl);
  }
}

/**
 * Loads a user-uploaded real finished visual (JPG / PNG / WebP / SVG / PDF) OR short film (MP4 / WebM / MOV)
 * preserving its EXACT native aspect ratio (width / height) without cropping or stretching!
 */
export async function processRealBillboardFile(file) {
  const lower = String(file.name || '').toLowerCase();
  const isVideo = (file.type && file.type.startsWith('video/')) || /\.(mp4|webm|mov|m4v)$/i.test(lower);
  const isPdf = file.type === 'application/pdf' || lower.endsWith('.pdf');

  if (isVideo) {
    const meta = await probeVideoFile(file);
    const { ratio, orientation, formatLabel } = classifyFormat(meta.width, meta.height, true);
    return {
      id: 'vid_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
      kind: 'video',
      name: file.name.replace(/\.(mp4|webm|mov|m4v)$/i, '').replace(/[_-]+/g, ' ').trim() || 'Video reklama',
      fileName: file.name,
      mime: file.type || 'video/mp4',
      videoBlob: file,
      dataUrl: meta.posterUrl, // poster preview image for crisp UI cards
      width: meta.width,
      height: meta.height,
      duration: meta.duration,
      ratio,
      orientation,
      formatLabel,
      createdAt: Date.now(),
    };
  }

  let dataUrl = '';
  let width = 1920;
  let height = 900;

  if (isPdf) {
    const pdfjs = await import('pdfjs-dist');
    const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
    if (pdfjs.GlobalWorkerOptions) pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
    const ab = await file.arrayBuffer();
    const doc = await pdfjs.getDocument({ data: new Uint8Array(ab) }).promise;
    const page = await doc.getPage(1);
    const vp1 = page.getViewport({ scale: 1 });
    const scale = Math.min(4.0, 2400 / Math.max(vp1.width, vp1.height, 1));
    const vp = page.getViewport({ scale });
    const cv = document.createElement('canvas');
    cv.width = Math.round(vp.width);
    cv.height = Math.round(vp.height);
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, cv.width, cv.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    width = cv.width;
    height = cv.height;
    dataUrl = cv.toDataURL('image/jpeg', 0.93);
  } else {
    const rawUrl = await new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result || ''));
      fr.onerror = () => reject(new Error('Nepodarilo sa prečítať súbor'));
      fr.readAsDataURL(file);
    });
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Neplatný obrázok'));
      el.src = rawUrl;
    });
    const maxDim = 2400;
    const natW = img.naturalWidth || img.width || 1;
    const natH = img.naturalHeight || img.height || 1;
    const sc = Math.min(1, maxDim / Math.max(natW, natH));
    width = Math.max(1, Math.round(natW * sc));
    height = Math.max(1, Math.round(natH * sc));
    const cv = document.createElement('canvas');
    cv.width = width;
    cv.height = height;
    const ctx = cv.getContext('2d');
    ctx.drawImage(img, 0, 0, width, height);
    dataUrl = cv.toDataURL('image/jpeg', 0.93);
  }

  const { ratio, orientation, formatLabel } = classifyFormat(width, height, false);
  return {
    id: 'real_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
    kind: 'image',
    name: file.name.replace(/\.(jpg|jpeg|png|webp|svg|pdf)$/i, '').replace(/[_-]+/g, ' ').trim() || 'Vizuál',
    fileName: file.name,
    dataUrl,
    width,
    height,
    ratio,
    orientation,
    formatLabel,
    createdAt: Date.now(),
  };
}
