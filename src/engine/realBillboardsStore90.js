/**
 * Persistent IndexedDB Store for User-Uploaded Real Finished Billboards (JPG, PNG, WebP, SVG, PDF)
 * Keeps full high-res real billboards (up to 2400px+) across page reloads without localStorage 5MB limits!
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
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).getAll();
      req.onsuccess = () => {
        const items = (req.result || []).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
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

/**
 * Loads a user-uploaded real finished billboard file (JPG / PNG / WebP / SVG / PDF)
 * into a crisp print-ready dataUrl (max 2400px) with auto-detected orientation & aspect ratio.
 */
export async function processRealBillboardFile(file) {
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  let dataUrl = '';
  let width = 1920;
  let height = 900;

  if (isPdf) {
    // Render page 1 of finished billboard PDF at high resolution (target ~2400px longest side) via pdfjs-dist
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
    const sc = Math.min(1, maxDim / Math.max(img.naturalWidth || img.width || 1, img.naturalHeight || img.height || 1));
    width = Math.max(1, Math.round((img.naturalWidth || img.width) * sc));
    height = Math.max(1, Math.round((img.naturalHeight || img.height) * sc));
    const cv = document.createElement('canvas');
    cv.width = width;
    cv.height = height;
    const ctx = cv.getContext('2d');
    ctx.drawImage(img, 0, 0, width, height);
    dataUrl = cv.toDataURL('image/jpeg', 0.93);
  }

  const ratio = width / Math.max(1, height);
  const orientation = ratio < 0.92 ? 'tall' : 'wide';
  const formatLabel = ratio >= 2.35
    ? 'Megaboard (širokouhlý)'
    : ratio >= 1.35
      ? 'Euroboard 510×240'
      : ratio >= 0.92
        ? 'Štvorcový / Bigboard'
        : 'Štítová stena / Citylight';

  return {
    id: 'real_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
    name: file.name.replace(/\.(jpg|jpeg|png|webp|svg|pdf)$/i, '').replace(/[_-]+/g, ' ').trim() || 'Reálny billboard',
    fileName: file.name,
    dataUrl,
    width,
    height,
    ratio: Math.round(ratio * 100) / 100,
    orientation,
    formatLabel,
    fit: 'cover', // 'cover' | 'contain'
    bgColor: '#0f172a',
    createdAt: Date.now(),
  };
}
