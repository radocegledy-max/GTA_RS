/**
 * Client-side PDF Design Manual Parser (lazy-loaded pdfjs-dist)
 * - Extracts real text, embedded font names, explicit HEX/RGB/CMYK color specs,
 *   dominant visual brand palette sampled from rendered PDF pages (works even on
 *   outlined Illustrator / image-only PDFs!), and a compact cover thumbnail.
 */

function toHex(r, g, b) {
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return '#' + [clamp(r), clamp(g), clamp(b)].map((v) => v.toString(16).padStart(2, '0')).join('');
}

function cmykToHex(c, m, y, k) {
  const cn = c > 1 ? c / 100 : c;
  const mn = m > 1 ? m / 100 : m;
  const yn = y > 1 ? y / 100 : y;
  const kn = k > 1 ? k / 100 : k;
  const r = 255 * (1 - cn) * (1 - kn);
  const g = 255 * (1 - mn) * (1 - kn);
  const b = 255 * (1 - yn) * (1 - kn);
  return toHex(r, g, b);
}

function isNeutralOrExtreme(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  if (lum > 242 || lum < 14) return true;
  if (max - min < 16 && lum > 195) return true;
  return false;
}

function colorDist(h1, h2) {
  const a = parseInt(h1.slice(1), 16), b = parseInt(h2.slice(1), 16);
  const dr = ((a >> 16) & 255) - ((b >> 16) & 255);
  const dg = ((a >> 8) & 255) - ((b >> 8) & 255);
  const db = (a & 255) - (b & 255);
  return Math.hypot(dr, dg, db);
}

export function extractColorsFromText(text) {
  const found = [];
  const push = (hex) => {
    const h = hex.toLowerCase();
    if (!/^#[0-9a-f]{6}$/.test(h)) return;
    if (isNeutralOrExtreme(h)) return;
    if (!found.some((x) => colorDist(x, h) < 28)) found.push(h);
  };

  for (const m of text.matchAll(/#([0-9a-fA-F]{6})\b/g)) push('#' + m[1]);
  for (const m of text.matchAll(/\bRGB\s*[:(]?\s*(\d{1,3})\s*[,/;\s]+\s*(\d{1,3})\s*[,/;\s]+\s*(\d{1,3})\s*\)?/gi)) {
    const [r, g, b] = [Number(m[1]), Number(m[2]), Number(m[3])];
    if (r <= 255 && g <= 255 && b <= 255) push(toHex(r, g, b));
  }
  for (const m of text.matchAll(/\bCMYK\s*[:(]?\s*(\d{1,3})\s*[,/;\s]+\s*(\d{1,3})\s*[,/;\s]+\s*(\d{1,3})\s*[,/;\s]+\s*(\d{1,3})\s*\)?/gi)) {
    const [c, mm, y, k] = [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])];
    if (c <= 100 && mm <= 100 && y <= 100 && k <= 100) push(cmykToHex(c, mm, y, k));
  }
  return found.slice(0, 6);
}

function sampleDominantColorsFromCanvas(cv) {
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  const { width, height } = cv;
  const data = ctx.getImageData(0, 0, width, height).data;
  const buckets = new Map();
  const step = Math.max(4, Math.floor((width * height) / 14000)) * 4;

  for (let i = 0; i < data.length; i += step) {
    const a = data[i + 3];
    if (a < 200) continue;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const sat = max > 0 ? (max - min) / max : 0;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    // Skip white/black page backgrounds and dull neutral greys so real corporate brand colors win!
    if (lum > 234 || lum < 14 || sat < 0.16) continue;
    const qr = (r >> 4) << 4, qg = (g >> 4) << 4, qb = (b >> 4) << 4;
    const key = (qr << 16) | (qg << 8) | qb;
    const weight = 1.0 + sat * sat * 8.0;
    const cur = buckets.get(key) || { w: 0, r: 0, g: 0, b: 0 };
    cur.w += weight;
    cur.r += r * weight;
    cur.g += g * weight;
    cur.b += b * weight;
    buckets.set(key, cur);
  }

  const ranked = [...buckets.values()].sort((a, b) => b.w - a.w);
  const picked = [];
  for (const b of ranked) {
    const hex = toHex(b.r / b.w, b.g / b.w, b.b / b.w);
    if (!picked.some((p) => colorDist(p, hex) < 42)) {
      picked.push(hex);
      if (picked.length >= 4) break;
    }
  }
  return picked;
}

function guessLuminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
}

