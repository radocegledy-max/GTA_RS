import {CanvasTexture, Color, MeshStandardMaterial, SRGBColorSpace} from 'three';
import {perforatedWall} from './facadePlan.js';
import {localFacade47} from './retail47.js';

// Evidence-verified commercial storefronts & showrooms (r3):
//   #2078 — BILLA (P. Hostinského): full-height reflective curtain wall with amber-gold
//           lower halftone band, 2.45 m cantilevered bronze/taupe soffit canopy + downlights,
//           yellow boxed entrance portal, suspended glowing BILLA sign, real side walls 1 & 14.
//   #3837 — AUTORIS Škoda (Školská 885/36): silver-white Alucobond panels, 10 tall recessed
//           showroom glazing bays on edge 13, projecting 4.82 m Škoda entrance portal tower
//           (u=22.13..26.95, +0.55 m), and 4 showroom bays on side returns 12 & 14.
//   #3140 — Sídlisko Rimava hall/commercial: SRF1-verified solid upper wall (zero 2nd-floor
//           windows, zero historic oak door), central 3.80 x 3.20 m recessed glazed shopfront
//           portal (u=9.90..13.70) + secondary service door (u=17.0..18.0) + dark roof fascia.

const paint = hex => new Color('#' + hex).toArray();
const up = [0, 1, 0], down = [0, -1, 0];

function ensureBillaLogoMat(mats) {
  if (!mats) return null;
  const key = 'billaLogo160';
  if (Object.hasOwn(mats, key)) return mats[key] ? key : null;
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 192;
  const ctx = cv.getContext?.('2d');
  if (!ctx) return null;
  // Crisp dark backing behind bold glowing BILLA yellow condensed channel letters
  ctx.fillStyle = '#1c2026';
  ctx.fillRect(0, 0, 512, 192);
  ctx.fillStyle = '#fad000';
  ctx.font = '900 132px "Arial Black", Impact, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BILLA', 256, 104, 476);
  const map = new CanvasTexture(cv);
  map.colorSpace = SRGBColorSpace;
  mats[key] = new MeshStandardMaterial({
    map,
    emissive: new Color(0xf5b800),
    emissiveMap: map,
    emissiveIntensity: 0.45,
    roughness: 0.30,
    metalness: 0.08,
  });
  return key;
}

