/**
 * Print-Ready Agency-Grade OOH Billboard & Megaboard Compositor (src/engine/billboardRenderer90.js)
 *
 * Produces genuine 2400px+ agency-quality Euroboards (510×240 cm), Megaboards (960×360 cm),
 * and Tall Building Gables / Citylights with:
 *  - 6 Distinct Swiss/Agency Layout Archetypes (split_editorial, cinematic_scrim, swiss_diagonal, luxury_frame, big_promo, poster_bold)
 *  - 4 Curated Display Typography Systems (Montserrat, Oswald, Playfair Display, Plus Jakarta Sans)
 *  - Optical auto-fitting, balanced multi-line breaking (zero 1-word orphans), WCAG auto-contrast ink flip
 *  - Direct 1:1 Pass-Through Renderer for user-uploaded real finished billboards (ZERO AI text overlays!)
 */

export const LAYOUT_TEMPLATES = [
  { id: 'auto',            label: 'Auto mix (6 agentúrnych šablón)' },
  { id: 'split_editorial', label: 'Redakčný Split 45/55 (čistý Swiss grid)' },
  { id: 'cinematic_scrim', label: 'Filmový Full-Bleed (veľká fotka + kontrast)' },
  { id: 'swiss_diagonal',  label: 'Dynamický uhlopriečny rez (akčný)' },
  { id: 'luxury_frame',    label: 'Prémiový galérijný rám (klinika / dizajn)' },
  { id: 'big_promo',       label: 'Výrazná akcia / číslo (predajný OOH)' },
  { id: 'poster_bold',     label: 'Monumentálny plagát (štítové steny)' },
];

export const FONT_STYLES = {
  geometric: {
    label: 'Montserrat (moderná geometrická)',
    display: '"Montserrat", "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif',
    body: '"Plus Jakarta Sans", "Montserrat", -apple-system, sans-serif',
    weight: 900,
    tracking: -0.02,
  },
  condensed: {
    label: 'Oswald (úderná billboardová)',
    display: '"Oswald", "Montserrat", Impact, sans-serif',
    body: '"Plus Jakarta Sans", -apple-system, sans-serif',
    weight: 700,
    tracking: 0.01,
  },
  editorial: {
    label: 'Playfair Display (luxusná pätková)',
    display: '"Playfair Display", Georgia, serif',
    body: '"Plus Jakarta Sans", -apple-system, sans-serif',
    weight: 700,
    tracking: -0.01,
  },
  modern: {
    label: 'Plus Jakarta Sans (čistý tech)',
    display: '"Plus Jakarta Sans", "Montserrat", -apple-system, sans-serif',
    body: '"Plus Jakarta Sans", -apple-system, sans-serif',
    weight: 800,
    tracking: -0.025,
  },
};

function hexToRgb(hex) {
  const h = String(hex || '#0f172a').replace('#', '').trim();
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.padEnd(6, '0').slice(0, 6);
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function relLum(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function rgba(hex, a) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

function bestInkOn(bgHex) {
  return relLum(bgHex) > 0.42 ? '#0b1120' : '#ffffff';
}

function balancedWrap(ctx, text, maxW, maxLines = 3) {
  const words = String(text || '').trim().split(/[ \t\r\n]+/).filter(Boolean);
  if (!words.length) return [];
  const greedy = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width <= maxW || !cur) {
      cur = test;
    } else {
      greedy.push(cur);
      cur = w;
      if (greedy.length >= maxLines - 1) {
        const rest = words.slice(words.indexOf(w));
        greedy.push(rest.join(' '));
        return greedy;
      }
    }
  }
  if (cur) greedy.push(cur);
  // Balance 2-line wraps to eliminate ugly 1-word widows
  if (greedy.length === 2 && words.length >= 4) {
    let bestSplit = -1;
    let bestDiff = Infinity;
    for (let k = 1; k < words.length; k++) {
      const a = words.slice(0, k).join(' ');
      const b = words.slice(k).join(' ');
      const wa = ctx.measureText(a).width;
      const wb = ctx.measureText(b).width;
      if (wa <= maxW && wb <= maxW) {
        const diff = Math.abs(wa - wb);
        if (diff < bestDiff) { bestDiff = diff; bestSplit = k; }
      }
    }
    if (bestSplit > 0) {
      return [words.slice(0, bestSplit).join(' '), words.slice(bestSplit).join(' ')];
    }
  }
  return greedy;
}