function cleanPdfTitle(fileName) {
  return fileName
    .replace(/\.pdf$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\b(dizajn|design|manual|manu[aá]l|brand|brandbook|logo|final|v\d+)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

let pdfjsReady = null;
async function loadPdfJs() {
  if (!pdfjsReady) {
    pdfjsReady = Promise.all([
      import('pdfjs-dist'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
    ]).then(([pdfjs, workerMod]) => {
      if (pdfjs.GlobalWorkerOptions && workerMod?.default) {
        pdfjs.GlobalWorkerOptions.workerSrc = workerMod.default;
      }
      return pdfjs;
    });
  }
  return pdfjsReady;
}

export async function parsePdfDesignManual(file) {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let pageCount = 0;
  let fullText = '';
  const detectedFonts = new Set();
  let previewDataUrl = '';
  let visualColors = [];

  try {
    const pdfjs = await loadPdfJs();
    const loadingTask = pdfjs.getDocument({ data: bytes, useSystemFonts: true });
    const pdf = await loadingTask.promise;
    pageCount = pdf.numPages || 1;
    const maxTextPages = Math.min(pageCount, 16);

    for (let p = 1; p <= maxTextPages; p++) {
      const page = await pdf.getPage(p);
      try {
        const tc = await page.getTextContent();
        const pageStr = (tc.items || []).map((it) => it.str || '').join(' ').replace(/\s+/g, ' ').trim();
        if (pageStr) fullText += (fullText ? '\n' : '') + pageStr;
        if (tc.styles) {
          for (const st of Object.values(tc.styles)) {
            const fam = (st?.fontFamily || '').replace(/['"]/g, '').trim();
            if (fam && !/^(sans-serif|serif|monospace|g_d\d)/i.test(fam)) detectedFonts.add(fam);
          }
        }
      } catch {}

      // Render first 3 pages at compact resolution to sample true corporate colors + cover thumbnail
      if (p <= 3) {
        try {
          const vp0 = page.getViewport({ scale: 1 });
          const scale = Math.min(1.0, 360 / Math.max(1, vp0.width));
          const vp = page.getViewport({ scale });
          const cv = document.createElement('canvas');
          cv.width = Math.max(1, Math.round(vp.width));
          cv.height = Math.max(1, Math.round(vp.height));
          const ctx = cv.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, cv.width, cv.height);
          await page.render({ canvasContext: ctx, viewport: vp }).promise;
          if (p === 1) previewDataUrl = cv.toDataURL('image/jpeg', 0.78);
          for (const c of sampleDominantColorsFromCanvas(cv)) {
            if (!visualColors.some((x) => colorDist(x, c) < 40)) visualColors.push(c);
          }
        } catch {}
      }
    }
    pdf.destroy?.();
  } catch (err) {
    // Fallback: extract printable ASCII & hex specs directly from raw PDF bytes so loading NEVER fails!
    console.warn('PDF.js fallback parser used:', err);
    const rawStr = new TextDecoder('latin1').decode(bytes.subarray(0, Math.min(bytes.length, 2_000_000)));
    const pageMatches = rawStr.match(/\/Type\s*\/Page\b/g);
    pageCount = pageMatches ? pageMatches.length : 1;
    const chunks = [...rawStr.matchAll(/\(([^()\\]{4,140})\)/g)].map((m) => m[1]).filter((s) => /[a-zA-Z]{3}/.test(s));
    fullText = chunks.slice(0, 80).join(' ');
  }

  // Merge explicit text-defined hex/RGB/CMYK colors first, then visually sampled PDF palette
  const textColors = extractColorsFromText(fullText);
  const allColors = [...textColors];
  for (const vc of visualColors) {
    if (!allColors.some((x) => colorDist(x, vc) < 36)) allColors.push(vc);
  }

  // Pick smart primary (darker/stronger), accent (most saturated/bright), secondary
  let primary = allColors[0] || '';
  let accent = allColors[1] || '';
  let secondary = allColors[2] || '';
  if (allColors.length >= 2) {
    const byLum = [...allColors].sort((a, b) => guessLuminance(a) - guessLuminance(b));
    primary = byLum[0];
    accent = byLum[byLum.length - 1];
    secondary = byLum[Math.min(1, byLum.length - 1)];
  }
  const textColor = primary && guessLuminance(primary) > 155 ? '#0f172a' : '#ffffff';

  const summaryParts = [];
  summaryParts.push(`PDF dizajnmanuál: ${file.name} (${pageCount} str.)`);
  if (allColors.length) summaryParts.push(`Farby z manuálu: ${allColors.slice(0, 5).join(', ')}`);
  if (detectedFonts.size) summaryParts.push(`Písma: ${[...detectedFonts].slice(0, 4).join(', ')}`);
  if (fullText) {
    const snippet = fullText.replace(/\s+/g, ' ').trim().slice(0, 1100);
    summaryParts.push(`Obsah manuálu: ${snippet}`);
  }

  return {
    fileName: file.name,
    suggestedName: cleanPdfTitle(file.name),
    pageCount,
    colors: allColors.slice(0, 5),
    primary,
    secondary,
    accent,
    textColor,
    fonts: [...detectedFonts].slice(0, 5),
    notes: summaryParts.join('\n'),
    previewDataUrl,
  };
}