function ensureAutorisSignMat(mats) {
  if (!mats) return null;
  const key = 'autorisSign160';
  if (Object.hasOwn(mats, key)) return mats[key] ? key : null;
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 128;
  const ctx = cv.getContext?.('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#181c22';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#4ba82e';
  ctx.fillRect(0, 114, 512, 14);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('AUTORIS  ŠKODA', 256, 60, 480);
  const map = new CanvasTexture(cv);
  map.colorSpace = SRGBColorSpace;
  mats[key] = new MeshStandardMaterial({map, roughness: 0.42, metalness: 0.14});
  return key;
}

function renderBilla2078(b, i, builder, base, mats) {
  const f = localFacade47(b, i, builder, base);
  const {L, a, c, n, p} = f;
  const H = Math.max(7.6, b.h || 7.93);
  const bronzeFascia = paint('7c6150');
  const bronzeSoffit = paint('4c3a30');
  const bronzePier = paint('8b6d5b');
  const billaYellow = paint('f7c600');
  const mullionBlack = paint('181b20');
  const sideGrey = paint('b0b5ba');
  const orangePanel = paint('f48225');
  const steelRod = paint('b8c0c8');
  const copingDark = paint('262a30');
  const glassKey = mats?.billaCurtainGlass ? 'billaCurtainGlass' : 'shopGlass';
  const yellowKey = mats?.billaSignYellow ? 'billaSignYellow' : 'plasterClean';

  const canopyY0 = 6.15;
  const canopyY1 = H;

  // Front reflective curtain-wall elevations (0, 15, 16, 17, 18)
  if ([0, 15, 16, 17, 18].includes(i)) {
    // Sleek dark floor sill track (no stone plinth)
    f.face(0, L, -0.55, 0.06, 0.01, mullionBlack);

    let gL = 0, gR = L, nBays = 10;
    if (i === 0) {
      // Right bronze end pier (u = 14.82..L)
      const pierL = Math.max(L - 0.90, L * 0.92);
      f.box(pierL, L, -0.55, canopyY0, -0.14, 0.12, bronzePier);
      gL = 0; gR = pierL; nBays = 10;
    } else if (i === 15) {
      // Left bronze end pier (u = 0..0.90)
      const pierR = Math.min(0.90, L * 0.08);
      f.box(0, pierR, -0.55, canopyY0, -0.14, 0.12, bronzePier);
      gL = pierR; gR = L; nBays = 10;
    } else if (i === 17) {
      gL = 0; gR = L; nBays = 4;
    } else {
      // Side returns 16 & 18
      gL = 0; gR = L; nBays = 2;
    }

    // Full-height reflective curtain-wall bays with amber-gold lower diamond-halftone gradient
    const bayW = (gR - gL) / nBays;
    for (let k = 0; k < nBays; k++) {
      const u0 = gL + k * bayW, u1 = u0 + bayW;
      builder.addQuad(
        glassKey,
        p(u0, 0.06, -0.10), p(u1, 0.06, -0.10), p(u1, canopyY0, -0.10), p(u0, canopyY0, -0.10),
        [0, 0], [1, 0], [1, 1], [0, 1], n
      );
      // Slim anodized black vertical mullion on divider
      f.box(u0 - 0.032, u0 + 0.032, 0.06, canopyY0, -0.12, 0.02, mullionBlack);
    }
    f.box(gR - 0.032, gR + 0.032, 0.06, canopyY0, -0.12, 0.02, mullionBlack);
    // Continuous slim horizontal transoms at y=3.45m and y=5.45m
    f.box(gL, gR, 3.41, 3.49, -0.12, 0.02, mullionBlack);
    f.box(gL, gR, 5.42, 5.48, -0.12, 0.02, mullionBlack);

    // Edge 0 bays 1-2: black-framed double exit door
    if (i === 0 && gR > 3.0) {
      f.box(0.06, 2.90, 2.38, 2.46, -0.12, 0.04, mullionBlack);
      f.box(1.45, 1.51, 0.06, 2.42, -0.12, 0.04, mullionBlack);
      f.box(1.34, 1.38, 0.85, 1.32, 0.02, 0.07, steelRod);
      f.box(1.58, 1.62, 0.85, 1.32, 0.02, 0.07, steelRod);
    }

    // Cantilevered dark bronze/taupe soffit canopy (y = 6.15..H)
    if (i === 0 || i === 15 || i === 17) {
      const cL = i === 15 ? -0.25 : 0;
      const cR = i === 0 ? L + 0.25 : L;
      const proj = 2.45;
      // Outer fascia + top dark drip cap + side returns + soffit underside
      f.face(cL, cR, canopyY0, canopyY1 - 0.08, proj, bronzeFascia);
      f.face(cL, cR, canopyY1 - 0.08, canopyY1, proj + 0.02, copingDark);
      f.side(cL, canopyY0, canopyY1, 0, proj, -1, bronzeFascia);
      f.side(cR, canopyY0, canopyY1, 0, proj, 1, bronzeFascia);
      f.slab(cL, cR, canopyY1, 0, proj, up, copingDark);
      f.slab(cL, cR, canopyY0, 0, proj, down, bronzeSoffit);
      // Warm recessed LED soffit downlights every ~3.2m
      for (let u = 1.6; u < L - 0.8; u += 3.2) {
        builder.addQuad(
          'warmInteriorGlow',
          p(u - 0.11, canopyY0 - 0.012, 1.24), p(u + 0.11, canopyY0 - 0.012, 1.24),
          p(u + 0.11, canopyY0 - 0.012, 1.46), p(u - 0.11, canopyY0 - 0.012, 1.46),
          [0, 0], [1, 0], [1, 1], [0, 1], down
        );
      }
    } else {
      // Inner vestibule returns 16 & 18 bridge canopy cleanly
      f.box(0, L, canopyY0, canopyY1 - 0.08, 0, 0.45, bronzeFascia);
      f.box(0, L, canopyY1 - 0.08, canopyY1, 0, 0.47, copingDark);
    }

    // Central entrance bay (edge 17): yellow boxed portal + automatic glass doors + glowing BILLA sign
    if (i === 17 && L >= 5.2) {
      const pL = 1.05, pR = Math.min(5.10, L - 0.90), pH = 2.78, fw = 0.24;
      // Inverted-U bright BILLA yellow boxed portal
      f.box(pL, pL + fw, 0.0, pH, -0.05, 0.32, billaYellow);
      f.box(pR - fw, pR, 0.0, pH, -0.05, 0.32, billaYellow);
      f.box(pL, pR, pH - fw, pH, -0.05, 0.32, billaYellow);
      // Glowing front edge faces in billaSignYellow
      if (yellowKey === 'billaSignYellow') {
        builder.addQuad(yellowKey, p(pL, 0.0, 0.325), p(pL + fw, 0.0, 0.325), p(pL + fw, pH, 0.325), p(pL, pH, 0.325), [0,0],[1,0],[1,1],[0,1], n);
        builder.addQuad(yellowKey, p(pR - fw, 0.0, 0.325), p(pR, 0.0, 0.325), p(pR, pH, 0.325), p(pR - fw, pH, 0.325), [0,0],[1,0],[1,1],[0,1], n);
        builder.addQuad(yellowKey, p(pL, pH - fw, 0.325), p(pR, pH - fw, 0.325), p(pR, pH, 0.325), p(pL, pH, 0.325), [0,0],[1,0],[1,1],[0,1], n);
      }
      // Recessed automatic sliding glass doors inside yellow portal
      const dL = pL + fw, dR = pR - fw, dH = pH - fw;
      f.face(dL, dR, 0.04, dH, -0.18, undefined, 'shopGlass');
      const mid = (dL + dR) * 0.5;
      for (const sx of [dL + 0.02, dL + (dR - dL) * 0.26, mid, dR - (dR - dL) * 0.26, dR - 0.02]) {
        f.box(sx - 0.025, sx + 0.025, 0.04, dH, -0.19, -0.12, mullionBlack);
      }
      // Suspended glowing BILLA sign under canopy overhang + 2 steel suspension rods
      const sL = 0.68, sR = Math.min(5.32, L - 0.68), sY0 = 4.65, sY1 = 5.90;
      f.box(sL, sR, sY0, sY1, 0.34, 0.54, mullionBlack);
      const logoMat = ensureBillaLogoMat(mats);
      if (logoMat) {
        builder.addQuad(
          logoMat,
          p(sL + 0.03, sY0 + 0.03, 0.546), p(sR - 0.03, sY0 + 0.03, 0.546),
          p(sR - 0.03, sY1 - 0.03, 0.546), p(sL + 0.03, sY1 - 0.03, 0.546),
          [0, 0], [1, 0], [1, 1], [0, 1], n
        );
      } else {
        f.face(sL + 0.06, sR - 0.06, sY0 + 0.06, sY1 - 0.06, 0.546, billaYellow);
      }
      for (const rx of [sL + 0.24, sR - 0.24]) {
        f.box(rx - 0.025, rx + 0.025, sY1, canopyY0 + 0.02, 0.42, 0.47, steelRod);
      }
    }
    return true;
  }

  // NE side wall 2078_14 (61.94 m)
  if (i === 14) {
    const bays = [
      {l: 16.3, r: 22.0, b: 0.04, t: 2.85, cols: 3},
      {l: 29.7, r: 37.3, b: 0.04, t: 2.85, cols: 4},
      {l: 44.9, r: 52.8, b: 0.04, t: 2.85, cols: 4},
    ].filter(q => q.r < L - 0.2);
    perforatedWall(builder, f.at(0, 0), [a, c], n, L, base, -0.55, H, bays, sideGrey);
    f.face(0, L, H - 0.16, H, 0.03, copingDark);
    for (const q of bays) {
      f.side(q.l, q.b, q.t, -0.16, 0, 1, mullionBlack);
      f.side(q.r, q.b, q.t, -0.16, 0, -1, mullionBlack);
      f.slab(q.l, q.r, q.t, -0.16, 0, down, mullionBlack);
      f.face(q.l, q.r, q.b, q.t, -0.16, undefined, 'shopGlass');
      for (let k = 0; k <= q.cols; k++) {
        const u = q.l + (q.r - q.l) * k / q.cols;
        f.box(u - 0.035, u + 0.035, q.b, q.t, -0.17, -0.08, mullionBlack);
      }
      // Slim cantilevered metal hood
      f.box(q.l - 0.15, q.r + 0.15, q.t, q.t + 0.13, 0, 0.65, mullionBlack);
    }
    // 2 backlit bright orange BILLA graphic panels
    for (const [oL, oR] of [[22.3, 28.2], [38.6, 44.4]]) {
      if (oR < L - 0.2) f.box(oL, oR, 2.05, 5.65, 0, 0.12, orangePanel);
    }
    // 2 dark service doors at left
    for (const [dL, dR] of [[4.3, 5.9], [7.0, 8.6]]) {
      if (dR < L - 0.2) f.box(dL, dR, 0.0, 2.35, -0.04, 0.06, mullionBlack);
    }
    return true;
  }

  // SW side wall 2078_1 (62.08 m)
  if (i === 1) {
    const wins = [
      {l: 40.7, r: 42.5, b: 1.03, t: 2.82},
      {l: 42.8, r: 44.6, b: 1.03, t: 2.82},
      {l: 46.0, r: 47.5, b: 1.03, t: 2.82},
      {l: 47.8, r: 49.3, b: 1.03, t: 2.82},
      {l: 57.7, r: 59.8, b: 1.03, t: 2.82},
    ].filter(q => q.r < L - 0.2);
    perforatedWall(builder, f.at(0, 0), [a, c], n, L, base, -0.55, H, wins, sideGrey);
    f.face(0, L, H - 0.16, H, 0.03, copingDark);
    // Warm bronze front wrap pier (u = 0..2.80m)
    f.box(0, Math.min(2.80, L), -0.55, H, -0.02, 0.08, bronzePier);
    // Narrow dark service door at u = 37.5m
    if (L > 39) f.box(36.85, 38.15, 0.0, 2.35, -0.04, 0.06, mullionBlack);
    for (const q of wins) {
      f.side(q.l, q.b, q.t, -0.14, 0, 1, mullionBlack);
      f.side(q.r, q.b, q.t, -0.14, 0, -1, mullionBlack);
      f.slab(q.l, q.r, q.t, -0.14, 0, down, mullionBlack);
      f.slab(q.l, q.r, q.b, -0.14, 0, up, mullionBlack);
      f.face(q.l, q.r, q.b, q.t, -0.14, undefined, 'shopGlass');
      f.box(q.l, q.r, q.b - 0.03, q.b + 0.03, -0.15, 0.04, mullionBlack);
    }
    // 3 upper dark louvered vents (u = 45.6..50.9m, y = 5.61..6.75m)
    for (const [vL, vR] of [[45.6, 47.1], [47.5, 49.0], [49.4, 50.9]]) {
      if (vR < L - 0.2) f.box(vL, vR, 5.61, 6.75, -0.02, 0.06, copingDark);
    }
    return true;
  }

  return false;
}

function renderAutoris3837(b, i, builder, base, mats) {
  if (![12, 13, 14].includes(i)) return false;
  const f = localFacade47(b, i, builder, base);
  const {L, a, c, n, p} = f;
  const H = Math.max(5.25, b.h || 5.25);
  const alucobond = paint('ccd1d7');
  const seam = paint('969da6');
  const darkMetal = paint('22262d');
  const skodaGreen = paint('4ba82e');
  const sillWhite = paint('eceef0');

  if (i === 13) {
    const centers = [11.23, 14.21, 17.19, 20.17, 28.80, 31.80, 34.85, 38.20, 41.13, 44.11];
    const wins = centers
      .map(u => ({l: u - 0.825, r: u + 0.825, b: 0.85, t: 3.55}))
      .filter(q => q.l > 0.3 && q.r < L - 0.3);
    // Portal cutout in main wall plane (u = 22.65..26.45, y = 0.04..3.55)
    const portalHole = L > 27.5 ? [{l: 22.65, r: 26.45, b: 0.04, t: 3.55}] : [];
    perforatedWall(builder, f.at(0, 0), [a, c], n, L, base, -0.50, H, [...wins, ...portalHole], alucobond);
    // Dark parapet coping
    f.box(0, L, H - 0.18, H, -0.02, 0.08, darkMetal);
    // Crisp Alucobond horizontal panel seams
    for (let y = 1.35; y < H - 0.35; y += 1.35) {
      f.face(0, L, y - 0.012, y + 0.012, 0.008, seam);
    }
    // 10 tall recessed dark-framed showroom windows
    for (const q of wins) {
      f.side(q.l, q.b, q.t, -0.24, 0, 1, darkMetal);
      f.side(q.r, q.b, q.t, -0.24, 0, -1, darkMetal);
      f.slab(q.l, q.r, q.t, -0.24, 0, down, darkMetal);
      f.slab(q.l, q.r, q.b, -0.24, 0, up, sillWhite);
      f.face(q.l, q.r, q.b, q.t, -0.24, undefined, 'shopGlass');
      // Perimeter frame + horizontal transom at y=2.90m + protruding white sill
      f.box(q.l, q.l + 0.055, q.b, q.t, -0.24, -0.16, darkMetal);
      f.box(q.r - 0.055, q.r, q.b, q.t, -0.24, -0.16, darkMetal);
      f.box(q.l, q.r, q.t - 0.055, q.t, -0.24, -0.16, darkMetal);
      f.box(q.l, q.r, 2.87, 2.93, -0.24, -0.16, darkMetal);
      f.box(q.l - 0.04, q.r + 0.04, q.b - 0.05, q.b + 0.01, -0.24, 0.09, sillWhite);
    }
    // Central projecting Škoda entrance portal tower (u = 22.13..26.95, +0.55m, rising to 7.20m per SRF1!)
    if (L > 27.5) {
      const pL = 22.13, pR = 26.95, pTop = Math.max(H + 1.75, 7.15), proj = 0.55;
      // Left/right piers + upper tower header above glazed opening
      f.box(pL, 22.65, -0.50, pTop, 0.0, proj, alucobond);
      f.box(26.45, pR, -0.50, pTop, 0.0, proj, alucobond);
      f.box(pL, pR, 3.55, pTop, 0.0, proj, alucobond);
      f.box(pL - 0.03, pR + 0.03, pTop - 0.16, pTop + 0.02, -0.02, proj + 0.04, darkMetal);
      // Deep dark inner reveal & 3-bay full-height showroom entrance glazing
      f.side(22.65, 0.04, 3.55, -0.35, proj, 1, darkMetal);
      f.side(26.45, 0.04, 3.55, -0.35, proj, -1, darkMetal);
      f.slab(22.65, 26.45, 3.55, -0.35, proj, down, darkMetal);
      f.face(22.65, 26.45, 0.04, 3.55, -0.35, undefined, 'shopGlass');
      for (const mx of [22.68, 23.65, 24.55, 25.45, 26.42]) {
        f.box(mx - 0.03, mx + 0.03, 0.04, 3.55, -0.35, -0.24, darkMetal);
      }
      f.box(22.65, 26.45, 2.42, 2.49, -0.35, -0.24, darkMetal);
      // Škoda-green accent fascia band + AUTORIS signboard
      f.box(pL, pR, 3.62, 3.90, proj - 0.02, proj + 0.04, skodaGreen);
      const sL = 22.45, sR = 26.65, sY0 = 4.40, sY1 = 5.32;
      f.box(sL, sR, sY0, sY1, proj - 0.02, proj + 0.10, darkMetal);
      const signMat = ensureAutorisSignMat(mats);
      if (signMat) {
        builder.addQuad(
          signMat,
          p(sL + 0.04, sY0 + 0.04, proj + 0.106), p(sR - 0.04, sY0 + 0.04, proj + 0.106),
          p(sR - 0.04, sY1 - 0.04, proj + 0.106), p(sL + 0.04, sY1 - 0.04, proj + 0.106),
          [0, 0], [1, 0], [1, 1], [0, 1], n
        );
      }
    }
    return true;
  }

  // Side return walls 12 & 14 (11.17m): 4 recessed showroom glazing bays
  const sideCenters = [1.55, 4.15, 6.75, 9.35];
  const wins = sideCenters
    .map(u => ({l: u - 0.925, r: u + 0.925, b: 0.85, t: 3.45}))
    .filter(q => q.l > 0.25 && q.r < L - 0.25);
  perforatedWall(builder, f.at(0, 0), [a, c], n, L, base, -0.50, H, wins, alucobond);
  f.box(0, L, H - 0.18, H, -0.02, 0.08, darkMetal);
  for (let y = 1.35; y < H - 0.35; y += 1.35) {
    f.face(0, L, y - 0.012, y + 0.012, 0.008, seam);
  }
  for (const q of wins) {
    f.side(q.l, q.b, q.t, -0.24, 0, 1, darkMetal);
    f.side(q.r, q.b, q.t, -0.24, 0, -1, darkMetal);
    f.slab(q.l, q.r, q.t, -0.24, 0, down, darkMetal);
    f.slab(q.l, q.r, q.b, -0.24, 0, up, sillWhite);
    f.face(q.l, q.r, q.b, q.t, -0.24, undefined, 'shopGlass');
    f.box(q.l, q.l + 0.055, q.b, q.t, -0.24, -0.16, darkMetal);
    f.box(q.r - 0.055, q.r, q.b, q.t, -0.24, -0.16, darkMetal);
    f.box(q.l, q.r, 2.82, 2.88, -0.24, -0.16, darkMetal);
    f.box(q.l - 0.04, q.r + 0.04, q.b - 0.05, q.b + 0.01, -0.24, 0.09, sillWhite);
  }
  return true;
}

function renderBuilding3140(b, i, builder, base) {
  if (![7, 8, 10, 12, 13, 14].includes(i)) return false;
  const f = localFacade47(b, i, builder, base);
  const {L, a, c, n} = f;
  const H = Math.max(5.2, b.h || 5.60);
  // Neutral warm stone plaster #dcd6c8 matching adjoining twin #2308 (cures shadow-baked purple #979ed1/#5d6c9e)
  const frontStone = paint('dcd6c8');
  const sideStone = paint('d4cec0');
  const darkMetal = paint('262a32');
  const plinthDark = paint('4a4f57');
  const handleSteel = paint('c4cbd4');

  if (i === 13 && L > 19) {
    // SRF1-proven: ZERO 2nd-floor windows, ZERO historic oak door!
    // Only 2 ground-floor openings: central recessed shopfront (u=9.90..13.70) & secondary service door (u=17.0..18.0)
    const holes = [
      {l: 9.90, r: 13.70, b: 0.04, t: 3.20},
      {l: 17.00, r: 18.00, b: 0.04, t: 2.25},
    ];
    perforatedWall(builder, f.at(0, 0), [a, c], n, L, base, -0.50, H, holes, frontStone);
    // Dark plinth left/middle/right of openings
    f.face(0, 9.88, -0.50, 0.42, 0.015, plinthDark);
    f.face(13.72, 16.98, -0.50, 0.42, 0.015, plinthDark);
    f.face(18.02, L, -0.50, 0.42, 0.015, plinthDark);
    // Projecting dark roof eave fascia (matching SRF1 top overhang)
    f.box(0, L, H - 0.32, H, 0, 0.25, darkMetal);

    // 1. Central 3.80 x 3.20 m recessed glazed shopfront portal (depth 0.55 m)
    const sL = 9.90, sR = 13.70, sT = 3.20, d = -0.55;
    f.side(sL, 0.04, sT, d, 0, 1, darkMetal);
    f.side(sR, 0.04, sT, d, 0, -1, darkMetal);
    f.slab(sL, sR, sT, d, 0, down, darkMetal);
    f.face(sL, sR, 0.04, sT, d, undefined, 'shopGlass');
    // 3 vertical bays: 1.15m display + 1.50m double aluminum-glass doors + 1.15m display
    for (const mx of [sL + 0.03, sL + 1.15, (sL + sR) * 0.5, sR - 1.15, sR - 0.03]) {
      f.box(mx - 0.03, mx + 0.03, 0.04, sT, d, d + 0.09, darkMetal);
    }
    f.box(sL, sR, 2.42, 2.49, d, d + 0.09, darkMetal);
    f.box(sL + 1.15, sR - 1.15, 0.04, 0.26, d, d + 0.08, darkMetal);
    // Vertical silver door pull handles
    f.box((sL + sR) * 0.5 - 0.11, (sL + sR) * 0.5 - 0.075, 0.85, 1.45, d + 0.08, d + 0.14, handleSteel);
    f.box((sL + sR) * 0.5 + 0.075, (sL + sR) * 0.5 + 0.11, 0.85, 1.45, d + 0.08, d + 0.14, handleSteel);
    // Slim projecting dark drip hood above portal
    f.box(sL - 0.12, sR + 0.12, sT, sT + 0.12, 0, 0.35, darkMetal);

    // 2. Secondary recessed dark steel service door (u = 17.0..18.0)
    f.side(17.00, 0.04, 2.25, -0.18, 0, 1, darkMetal);
    f.side(18.00, 0.04, 2.25, -0.18, 0, -1, darkMetal);
    f.slab(17.00, 18.00, 2.25, -0.18, 0, down, darkMetal);
    f.face(17.00, 18.00, 0.04, 2.25, -0.18, darkMetal);
    f.box(17.82, 17.88, 0.96, 1.14, -0.17, -0.11, handleSteel);
    return true;
  }

  // Side walls 7, 8, 10, 12, 14: solid clean neutral stone plaster (zero fake generic office windows!)
  f.face(0, L, -0.50, 0.42, 0.015, plinthDark);
  f.face(0, L, 0.42, H - 0.32, 0, sideStone);
  f.box(0, L, H - 0.32, H, 0, 0.22, darkMetal);
  return true;
}

function renderVelox5313(b, i, builder, base) {
  // #5313 I. Hatvaniho 602/10 (VELOX, crop_5313_5.jpg & atlas_5313_0.jpg):
  // Vivid brick-red plaster #b84231, charcoal plinth, light-grey horizontal mid-belt #85898e,
  // 5 wide white-framed ground shop windows + right white entrance door under dark hood, NO balcony.
  const f = localFacade47(b, i, builder, base);
  const {L, a, c, n} = f;
  const H = Math.max(7.4, b.h || 7.90);
  const brickRed = paint('b84231');
  const greyBelt = paint('85898e');
  const charcoal = paint('2b2e33');
  const frameWhite = paint('f2f2ee');

  const drawWhiteWin = (q, mullions = 1) => {
    const d = -0.18;
    f.side(q.l, q.b, q.t, d, 0, 1, frameWhite);
    f.side(q.r, q.b, q.t, d, 0, -1, frameWhite);
    f.slab(q.l, q.r, q.t, d, 0, down, frameWhite);
    f.slab(q.l, q.r, q.b, d, 0, up, frameWhite);
    f.face(q.l, q.r, q.b, q.t, d, undefined, 'shopGlass');
    f.box(q.l, q.l + 0.06, q.b, q.t, d, d + 0.07, frameWhite);
    f.box(q.r - 0.06, q.r, q.b, q.t, d, d + 0.07, frameWhite);
    f.box(q.l, q.r, q.t - 0.06, q.t, d, d + 0.07, frameWhite);
    f.box(q.l - 0.04, q.r + 0.04, q.b - 0.05, q.b + 0.02, d, 0.08, frameWhite);
    for (let k = 1; k <= mullions; k++) {
      const mx = q.l + (q.r - q.l) * k / (mullions + 1);
      f.box(mx - 0.03, mx + 0.03, q.b, q.t, d, d + 0.07, frameWhite);
    }
  };

  if (i === 5 && L > 22) {
    // Main street elevation (24.40 m): 5 wide ground shop windows + right entry door + upper windows
    const groundWins = [4.6, 7.6, 10.6, 15.8, 18.8].map(u => ({l: u - 1.05, r: u + 1.05, b: 0.95, t: 3.10}));
    const upperWins = [
      {l: 3.55, r: 5.65, b: 4.85, t: 6.45},
      {l: 6.55, r: 8.65, b: 4.85, t: 6.45},
      {l: 10.55, r: 11.75, b: 4.85, t: 6.45},
      {l: 12.25, r: 13.45, b: 4.85, t: 6.45},
      {l: 14.75, r: 16.85, b: 4.85, t: 6.45},
      {l: 17.75, r: 19.85, b: 4.85, t: 6.45},
    ];
    const doorHole = {l: 21.70, r: 23.10, b: 0.04, t: 2.48};
    perforatedWall(builder, f.at(0, 0), [a, c], n, L, base, -0.45, H, [...groundWins, ...upperWins, doorHole], brickRed);
    // Charcoal plinth & light-grey horizontal mid-belt + vertical pilasters
    f.face(0, 21.68, -0.45, 0.42, 0.018, charcoal);
    f.face(23.12, L, -0.45, 0.42, 0.018, charcoal);
    f.box(0, L, 3.45, 4.10, 0, 0.06, greyBelt);
    for (const px of [0.22, 13.15, 20.85, L - 0.22]) {
      f.box(px - 0.18, px + 0.18, 0.42, H - 0.15, 0, 0.05, greyBelt);
    }
    f.box(0, L, H - 0.18, H, 0, 0.12, charcoal);
    for (const q of groundWins) drawWhiteWin(q, 2);
    for (const q of upperWins) drawWhiteWin(q, q.r - q.l > 1.6 ? 2 : 1);
    // Recessed white entrance door + dark entrance hood
    const d = -0.26;
    f.side(doorHole.l, 0.04, 2.48, d, 0, 1, frameWhite);
    f.side(doorHole.r, 0.04, 2.48, d, 0, -1, frameWhite);
    f.slab(doorHole.l, doorHole.r, 2.48, d, 0, down, charcoal);
    f.face(doorHole.l, doorHole.r, 0.04, 2.48, d, frameWhite);
    f.face(doorHole.l + 0.18, doorHole.r - 0.18, 0.85, 2.25, d + 0.02, undefined, 'shopGlass');
    f.box(doorHole.l - 0.25, doorHole.r + 0.25, 2.52, 2.74, 0, 0.85, charcoal);
    return true;
  }

  if (i === 0 && L > 10) {
    // Side street elevation (12.20 m): brick-red + grey belt + 2 pairs of white-framed windows
    const wins = [
      {l: 2.2, r: 4.3, b: 1.05, t: 3.00},
      {l: 7.4, r: 9.5, b: 1.05, t: 3.00},
      {l: 2.2, r: 4.3, b: 4.85, t: 6.45},
      {l: 7.4, r: 9.5, b: 4.85, t: 6.45},
    ];
    perforatedWall(builder, f.at(0, 0), [a, c], n, L, base, -0.45, H, wins, brickRed);
    f.face(0, L, -0.45, 0.42, 0.018, charcoal);
    f.box(0, L, 3.45, 4.10, 0, 0.06, greyBelt);
    f.box(0, L, H - 0.18, H, 0, 0.12, charcoal);
    for (const q of wins) drawWhiteWin(q, 2);
    return true;
  }

  // Remaining exterior faces (1, 2, 3, 4): clean brick-red + grey mid-belt + charcoal plinth
  f.face(0, L, -0.45, 0.42, 0.018, charcoal);
  f.face(0, L, 0.42, H, 0, brickRed);
  f.box(0, L, 3.45, 4.10, 0, 0.05, greyBelt);
  f.box(0, L, H - 0.18, H, 0, 0.10, charcoal);
  return true;
}

export function renderCommercialFront160(b, i, builder, base, dem, mats) {
  if (b.i === 2078) return renderBilla2078(b, i, builder, base, mats);
  if (b.i === 3837) return renderAutoris3837(b, i, builder, base, mats);
  if (b.i === 3140) return renderBuilding3140(b, i, builder, base);
  if (b.i === 5313) return renderVelox5313(b, i, builder, base);
  return false;
}