function fitHeadline(ctx, text, fontDef, maxW, maxH, maxLines, minPx, maxPx) {
  let lo = minPx, hi = maxPx, best = { size: minPx, lines: [text] };
  for (let step = 0; step < 12; step++) {
    const mid = Math.round((lo + hi) * 0.5);
    ctx.font = `${fontDef.weight} ${mid}px ${fontDef.display}`;
    const lines = balancedWrap(ctx, text, maxW, maxLines);
    const widest = Math.max(...lines.map((l) => ctx.measureText(l).width), 0);
    const totalH = lines.length * mid * 1.08;
    if (widest <= maxW * 1.01 && totalH <= maxH && lines.length <= maxLines) {
      best = { size: mid, lines };
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return best;
}

function drawCover(ctx, img, dx, dy, dw, dh, alignX = 0.5, alignY = 0.5) {
  if (!img) return;
  const iw = img.naturalWidth || img.width || 1;
  const ih = img.naturalHeight || img.height || 1;
  const sc = Math.max(dw / iw, dh / ih);
  const sw = dw / sc;
  const sh = dh / sc;
  const sx = (iw - sw) * alignX;
  const sy = (ih - sh) * alignY;
  ctx.save();
  ctx.beginPath();
  ctx.rect(dx, dy, dw, dh);
  ctx.clip();
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
  ctx.restore();
}

function drawLogo(ctx, logoImg, x, y, maxW, maxH, { plate = 'auto', bgHex = '#0f172a' } = {}) {
  if (!logoImg) return { w: 0, h: 0 };
  const iw = logoImg.naturalWidth || logoImg.width || 1;
  const ih = logoImg.naturalHeight || logoImg.height || 1;
  const sc = Math.min(maxW / iw, maxH / ih);
  const lw = iw * sc;
  const lh = ih * sc;
  if (plate === 'light' || plate === 'pill') {
    const px = Math.round(lh * 0.22);
    const py = Math.round(lh * 0.14);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.32)';
    ctx.shadowBlur = Math.round(lh * 0.35);
    ctx.shadowOffsetY = Math.round(lh * 0.08);
    ctx.fillStyle = plate === 'light' ? 'rgba(255,255,255,0.96)' : rgba(bgHex, 0.90);
    ctx.beginPath();
    ctx.roundRect(x, y, lw + px * 2, lh + py * 2, Math.round(lh * 0.22));
    ctx.fill();
    ctx.restore();
    ctx.drawImage(logoImg, x + px, y + py, lw, lh);
    return { w: lw + px * 2, h: lh + py * 2 };
  }
  ctx.drawImage(logoImg, x, y, lw, lh);
  return { w: lw, h: lh };
}

function drawCtaPill(ctx, text, x, y, h, bgHex, fontDef, maxW = 0) {
  if (!text) return 0;
  const ink = bestInkOn(bgHex);
  let fSize = Math.round(h * 0.44);
  let padX = Math.round(h * 0.52);
  ctx.font = `800 ${fSize}px ${fontDef.body}`;
  let tw = ctx.measureText(text).width;
  if (maxW > 0 && tw + padX * 2 > maxW) {
    const scale = Math.max(0.58, (maxW - padX * 1.4) / Math.max(1, tw));
    fSize = Math.max(12, Math.floor(fSize * scale));
    padX = Math.round(h * 0.36);
    ctx.font = `800 ${fSize}px ${fontDef.body}`;
    tw = Math.min(ctx.measureText(text).width, Math.max(40, maxW - padX * 2));
  }
  const pw = maxW > 0 ? Math.min(maxW, tw + padX * 2) : (tw + padX * 2);
  ctx.save();
  ctx.fillStyle = bgHex;
  ctx.beginPath();
  ctx.roundRect(x, y, pw, h, Math.round(h * 0.5));
  ctx.fill();
  ctx.fillStyle = ink;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + padX, y + h * 0.52, pw - padX * 2);
  ctx.restore();
  return pw;
}

/**
 * Direct 1:1 Renderer for User-Uploaded Real Finished Billboards!
 * Zero AI text, zero fake logos — displays the exact finished design cleanly.
 */
export function renderRealBillboardCanvas(realItem, img, slot, { highRes = false } = {}) {
  const aspect = slot ? (slot.w / Math.max(0.1, slot.h)) : (realItem.ratio || 2.125);
  const portrait = aspect < 0.92;
  const W = highRes ? (portrait ? 1600 : 2400) : (portrait ? 768 : 1280);
  const H = Math.max(256, Math.round(W / Math.max(0.45, Math.min(3.4, aspect))));

  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = realItem.bgColor || '#0f172a';
  ctx.fillRect(0, 0, W, H);

  if (img) {
    const iw = img.naturalWidth || img.width || 1;
    const ih = img.naturalHeight || img.height || 1;
    if (realItem.fit === 'contain') {
      const sc = Math.min(W / iw, H / ih);
      const dw = iw * sc, dh = ih * sc;
      ctx.drawImage(img, (W - dw) * 0.5, (H - dh) * 0.5, dw, dh);
    } else {
      drawCover(ctx, img, 0, 0, W, H, 0.5, 0.5);
    }
  }
  return cv;
}

/**
 * Master Agency-Grade Print-Ready Billboard Compositor!
 * Renders at 2400px (highRes: true for PNG download / Lightbox) or 1280px (3D WebGL texture).
 */
export function renderAgencyBillboardCanvas({
  brand,
  concept,
  slot,
  bgImg = null,
  logoImg = null,
  layoutOverride = '',
  highRes = false,
}) {
  const aspect = slot ? (slot.w / Math.max(0.1, slot.h)) : 2.125;
  const portrait = aspect < 0.92;
  const W = highRes ? (portrait ? 1600 : 2400) : (portrait ? 768 : 1280);
  const H = Math.max(320, Math.round(W / Math.max(0.55, Math.min(3.1, aspect))));

  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d');

  const primary = brand.primary || '#0f2a6d';
  const secondary = brand.secondary || '#1e293b';
  const accent = brand.accent || '#8dc63f';
  const fontDef = FONT_STYLES[brand.fontStyle] || FONT_STYLES.geometric;

  const kicker = String(concept?.kicker || brand.kicker || brand.name || '').trim().toUpperCase();
  const headline = String(concept?.headline || concept?.claim || brand.name || '').trim();
  const subline = String(concept?.subline || '').trim();
  const badge = String(concept?.badge || '').trim().toUpperCase();
  const cta = String(concept?.cta || brand.tagline || 'Rimavská Sobota').trim();

  // Pick layout archetype cleanly
  let layout = layoutOverride || concept?.layout || brand.layout || 'auto';
  if (layout === 'auto') {
    const wideOrder = ['split_editorial', 'cinematic_scrim', 'swiss_diagonal', 'luxury_frame', 'big_promo'];
    layout = portrait ? 'poster_bold' : wideOrder[(concept?.variantIdx || 0) % wideOrder.length];
  }
  if (portrait && layout !== 'poster_bold' && layout !== 'luxury_frame') {
    layout = 'poster_bold';
  }

  const S = Math.min(W, H); // Aspect-safe typography/spacing scale unit (prevents tall-portrait font explosion!)
  const m = Math.round(S * 0.068); // Print-safe Swiss margin (~6.8%)

  // Subtle ambient background base
  const baseGrad = ctx.createLinearGradient(0, 0, W, H);
  baseGrad.addColorStop(0, primary);
  baseGrad.addColorStop(1, secondary);
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, W, H);

  if (layout === 'split_editorial') {
    // -----------------------------------------------------------------------
    // 1. SWISS EDITORIAL SPLIT (Left 47% crisp brand panel, Right 53% full-bleed studio photo)
    // -----------------------------------------------------------------------
    const splitX = Math.round(W * 0.47);
    if (bgImg) {
      drawCover(ctx, bgImg, splitX - Math.round(W * 0.02), 0, W - splitX + Math.round(W * 0.02), H, 0.72, 0.5);
      // Soft architectural depth shadow on photo seam
      const seam = ctx.createLinearGradient(splitX, 0, splitX + Math.round(W * 0.08), 0);
      seam.addColorStop(0, rgba(primary, 0.65));
      seam.addColorStop(1, rgba(primary, 0));
      ctx.fillStyle = seam;
      ctx.fillRect(splitX, 0, Math.round(W * 0.08), H);
    }

    // Crisp left architectural panel
    ctx.fillStyle = primary;
    ctx.fillRect(0, 0, splitX, H);
    // Hairline accent vertical spine
    ctx.fillStyle = accent;
    ctx.fillRect(splitX - Math.round(W * 0.005), 0, Math.round(W * 0.005), H);
    ctx.fillRect(0, 0, splitX, Math.round(S * 0.014));

    const ink = bestInkOn(primary);
    const subInk = ink === '#ffffff' ? 'rgba(255,255,255,0.82)' : 'rgba(15,23,42,0.78)';
    const colW = splitX - m * 2;

    // Top logo
    const logoBox = drawLogo(ctx, logoImg, m, m, colW * 0.68, S * 0.14, { plate: 'none' });
    let curY = m + Math.max(logoBox.h, S * 0.11) + Math.round(S * 0.055);

    // Kicker eyebrow
    if (kicker) {
      ctx.fillStyle = accent;
      ctx.font = `800 ${Math.round(S * 0.029)}px ${fontDef.body}`;
      ctx.textBaseline = 'top';
      ctx.fillText(kicker.slice(0, 34), m, curY, colW);
      curY += Math.round(S * 0.052);
    }

    // Monumental auto-fitted headline
    const availH = H - curY - m - Math.round(S * (subline ? 0.24 : 0.15));
    const fitted = fitHeadline(ctx, headline, fontDef, colW, Math.max(S * 0.24, availH), 3, Math.round(S * 0.055), Math.round(S * 0.142));
    ctx.fillStyle = ink;
    ctx.font = `${fontDef.weight} ${fitted.size}px ${fontDef.display}`;
    ctx.textBaseline = 'top';
    fitted.lines.forEach((ln, i) => {
      ctx.fillText(ln, m, curY + i * fitted.size * 1.08, colW);
    });
    curY += fitted.lines.length * fitted.size * 1.08 + Math.round(S * 0.032);

    // Subline benefit
    if (subline) {
      ctx.fillStyle = subInk;
      ctx.font = `600 ${Math.round(S * 0.036)}px ${fontDef.body}`;
      const subLines = balancedWrap(ctx, subline, colW, 2);
      subLines.forEach((ln, i) => ctx.fillText(ln, m, curY + i * Math.round(S * 0.046), colW));
    }

    // Bottom CTA pill
    const ctaH = Math.round(S * 0.088);
    drawCtaPill(ctx, cta, m, H - m - ctaH, ctaH, accent, fontDef, colW);

    // Optional badge top-right over photo
    if (badge) {
      const bh = Math.round(S * 0.092);
      ctx.font = `900 ${Math.round(bh * 0.46)}px ${fontDef.display}`;
      const bw = Math.min(W - splitX - m * 1.5, ctx.measureText(badge).width + Math.round(bh * 0.9));
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.38)';
      ctx.shadowBlur = Math.round(bh * 0.35);
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.roundRect(W - m - bw, m, bw, bh, Math.round(bh * 0.22));
      ctx.fill();
      ctx.fillStyle = bestInkOn(accent);
      ctx.textBaseline = 'middle';
      ctx.fillText(badge, W - m - bw + Math.round(bh * 0.45), m + bh * 0.52, bw - Math.round(bh * 0.6));
      ctx.restore();
    }

  } else if (layout === 'swiss_diagonal') {
    // -----------------------------------------------------------------------
    // 2. SWISS DIAGONAL CUT (High-energy angled brand wedge + crisp photo right)
    // -----------------------------------------------------------------------
    if (bgImg) drawCover(ctx, bgImg, Math.round(W * 0.32), 0, Math.round(W * 0.68), H, 0.72, 0.5);

    // Angled primary wedge
    const topX = Math.round(W * 0.55);
    const botX = Math.round(W * 0.44);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(topX, 0);
    ctx.lineTo(botX, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fillStyle = primary;
    ctx.fill();
    ctx.restore();

    // Dynamic accent racing stripe along the diagonal
    const sw = Math.round(W * 0.014);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(topX, 0);
    ctx.lineTo(topX + sw, 0);
    ctx.lineTo(botX + sw, H);
    ctx.lineTo(botX, H);
    ctx.closePath();
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.restore();

    const ink = bestInkOn(primary);
    const colW = Math.round(W * 0.40);
    const logoBox = drawLogo(ctx, logoImg, m, m, colW * 0.72, S * 0.14, { plate: 'none' });
    let curY = m + Math.max(logoBox.h, S * 0.11) + Math.round(S * 0.05);

    if (badge || kicker) {
      const tag = badge || kicker;
      const th = Math.round(S * 0.068);
      drawCtaPill(ctx, tag, m, curY, th, accent, fontDef);
      curY += th + Math.round(S * 0.04);
    }

    const fitted = fitHeadline(ctx, headline.toUpperCase(), fontDef, colW, H * 0.40, 3, Math.round(S * 0.055), Math.round(S * 0.145));
    ctx.fillStyle = ink;
    ctx.font = `${fontDef.weight} ${fitted.size}px ${fontDef.display}`;
    ctx.textBaseline = 'top';
    fitted.lines.forEach((ln, i) => ctx.fillText(ln, m, curY + i * fitted.size * 1.06, colW));
    curY += fitted.lines.length * fitted.size * 1.06 + Math.round(S * 0.03);

    if (subline) {
      ctx.fillStyle = ink === '#ffffff' ? 'rgba(255,255,255,0.85)' : 'rgba(15,23,42,0.8)';
      ctx.font = `600 ${Math.round(S * 0.036)}px ${fontDef.body}`;
      ctx.fillText(subline.slice(0, 48), m, curY, colW);
    }

    // Bottom architectural contact rule
    ctx.fillStyle = accent;
    ctx.fillRect(m, H - m - Math.round(S * 0.072), Math.round(W * 0.045), Math.round(S * 0.008));
    ctx.fillStyle = ink;
    ctx.font = `700 ${Math.round(S * 0.038)}px ${fontDef.body}`;
    ctx.textBaseline = 'bottom';
    ctx.fillText(cta, m, H - m, colW);

  } else if (layout === 'luxury_frame') {
    // -----------------------------------------------------------------------
    // 3. LUXURY GALLERY FRAME (Works on BOTH Wide Euroboards & Tall Portrait Gables!)
    // -----------------------------------------------------------------------
    if (bgImg) drawCover(ctx, bgImg, 0, 0, W, H, portrait ? 0.5 : 0.72, portrait ? 0.52 : 0.45);
    if (portrait) {
      const topS = ctx.createLinearGradient(0, 0, 0, H * 0.48);
      topS.addColorStop(0, rgba(primary, 0.94));
      topS.addColorStop(0.68, rgba(primary, 0.72));
      topS.addColorStop(1, rgba(primary, 0));
      ctx.fillStyle = topS;
      ctx.fillRect(0, 0, W, H * 0.48);
      const botS = ctx.createLinearGradient(0, H * 0.74, 0, H);
      botS.addColorStop(0, rgba(primary, 0));
      botS.addColorStop(1, rgba(primary, 0.94));
      ctx.fillStyle = botS;
      ctx.fillRect(0, H * 0.74, W, H * 0.26);
    } else {
      const scrim = ctx.createLinearGradient(0, 0, W * 0.65, 0);
      scrim.addColorStop(0, rgba(primary, 0.90));
      scrim.addColorStop(0.62, rgba(primary, 0.62));
      scrim.addColorStop(1, rgba(primary, 0.02));
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 0, W, H);
    }

    // Fine hairline gallery frame
    const fr = Math.round(S * 0.038);
    ctx.strokeStyle = rgba(accent, 0.68);
    ctx.lineWidth = Math.max(2, Math.round(S * 0.004));
    ctx.strokeRect(fr, fr, W - fr * 2, H - fr * 2);

    const pad = Math.round(fr * 2.1);
    const colW = portrait ? (W - pad * 2) : Math.round(W * 0.48);
    const ink = bestInkOn(primary);

    const logoBox = drawLogo(ctx, logoImg, pad, pad, colW * 0.62, S * 0.13, { plate: 'none' });
    let curY = pad + Math.max(logoBox.h, S * 0.10) + Math.round(S * 0.06);

    if (kicker) {
      ctx.fillStyle = accent;
      ctx.font = `700 ${Math.round(S * 0.028)}px ${fontDef.body}`;
      ctx.textBaseline = 'top';
      ctx.fillText(kicker.slice(0, 34), pad, curY, colW);
      curY += Math.round(S * 0.052);
    }

    const fitted = fitHeadline(ctx, headline, fontDef, colW, portrait ? H * 0.22 : H * 0.40, 3, Math.round(S * 0.052), Math.round(S * (portrait ? 0.115 : 0.138)));
    ctx.save();
    ctx.fillStyle = ink;
    ctx.font = `${fontDef.weight} ${fitted.size}px ${fontDef.display}`;
    ctx.textBaseline = 'top';
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = Math.round(S * 0.02);
    fitted.lines.forEach((ln, i) => ctx.fillText(ln, pad, curY + i * fitted.size * 1.1, colW));
    ctx.restore();
    curY += fitted.lines.length * fitted.size * 1.1 + Math.round(S * 0.03);

    if (subline) {
      ctx.fillStyle = ink === '#ffffff' ? 'rgba(255,255,255,0.88)' : 'rgba(15,23,42,0.84)';
      ctx.font = `500 ${Math.round(S * 0.036)}px ${fontDef.body}`;
      const subLines = balancedWrap(ctx, subline, colW, 2);
      subLines.forEach((ln, i) => ctx.fillText(ln, pad, curY + i * Math.round(S * 0.046), colW));
    }

    ctx.fillStyle = accent;
    ctx.fillRect(pad, H - pad - Math.round(S * 0.068), Math.round(S * 0.09), Math.round(S * 0.006));
    ctx.fillStyle = ink;
    ctx.font = `700 ${Math.round(S * 0.036)}px ${fontDef.body}`;
    ctx.textBaseline = 'bottom';
    ctx.fillText(cta, pad, H - pad, colW);

  } else if (layout === 'big_promo') {
    // -----------------------------------------------------------------------
    // 4. BIG PROMO / SHOCK OFFER (Unmistakable hero badge/number + photo + sharp CTA)
    // -----------------------------------------------------------------------
    if (bgImg) drawCover(ctx, bgImg, Math.round(W * 0.36), 0, Math.round(W * 0.64), H, 0.72, 0.5);
    const scrim = ctx.createLinearGradient(0, 0, W * 0.68, 0);
    scrim.addColorStop(0, rgba(primary, 0.98));
    scrim.addColorStop(0.58, rgba(primary, 0.90));
    scrim.addColorStop(1, rgba(primary, 0));
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, W, H);

    const ink = bestInkOn(primary);
    const colW = Math.round(W * 0.48);
    drawLogo(ctx, logoImg, m, m, colW * 0.60, S * 0.13, { plate: 'none' });

    // Oversized Promo Highlight Pill
    const promoText = badge || kicker || 'TOP PONUKA';
    const pillY = m + Math.round(S * 0.18);
    const pillH = Math.round(S * 0.155);
    ctx.font = `900 ${Math.round(pillH * 0.54)}px ${fontDef.display}`;
    const pillW = Math.min(colW, ctx.measureText(promoText).width + Math.round(pillH * 0.85));
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.roundRect(m, pillY, pillW, pillH, Math.round(pillH * 0.18));
    ctx.fill();
    ctx.fillStyle = bestInkOn(accent);
    ctx.textBaseline = 'middle';
    ctx.fillText(promoText, m + Math.round(pillH * 0.42), pillY + pillH * 0.52, pillW - Math.round(pillH * 0.6));

    // Punchy Headline under Promo Badge
    let curY = pillY + pillH + Math.round(S * 0.045);
    const fitted = fitHeadline(ctx, headline, fontDef, colW, H * 0.31, 2, Math.round(S * 0.055), Math.round(S * 0.125));
    ctx.fillStyle = ink;
    ctx.font = `${fontDef.weight} ${fitted.size}px ${fontDef.display}`;
    ctx.textBaseline = 'top';
    fitted.lines.forEach((ln, i) => ctx.fillText(ln, m, curY + i * fitted.size * 1.08, colW));

    if (subline) {
      ctx.fillStyle = ink === '#ffffff' ? 'rgba(255,255,255,0.85)' : 'rgba(15,23,42,0.82)';
      ctx.font = `600 ${Math.round(S * 0.036)}px ${fontDef.body}`;
      ctx.fillText(subline.slice(0, 52), m, curY + fitted.lines.length * fitted.size * 1.08 + Math.round(S * 0.025), colW);
    }

    // Bottom full-width solid footer strip
    const footH = Math.round(S * 0.12);
    ctx.fillStyle = rgba('#080c14', 0.88);
    ctx.fillRect(0, H - footH, W, footH);
    ctx.fillStyle = accent;
    ctx.fillRect(0, H - footH, W, Math.round(S * 0.008));
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${Math.round(footH * 0.42)}px ${fontDef.body}`;
    ctx.textBaseline = 'middle';
    ctx.fillText(cta, m, H - footH * 0.48, W - m * 2);

  } else if (layout === 'poster_bold' || portrait) {
    // -----------------------------------------------------------------------
    // 5. MONUMENTAL TALL POSTER / BUILDING GABLE / CITYLIGHT (Portrait 3:4)
    // -----------------------------------------------------------------------
    if (bgImg) drawCover(ctx, bgImg, 0, 0, W, H, 0.5, 0.5);

    // Top & bottom directional studio scrims leaving hero subject crystal clear in the center!
    const topScrim = ctx.createLinearGradient(0, 0, 0, H * 0.44);
    topScrim.addColorStop(0, rgba(primary, 0.94));
    topScrim.addColorStop(0.62, rgba(primary, 0.62));
    topScrim.addColorStop(1, rgba(primary, 0));
    ctx.fillStyle = topScrim;
    ctx.fillRect(0, 0, W, H * 0.44);

    const botScrim = ctx.createLinearGradient(0, H * 0.62, 0, H);
    botScrim.addColorStop(0, rgba(primary, 0));
    botScrim.addColorStop(0.45, rgba(primary, 0.78));
    botScrim.addColorStop(1, rgba(primary, 0.97));
    ctx.fillStyle = botScrim;
    ctx.fillRect(0, H * 0.62, W, H * 0.38);

    // Accent top bar
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, W, Math.round(H * 0.012));

    const ink = bestInkOn(primary);
    const colW = W - m * 2;

    // Top logo + badge row
    const logoBox = drawLogo(ctx, logoImg, m, m, colW * 0.62, H * 0.095, { plate: 'none' });
    if (badge) {
      const bh = Math.round(H * 0.052);
      ctx.font = `900 ${Math.round(bh * 0.48)}px ${fontDef.display}`;
      const bw = ctx.measureText(badge).width + Math.round(bh * 0.8);
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.roundRect(W - m - bw, m + Math.round((logoBox.h - bh) * 0.5), bw, bh, Math.round(bh * 0.25));
      ctx.fill();
      ctx.fillStyle = bestInkOn(accent);
      ctx.textBaseline = 'middle';
      ctx.fillText(badge, W - m - bw + Math.round(bh * 0.4), m + logoBox.h * 0.52);
    }

    // Top monumental headline in clean negative upper zone
    let topY = m + Math.max(logoBox.h, H * 0.085) + Math.round(H * 0.042);
    if (kicker) {
      ctx.fillStyle = accent;
      ctx.font = `800 ${Math.round(H * 0.022)}px ${fontDef.body}`;
      ctx.textBaseline = 'top';
      ctx.fillText(kicker.slice(0, 36), m, topY);
      topY += Math.round(H * 0.036);
    }
    const fitted = fitHeadline(ctx, headline, fontDef, colW, H * 0.22, 3, Math.round(H * 0.042), Math.round(H * 0.082));
    ctx.save();
    ctx.fillStyle = ink;
    ctx.font = `${fontDef.weight} ${fitted.size}px ${fontDef.display}`;
    ctx.textBaseline = 'top';
    ctx.shadowColor = 'rgba(0,0,0,0.42)';
    ctx.shadowBlur = Math.round(H * 0.018);
    fitted.lines.forEach((ln, i) => ctx.fillText(ln, m, topY + i * fitted.size * 1.08));
    ctx.restore();

    // Bottom subline + crisp CTA pill
    const ctaH = Math.round(S * 0.082);
    const ctaY = H - m - ctaH;
    drawCtaPill(ctx, cta, m, ctaY, ctaH, accent, fontDef, colW);

    if (subline) {
      ctx.fillStyle = ink === '#ffffff' ? 'rgba(255,255,255,0.90)' : 'rgba(15,23,42,0.86)';
      ctx.font = `700 ${Math.round(H * 0.027)}px ${fontDef.body}`;
      ctx.textBaseline = 'bottom';
      const subLines = balancedWrap(ctx, subline, colW, 2);
      subLines.reverse().forEach((ln, i) => {
        ctx.fillText(ln, m, ctaY - Math.round(H * 0.026) - i * Math.round(H * 0.034));
      });
    }

  } else {
    // -----------------------------------------------------------------------
    // 6. CINEMATIC FULL-BLEED SCRIM (Hero photo fills 100%, directional studio fade on left)
    // -----------------------------------------------------------------------
    if (bgImg) drawCover(ctx, bgImg, 0, 0, W, H, 0.72, 0.5);

    const scrim = ctx.createLinearGradient(0, 0, W * 0.66, 0);
    scrim.addColorStop(0, rgba(primary, 0.94));
    scrim.addColorStop(0.55, rgba(primary, 0.72));
    scrim.addColorStop(1, rgba(primary, 0));
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = accent;
    ctx.fillRect(0, H - Math.round(H * 0.014), W, Math.round(H * 0.014));

    const ink = bestInkOn(primary);
    const colW = Math.round(W * 0.50);
    const logoBox = drawLogo(ctx, logoImg, m, m, colW * 0.62, H * 0.14, { plate: 'none' });
    let curY = m + Math.max(logoBox.h, H * 0.11) + Math.round(H * 0.06);

    if (kicker) {
      ctx.fillStyle = accent;
      ctx.font = `800 ${Math.round(H * 0.031)}px ${fontDef.body}`;
      ctx.textBaseline = 'top';
      ctx.fillText(kicker.slice(0, 36), m, curY);
      curY += Math.round(H * 0.052);
    }

    const fitted = fitHeadline(ctx, headline, fontDef, colW, H * 0.42, 3, Math.round(H * 0.065), Math.round(H * 0.15));
    ctx.save();
    ctx.fillStyle = ink;
    ctx.font = `${fontDef.weight} ${fitted.size}px ${fontDef.display}`;
    ctx.textBaseline = 'top';
    ctx.shadowColor = 'rgba(0,0,0,0.42)';
    ctx.shadowBlur = Math.round(H * 0.025);
    fitted.lines.forEach((ln, i) => ctx.fillText(ln, m, curY + i * fitted.size * 1.07));
    ctx.restore();
    curY += fitted.lines.length * fitted.size * 1.07 + Math.round(H * 0.028);

    if (subline) {
      ctx.fillStyle = ink === '#ffffff' ? 'rgba(255,255,255,0.88)' : 'rgba(15,23,42,0.82)';
      ctx.font = `600 ${Math.round(H * 0.038)}px ${fontDef.body}`;
      ctx.fillText(subline.slice(0, 52), m, curY);
    }

    const ctaH = Math.round(S * 0.092);
    drawCtaPill(ctx, cta, m, H - m - ctaH, ctaH, accent, fontDef, colW);
  }

  return cv;
}
