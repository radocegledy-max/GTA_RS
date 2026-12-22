import { Color } from 'three';

// #4741 — Povstania 605/9 (Rimavská Sobota historic Art Nouveau / Secesná budova)
// Grounded 1:1 in 2026 SRF1 front elevation (e=5, L=21.80m) & cadastral footprint:
// - 2-storey warm cream-ivory plaster (#ede6dc) with crisp white Art Nouveau stucco
//   pilasters, horizontal belt & eave cornices, curved window lintels & sill panels
// - Iconic undulating curved Art Nouveau left gable (secesný štít, u=0..8.8m) rising
//   from 7.35m eave to a 13.25m curved crown with arched attic medallion window
// - Steep bright terracotta-red pitched roof (7.35m eave -> 12.15m ridge) over the
//   main wing & behind the curved front gable, matching SRF1 tile returns cleanly.

const col = hex => new Color(hex).toArray();

const IVORY = col('#e4dcd0');
const IVORY_RISALIT = col('#eae3d7');
const STUCCO = col('#fbf8f2');
const PLINTH = col('#746d63');
const SILL_SHADOW = col('#cfc5b6');
const WOOD_DARK = col('#3c2d23');
const GLASS_DARK = col('#1b2733');
const METAL_DARK = col('#3a3e44');

function addEdgeWall(builder, x0, z0, x1, z1, base, g0) {
  const dx = x1 - x0, dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  const tx = dx / len, tz = dz / len;
  const n = [-tz, 0, tx]; // outward normal for CW polygon in XZ
  const at = (u, y, d = 0) => [x0 + tx * u + n[0] * d, y, z0 + tz * u + n[2] * d];
  function quad(key, l, r, y0, y1, d = 0, tint = null) {
    if (r <= l || y1 <= y0) return;
    const w = (r - l) / 3, h = (y1 - y0) / 3;
    builder.addQuad(
      key, at(l, y0, d), at(r, y0, d), at(r, y1, d), at(l, y1, d),
      [0, 0], [w, 0], [w, h], [0, h], n, tint
    );
  }
  function box(key, l, r, y0, y1, d0, d1, tint = null) {
    if (r <= l || y1 <= y0 || d1 <= d0) return;
    // Front face (+n)
    quad(key, l, r, y0, y1, d1, tint);
    // Top face (+y)
    builder.addQuad(
      key, at(l, y1, d1), at(r, y1, d1), at(r, y1, d0), at(l, y1, d0),
      [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], tint
    );
    // Bottom face (-y)
    builder.addQuad(
      key, at(l, y0, d0), at(r, y0, d0), at(r, y0, d1), at(l, y0, d1),
      [0, 0], [1, 0], [1, 1], [0, 1], [0, -1, 0], tint
    );
    // Left face (-t)
    builder.addQuad(
      key, at(l, y0, d0), at(l, y0, d1), at(l, y1, d1), at(l, y1, d0),
      [0, 0], [1, 0], [1, 1], [0, 1], [-tx, 0, -tz], tint
    );
    // Right face (+t)
    builder.addQuad(
      key, at(r, y0, d1), at(r, y0, d0), at(r, y1, d0), at(r, y1, d1),
      [0, 0], [1, 0], [1, 1], [0, 1], [tx, 0, tz], tint
    );
  }
  return { len, tx, tz, n, at, quad, box, g0 };
}

function drawArtNouveauWindow(f, cx, y0, y1, w, baseD = 0, arched = false) {
  const hw = w * 0.5;
  const l = cx - hw, r = cx + hw;
  // Dark reflective glass pane using registered shopGlass material
  f.quad('shopGlass', l + 0.08, r - 0.08, y0 + 0.08, y1 - 0.08, baseD + 0.022);
  // Crisp white Art Nouveau frame & mullions (T-bar + upper transom)
  f.box('plasterClean', l, l + 0.09, y0, y1, baseD, baseD + 0.055, STUCCO);
  f.box('plasterClean', r - 0.09, r, y0, y1, baseD, baseD + 0.055, STUCCO);
  f.box('plasterClean', l, r, y0, y0 + 0.09, baseD, baseD + 0.055, STUCCO);
  f.box('plasterClean', l, r, y1 - 0.09, y1, baseD, baseD + 0.055, STUCCO);
  const yTransom = y0 + (y1 - y0) * 0.68;
  f.box('plasterClean', l + 0.06, r - 0.06, yTransom - 0.035, yTransom + 0.035, baseD, baseD + 0.045, STUCCO);
  f.box('plasterClean', cx - 0.03, cx + 0.03, y0 + 0.06, yTransom, baseD, baseD + 0.045, STUCCO);
  // Projecting sill + Art Nouveau apron relief panel beneath window
  f.box('plasterClean', l - 0.14, r + 0.14, y0 - 0.11, y0 + 0.02, baseD, baseD + 0.13, STUCCO);
  f.box('plasterClean', l - 0.06, r + 0.06, y0 - 0.42, y0 - 0.11, baseD, baseD + 0.05, SILL_SHADOW);
  // Curved / stepped Art Nouveau hood moulding & keystone above lintel
  f.box('plasterClean', l - 0.16, r + 0.16, y1, y1 + 0.16, baseD, baseD + 0.12, STUCCO);
  if (arched) {
    f.box('plasterClean', cx - hw * 0.72, cx + hw * 0.72, y1 + 0.16, y1 + 0.34, baseD, baseD + 0.11, STUCCO);
    f.box('plasterClean', cx - 0.14, cx + 0.14, y1 + 0.24, y1 + 0.48, baseD, baseD + 0.14, STUCCO);
  } else {
    f.box('plasterClean', cx - 0.12, cx + 0.12, y1 + 0.08, y1 + 0.30, baseD, baseD + 0.13, STUCCO);
  }
}

function drawArchedPortal(f, cx, base, w, h, baseD = 0) {
  const hw = w * 0.5;
  const l = cx - hw, r = cx + hw;
  const ySpring = base + h - hw * 0.52;
  // Dark wood panelled double carriage doors
  f.quad('plasterClean', l + 0.10, r - 0.10, base, ySpring + 0.15, baseD + 0.01, WOOD_DARK);
  // Transom fanlight glass
  f.quad('shopGlass', l + 0.16, r - 0.16, ySpring + 0.06, base + h - 0.10, baseD + 0.022);
  // Stone/stucco portal jambs & keystone surround
  f.box('plasterClean', l - 0.16, l + 0.10, base, base + h, baseD, baseD + 0.13, STUCCO);
  f.box('plasterClean', r - 0.10, r + 0.16, base, base + h, baseD, baseD + 0.13, STUCCO);
  f.box('plasterClean', l - 0.20, r + 0.20, ySpring - 0.05, ySpring + 0.08, baseD, baseD + 0.14, STUCCO);
  f.box('plasterClean', l - 0.20, r + 0.20, base + h - 0.10, base + h + 0.16, baseD, baseD + 0.14, STUCCO);
  f.box('plasterClean', cx - 0.18, cx + 0.18, base + h + 0.04, base + h + 0.34, baseD, baseD + 0.17, STUCCO);
  // Center vertical astragal between double doors
  f.box('plasterClean', cx - 0.04, cx + 0.04, base, ySpring, baseD, baseD + 0.05, METAL_DARK);
}

// Smooth undulating Art Nouveau gable height profile along u in [0..8.8]m
// Matches 2026 SRF1 elevation (/tmp/srf_4741_front.png):
// rises from 7.35m at edges -> curved shoulders ~10.5m -> central curved crown 13.25m
function gableProfile(u, w, yEave, yPeak) {
  const s = Math.max(-1, Math.min(1, (u / w) * 2 - 1)); // -1..1
  const a = Math.abs(s);
  // Smooth bell + baroque-secesia shoulder wave
  const bell = Math.pow(Math.cos(a * Math.PI * 0.5), 1.35);
  const shoulder = 0.14 * Math.sin(a * Math.PI) * (1 - a);
  return yEave + (yPeak - yEave) * Math.max(0, Math.min(1, bell + shoulder));
}

export function renderPovstania605(b, builder, base, dem, colliderGrid) {
  if (!b.povstania605 || !b.p?.length) return false;
  const pts = b.p;
  if (colliderGrid) colliderGrid.addPolygon(pts);

  const eaveH = 7.35;
  const ridgeH = 12.15;
  const gablePeakH = 13.25;
  const yEave = base + eaveH;
  const yRidge = base + ridgeH;
  const yPeak = base + gablePeakH;

  // Front street edge is e=5: (-96.70,-198.90) -> (-78.70,-211.20), L=21.80m
  const [fx0, fz0] = pts[5], [fx1, fz1] = pts[6];
  const fLen = Math.hypot(fx1 - fx0, fz1 - fz0);
  const ftx = (fx1 - fx0) / fLen, ftz = (fz1 - fz0) / fLen;
  // Outward normal (+SE onto Povstania): (-ftz, ftx) = (+0.56, +0.83)
  const fnx = -ftz, fnz = ftx;
  // Inward depth vector (-NW into building): (-fnx, -fnz)
  const inx = -fnx, inz = -fnz;

  // 1. Render all perimeter walls up to eaveH (7.35m)
  for (let i = 0; i < pts.length; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % pts.length];
    const len = Math.hypot(x1 - x0, z1 - z0);
    if (len < 0.2) continue;
    const g0 = Math.min(dem.heightAt(x0, z0), dem.heightAt(x1, z1)) - 0.8;
    const f = addEdgeWall(builder, x0, z0, x1, z1, base, g0);

    // Rusticated plinth + main plaster + belt cornice + eave cornice on all exterior walls
    const isParty = Boolean(b.f?.[i] & 1);
    f.quad('plasterClean', 0, len, g0, base + 0.88, 0, PLINTH);
    f.quad('plasterClean', 0, len, base + 0.88, yEave, 0, IVORY);

    if (isParty) continue;

    // Horizontal Art Nouveau belt cornice & eave cornice
    f.box('plasterClean', 0, len, base + 0.84, base + 0.96, 0, 0.08, STUCCO);
    f.box('plasterClean', 0, len, base + 3.52, base + 3.82, 0, 0.14, STUCCO);
    f.box('plasterClean', 0, len, yEave - 0.24, yEave + 0.04, 0, 0.20, STUCCO);

    if (i === 5) {
      // === HERO FRONT ART NOUVEAU FACADE ON POVSTANIA (L = 21.80m) ===
      const risW = 8.85;
      // Slightly projecting left Art Nouveau risalit (u = 0..8.85m, +0.16m relief)
      f.box('plasterClean', 0, risW, base + 0.88, yEave, 0, 0.14, IVORY_RISALIT);
      f.box('plasterClean', 0, risW, base + 3.50, base + 3.86, 0.12, 0.26, STUCCO);
      f.box('plasterClean', 0, risW, yEave - 0.26, yEave + 0.06, 0.12, 0.30, STUCCO);

      // Fluted Art Nouveau vertical pilasters dividing the 3 risalit bays
      for (const pu of [0.18, 3.05, 5.80, risW - 0.22]) {
        f.box('plasterClean', pu - 0.16, pu + 0.16, base + 0.96, yEave - 0.24, 0.12, 0.24, STUCCO);
      }

      // Left risalit: 3 tall Art Nouveau windows on 1st floor & 3 ground-floor arched windows/shopfront
      for (const wu of [1.62, 4.42, 7.22]) {
        drawArtNouveauWindow(f, wu, base + 4.15, base + 6.45, 1.38, 0.14, true);
        drawArtNouveauWindow(f, wu, base + 1.25, base + 3.18, 1.38, 0.14, false);
      }

      // Right main wing (u = 8.85..21.80m): 5 rhythmic tall Art Nouveau upper windows
      const rightUpperUs = [10.45, 12.75, 15.05, 17.35, 19.85];
      for (const wu of rightUpperUs) {
        drawArtNouveauWindow(f, wu, base + 4.15, base + 6.42, 1.32, 0.0, true);
      }
      // Subtle vertical stucco pilasters flanking the right wing bays
      for (const pu of [11.60, 16.20, 21.55]) {
        f.box('plasterClean', pu - 0.13, pu + 0.13, base + 3.82, yEave - 0.24, 0, 0.09, STUCCO);
      }

      // Ground floor right wing: wide arched Art Nouveau carriage portal at u=12.75m + tall windows
      drawArchedPortal(f, 12.75, base, 2.45, 3.22, 0.0);
      for (const wu of [10.25, 15.35, 17.55, 19.85]) {
        drawArtNouveauWindow(f, wu, base + 1.22, base + 3.15, 1.28, 0.0, false);
      }

      // === ICONIC CURVED UNDULATING ART NOUVEAU GABLE (secesný štít, u = 0..8.85m) ===
      const segs = 20;
      const gDepth = 0.34;
      const gFront = 0.14;
      const gBack = gFront - gDepth;
      for (let s = 0; s < segs; s++) {
        const u0 = (risW * s) / segs;
        const u1 = (risW * (s + 1)) / segs;
        const h0 = gableProfile(u0, risW, yEave, yPeak);
        const h1 = gableProfile(u1, risW, yEave, yPeak);
        // Front face (+n)
        builder.addQuad(
          'plasterClean',
          f.at(u0, yEave, gFront), f.at(u1, yEave, gFront),
          f.at(u1, h1, gFront), f.at(u0, h0, gFront),
          [u0 / 3, 0], [u1 / 3, 0], [u1 / 3, (h1 - yEave) / 3], [u0 / 3, (h0 - yEave) / 3],
          f.n, IVORY_RISALIT
        );
        // Back face (-n)
        builder.addQuad(
          'plasterClean',
          f.at(u1, yEave, gBack), f.at(u0, yEave, gBack),
          f.at(u0, h0, gBack), f.at(u1, h1, gBack),
          [0, 0], [1, 0], [1, 1], [0, 1],
          [-f.n[0], 0, -f.n[2]], IVORY
        );
        // Sculpted white stucco coping rib along the undulating silhouette
        const cTop0 = h0 + 0.18, cTop1 = h1 + 0.18;
        builder.addQuad(
          'plasterClean',
          f.at(u0, h0 - 0.12, gFront + 0.11), f.at(u1, h1 - 0.12, gFront + 0.11),
          f.at(u1, cTop1, gFront + 0.11), f.at(u0, cTop0, gFront + 0.11),
          [0, 0], [1, 0], [1, 1], [0, 1], f.n, STUCCO
        );
        builder.addQuad(
          'plasterClean',
          f.at(u0, cTop0, gFront + 0.11), f.at(u1, cTop1, gFront + 0.11),
          f.at(u1, cTop1, gBack - 0.04), f.at(u0, cTop0, gBack - 0.04),
          [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], STUCCO
        );
      }
      // Central Art Nouveau arched attic medallion window inside the gable (u = 4.42m, y = 8.55..10.95m)
      drawArtNouveauWindow(f, risW * 0.5, base + 8.55, base + 10.85, 1.72, gFront, true);
      // Decorative stucco horizontal cartouche band & sunburst relief above attic window
      f.box('plasterClean', 2.0, risW - 2.0, base + 8.15, base + 8.38, gFront, gFront + 0.09, STUCCO);
      f.box('plasterClean', risW * 0.5 - 0.72, risW * 0.5 + 0.72, base + 11.42, base + 12.12, gFront, gFront + 0.10, STUCCO);
      f.box('plasterClean', risW * 0.5 - 0.34, risW * 0.5 + 0.34, base + 12.12, base + 12.68, gFront, gFront + 0.13, STUCCO);
    } else if (i === 3 && len > 6) {
      // SW courtyard-alley side gable facade (visible right behind green gate in Screenshot 1!)
      const bays = [2.6, 5.4, 8.0];
      for (const wu of bays) {
        drawArtNouveauWindow(f, wu, base + 4.15, base + 6.30, 1.25, 0.0, false);
        drawArtNouveauWindow(f, wu, base + 1.25, base + 3.05, 1.25, 0.0, false);
      }
    } else if (len >= 4.0) {
      // Rear courtyard windows (clean, restrained historic spacing)
      const count = Math.max(1, Math.floor(len / 3.1));
      for (let k = 0; k < count; k++) {
        const wu = ((k + 0.5) * len) / count;
        drawArtNouveauWindow(f, wu, base + 4.20, base + 6.20, 1.15, 0.0, false);
        drawArtNouveauWindow(f, wu, base + 1.35, base + 3.00, 1.15, 0.0, false);
      }
    }
  }

  // 2. Steep bright terracotta-red pitched gable roof spanning the footprint cleanly
  // Main building box spans u in [0..fLen] along e=5 and v in [0..depth] inward (-NW).
  // Ridge runs parallel to Povstania (e=5) at v = 5.35m, height yRidge = base + 12.15m.
  const depth = 10.65;
  const vRidge = 5.35;
  const ov = 0.24; // eave overhang
  const ptUV = (u, v, y) => [
    fx0 + ftx * u + inx * v,
    y,
    fz0 + ftz * u + inz * v,
  ];
  const slopeLen = Math.hypot(vRidge + ov, ridgeH - eaveH);
  const frontN = [
    fnx * (ridgeH - eaveH) / slopeLen,
    (vRidge + ov) / slopeLen,
    fnz * (ridgeH - eaveH) / slopeLen,
  ];
  const backLen = Math.hypot(depth - vRidge + ov, ridgeH - eaveH);
  const backN = [
    inx * (ridgeH - eaveH) / backLen,
    (depth - vRidge + ov) / backLen,
    inz * (ridgeH - eaveH) / backLen,
  ];

  // Front pitched terracotta roof slope (facing SE onto Povstania)
  builder.addQuad(
    'roofTerra',
    ptUV(-0.15, -ov, yEave - 0.08),
    ptUV(fLen + 0.05, -ov, yEave - 0.08),
    ptUV(fLen + 0.05, vRidge, yRidge),
    ptUV(-0.15, vRidge, yRidge),
    [0, 0], [fLen / 4, 0], [fLen / 4, slopeLen / 4], [0, slopeLen / 4],
    frontN
  );
  // Rear pitched terracotta roof slope (facing NW courtyard)
  builder.addQuad(
    'roofTerra',
    ptUV(fLen + 0.05, depth + ov, yEave - 0.08),
    ptUV(-0.15, depth + ov, yEave - 0.08),
    ptUV(-0.15, vRidge, yRidge),
    ptUV(fLen + 0.05, vRidge, yRidge),
    [0, 0], [fLen / 4, 0], [fLen / 4, backLen / 4], [0, backLen / 4],
    backN
  );

  // SW and NE end gable triangles closing the main terracotta pitched roof cleanly
  // SW end (u = -0.15, facing -ft = SW alley)
  builder.addTri(
    'plasterClean',
    ptUV(-0.10, depth, yEave),
    ptUV(-0.10, 0, yEave),
    ptUV(-0.10, vRidge, yRidge),
    [0, 0], [3, 0], [1.5, 1.6],
    [-ftx, 0, -ftz], IVORY
  );
  // NE party end (u = fLen, abutting #4743)
  builder.addTri(
    'plasterClean',
    ptUV(fLen, 0, yEave),
    ptUV(fLen, depth, yEave),
    ptUV(fLen, vRidge, yRidge),
    [0, 0], [3, 0], [1.5, 1.6],
    [ftx, 0, ftz], IVORY
  );

  // Cross-gable terracotta roof hood behind the left Art Nouveau gable (u = 0.2..8.65m)
  // Ties the curved front secesný štít seamlessly into the main ridge with ZERO hollow gap!
  const guL = 0.15, guR = 8.70, guC = 4.42;
  const gRoofPeak = yRidge + 0.35;
  builder.addQuad(
    'roofTerra',
    ptUV(guL, 0.0, yEave),
    ptUV(guL, vRidge, yEave),
    ptUV(guC, vRidge, gRoofPeak),
    ptUV(guC, 0.0, gRoofPeak),
    [0, 0], [1.5, 0], [1.5, 1.5], [0, 1.5],
    [-ftx * 0.72, 0.69, -ftz * 0.72]
  );
  builder.addQuad(
    'roofTerra',
    ptUV(guC, 0.0, gRoofPeak),
    ptUV(guC, vRidge, gRoofPeak),
    ptUV(guR, vRidge, yEave),
    ptUV(guR, 0.0, yEave),
    [0, 0], [1.5, 0], [1.5, 1.5], [0, 1.5],
    [ftx * 0.72, 0.69, ftz * 0.72]
  );

  // Clean ridge cap along main terracotta roof
  builder.addQuad(
    'roofTerra',
    ptUV(-0.15, vRidge - 0.14, yRidge + 0.04),
    ptUV(fLen + 0.05, vRidge - 0.14, yRidge + 0.04),
    ptUV(fLen + 0.05, vRidge + 0.14, yRidge + 0.04),
    ptUV(-0.15, vRidge + 0.14, yRidge + 0.04),
    [0, 0], [fLen / 3, 0], [fLen / 3, 0.2], [0, 0.2],
    [0, 1, 0]
  );

  return true;
}

// #4573 — K. Mikszátha 253/30 SE L-wing (attached to #4470 Reštaurácia Európa)
// Concave 8-vertex L-footprint: render with watertight intersecting 2-wing pitched
// reddish-brown tiled roof (roofBrownTile, verified on RS_Orthophoto_2048.jpg & ZBGIS 9.52m).
export function renderMikszatha4573(b, builder, base, dem, colliderGrid) {
  if (!b.mikszatha4573 || !b.p?.length) return false;
  const pts = b.p;
  if (colliderGrid) colliderGrid.addPolygon(pts);

  const eaveH = 6.15;
  const ridgeMainH = 9.30;
  const ridgeWingH = 9.52;
  const yEave = base + eaveH;
  const yRidgeM = base + ridgeMainH;
  const yRidgeW = base + ridgeWingH;
  const WALL = col('#e4dccd');
  const TRIM = col('#f6f2ea');
  const PLINTH_M = col('#6c665c');

  // 1. Perimeter walls with clean 2-storey historic windows & ground-floor street portal
  for (let i = 0; i < pts.length; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % pts.length];
    const len = Math.hypot(x1 - x0, z1 - z0);
    if (len < 0.25) continue;
    const g0 = Math.min(dem.heightAt(x0, z0), dem.heightAt(x1, z1)) - 0.7;
    const f = addEdgeWall(builder, x0, z0, x1, z1, base, g0);
    const isParty = i === 7; // abuts #4470
    f.quad('plasterClean', 0, len, g0, base + 0.65, 0, PLINTH_M);
    f.quad('plasterClean', 0, len, base + 0.65, yEave, 0, WALL);
    if (isParty) continue;
    f.box('plasterClean', 0, len, base + 3.12, base + 3.34, 0, 0.10, TRIM);
    f.box('plasterClean', 0, len, yEave - 0.20, yEave + 0.04, 0, 0.16, TRIM);
    if (len >= 3.2) {
      const bays = Math.max(1, Math.round(len / 3.2));
      for (let k = 0; k < bays; k++) {
        const wu = ((k + 0.5) * len) / bays;
        drawArtNouveauWindow(f, wu, base + 3.65, base + 5.35, 1.18, 0, false);
        if (i === 0 && k === 0) {
          drawArchedPortal(f, wu, base, 1.85, 2.75, 0);
        } else {
          drawArtNouveauWindow(f, wu, base + 1.05, base + 2.75, 1.18, 0, false);
        }
      }
    }
  }

  // 2. Watertight two-wing intersecting L-shaped pitched roof (roofBrownTile)
  // Frame anchored at pts[0] = (-398.3, -332.8), +u along NW->SE (0.652, 0.758), +v SW->NE (0.758, -0.652)
  const ox = -398.3, oz = -332.8;
  const ux = 0.652, uz = 0.758;
  const vx = 0.758, vz = -0.652;
  const ptUV = (u, v, y) => [ox + ux * u + vx * v, y, oz + uz * u + vz * v];
  const ov = 0.24;

  // Wing A (main NW->SE body): u in [0..41.2], v in [0..7.3], ridge along v = 3.65
  const uA0 = -0.05, uA1 = 41.35, vA0 = -ov, vA1 = 7.35 + ov, vMid = 3.65;
  const addSlope = (p0, p1, p2, p3, mat = 'roofBrownTile') => {
    const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
    const bx = p3[0] - p0[0], by = p3[1] - p0[1], bz = p3[2] - p0[2];
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    const nl = Math.hypot(nx, ny, nz) || 1;
    if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
    const w = Math.hypot(ax, az) / 3.5, h = Math.hypot(bx, by, bz) / 3.5;
    builder.addQuad(mat, p0, p1, p2, p3, [0, 0], [w, 0], [w, h], [0, h], [nx / nl, ny / nl, nz / nl]);
  };
  // Wing A SW & NE slopes
  addSlope(ptUV(uA0, vA0, yEave - 0.06), ptUV(uA1, vA0, yEave - 0.06), ptUV(uA1, vMid, yRidgeM), ptUV(uA0, vMid, yRidgeM));
  addSlope(ptUV(uA1, vA1, yEave - 0.06), ptUV(uA0, vA1, yEave - 0.06), ptUV(uA0, vMid, yRidgeM), ptUV(uA1, vMid, yRidgeM));
  // Wing A NW & SE gable end caps
  builder.addTri('plasterClean', ptUV(uA0 + 0.05, vA1 - ov, yEave), ptUV(uA0 + 0.05, vA0 + ov, yEave), ptUV(uA0 + 0.05, vMid, yRidgeM), [0,0],[2,0],[1,1], [-ux,0,-uz], WALL);
  builder.addTri('plasterClean', ptUV(uA1 - 0.05, vA0 + ov, yEave), ptUV(uA1 - 0.05, vA1 - ov, yEave), ptUV(uA1 - 0.05, vMid, yRidgeM), [0,0],[2,0],[1,1], [ux,0,uz], WALL);

  // Wing B (projecting SE cross-wing): u in [25.0..41.35], v in [-6.95..7.35], ridge along u = 33.2
  const uB0 = 25.0 - ov, uB1 = 41.35 + ov, uMid = 33.2;
  const vB0 = -6.95 - ov, vB1 = 7.35 + ov;
  // Wing B NW & SE roof slopes
  addSlope(ptUV(uB0, vB1, yEave - 0.06), ptUV(uB0, vB0, yEave - 0.06), ptUV(uMid, vB0 + 1.8, yRidgeW), ptUV(uMid, vB1 - 1.8, yRidgeW));
  addSlope(ptUV(uB1, vB0, yEave - 0.06), ptUV(uB1, vB1, yEave - 0.06), ptUV(uMid, vB1 - 1.8, yRidgeW), ptUV(uMid, vB0 + 1.8, yRidgeW));
  // Wing B SW & NE hipped end slopes (watertight hip roof matching orthophoto!)
  builder.addTri('roofBrownTile', ptUV(uB0, vB0, yEave - 0.06), ptUV(uB1, vB0, yEave - 0.06), ptUV(uMid, vB0 + 1.8, yRidgeW), [0,0],[4,0],[2,2], [-vx*0.6, 0.8, -vz*0.6]);
  builder.addTri('roofBrownTile', ptUV(uB1, vB1, yEave - 0.06), ptUV(uB0, vB1, yEave - 0.06), ptUV(uMid, vB1 - 1.8, yRidgeW), [0,0],[4,0],[2,2], [vx*0.6, 0.8, vz*0.6]);

  return true;
}

// #5272 — Hviezdoslavova 5071/1A (Prima banka Slovensko + Inexa / Decodom)
// Grounded 1:1 in real street photograph (Rimavska-Sobota-540.JPG) & 15-vertex cadastral plan:
// - Signature crimson-red structural columns & corner piers (#bd3631) + taller SE corner tower (7.75m)
// - Warm cream-beige plinth & upper soffit fascia (#d8cfc0)
// - Full-height dark-framed corner glass storefront wrapping e6 (NE Hviezdoslavova) & e5 (SE corner)
//   with neon lime-green Prima banka fascia bands (#62d61e), grey end-caps, bottom green strips & ATM
// - Continuous dark-framed upper clerestory ribbon windows right beneath the dark overhanging eaves
// - Dark charcoal-slate low-pitched hip roof (eave 6.15m -> ridge 8.15m) with dark gutters & downspouts.
export function renderHviezdoslavova1A(b, builder, base, dem, colliderGrid, triangulateEarcut) {
  if (!b.hviezdoslavova1A || !b.p?.length) return false;
  const pts = b.p;
  if (colliderGrid) colliderGrid.addPolygon(pts);

  const RED_PIER = col('#bd3631');
  const RED_DARK = col('#992925');
  const CREAM = col('#d9d0c1');
  const CREAM_WALL = col('#e4ddd0');
  const PRIMA_GREEN = col('#62d61e');
  const PRIMA_GREY = col('#585e64');
  const DARK_FRAME = col('#2a3036');
  const SIGN_DARK = col('#1e2226');
  const ATM_SILVER = col('#b8bec4');

  const eaveH = 6.15;
  const ridgeH = 8.15;
  const yEave = base + eaveH;
  const yRidge = base + ridgeH;

  function drawRibbonStrip(f, l, r, y0, y1, panes, d = 0.01) {
    if (r - l < 0.5) return;
    f.box('plasterClean', l, r, y0, y1, d - 0.04, d + 0.03, DARK_FRAME);
    f.quad('shopGlass', l + 0.06, r - 0.06, y0 + 0.06, y1 - 0.06, d + 0.038);
    for (let k = 1; k < panes; k++) {
      const mx = l + ((r - l) * k) / panes;
      f.box('plasterClean', mx - 0.035, mx + 0.035, y0, y1, d, d + 0.05, DARK_FRAME);
    }
  }

  function drawStorefront(f, l, r, y0, y1, panes, withGreenKick = true, doorPane = -1) {
    if (r - l < 0.8) return;
    // Recessed dark glass wall + outer dark aluminum frame
    f.box('plasterClean', l, r, y0, y1, -0.02, 0.04, DARK_FRAME);
    f.quad('shopGlass', l + 0.07, r - 0.07, y0 + 0.07, y1 - 0.07, 0.048);
    for (let k = 1; k < panes; k++) {
      const mx = l + ((r - l) * k) / panes;
      f.box('plasterClean', mx - 0.045, mx + 0.045, y0, y1, 0, 0.07, DARK_FRAME);
    }
    const pw = (r - l) / panes;
    if (withGreenKick) {
      for (let k = 0; k < panes; k++) {
        if (k === doorPane) continue;
        const pl = l + k * pw + 0.07;
        const pr = l + (k + 1) * pw - 0.07;
        f.quad('plasterClean', pl, pr, y0 + 0.07, y0 + 0.44, 0.056, PRIMA_GREEN);
      }
    }
    if (doorPane >= 0 && doorPane < panes) {
      const dl = l + doorPane * pw + 0.04;
      const dr = l + (doorPane + 1) * pw - 0.04;
      f.box('plasterClean', dl, dr, base, y0 + 2.30, 0, 0.09, DARK_FRAME);
      f.quad('shopGlass', dl + 0.08, dr - 0.08, base + 0.25, y0 + 2.22, 0.096);
      f.box('plasterClean', dr - 0.22, dr - 0.17, base + 0.92, base + 1.48, 0.08, 0.14, ATM_SILVER);
    }
  }

  function drawPrimaFascia(f, l, r, y0, y1) {
    const cap = Math.min(0.68, (r - l) * 0.14);
    // Projecting bright lime-green illuminated Prima banka sign fascia with dark grey logo caps
    f.box('plasterClean', l, r, y0, y1, 0, 0.22, PRIMA_GREEN);
    f.box('plasterClean', l, l + cap, y0 + 0.03, y1 - 0.03, 0.20, 0.24, PRIMA_GREY);
    f.box('plasterClean', r - cap, r, y0 + 0.03, y1 - 0.03, 0.20, 0.24, PRIMA_GREY);
  }

  // 1. Render all 15 perimeter walls matching exact photo bays
  for (let i = 0; i < pts.length; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % pts.length];
    const len = Math.hypot(x1 - x0, z1 - z0);
    if (len < 0.08) continue;
    const g0 = Math.min(dem.heightAt(x0, z0), dem.heightAt(x1, z1)) - 0.8;
    const f = addEdgeWall(builder, x0, z0, x1, z1, base, g0);

    // Base cream-plaster infill wall behind glazing/piers + dark eave fascia on all edges
    f.quad('plasterClean', 0, len, g0, base + 0.52, 0, CREAM);
    f.quad('plasterClean', 0, len, base + 0.52, yEave, 0, CREAM_WALL);
    f.box('plasterClean', 0, len, yEave - 0.22, yEave + 0.06, 0, 0.30, DARK_FRAME);

    if (i === 6) {
      // NE main Prima banka corner bay along Hviezdoslavova (L = 7.29m, p[6] is crosswalk corner)
      drawStorefront(f, 0.05, 6.08, base + 0.52, base + 3.48, 5, true, -1);
      drawPrimaFascia(f, -0.10, 6.12, base + 3.48, base + 4.28);
      drawRibbonStrip(f, 0.05, 6.08, base + 4.52, base + 5.62, 5, 0.01);
      // Wide crimson-red structural column + downspout on right end of e6
      f.box('plasterClean', 6.08, len + 0.05, g0, yEave - 0.16, 0, 0.22, RED_PIER);
      f.box('plasterClean', 6.22, 6.32, base, yEave - 0.18, 0.20, 0.30, DARK_FRAME);
    } else if (i === 7 || i === 9) {
      // 1.35m recess return walls: solid crimson-red piers
      f.box('plasterClean', 0, len, g0, yEave - 0.16, 0, 0.10, RED_PIER);
    } else if (i === 8) {
      // NE recessed 2nd Prima banka bay (L = 4.60m)
      drawStorefront(f, 0.06, 3.60, base + 0.42, base + 3.48, 3, true, 1);
      drawPrimaFascia(f, 0.02, 3.62, base + 3.48, base + 4.20);
      drawRibbonStrip(f, 0.06, 3.60, base + 4.52, base + 5.60, 3, 0.01);
      f.box('plasterClean', 3.60, len + 0.05, g0, yEave - 0.16, 0, 0.22, RED_PIER);
    } else if (i === 10) {
      // NE right-hand Inexa / Decodom bay (L = 6.15m)
      f.quad('plasterClean', 0.06, 4.90, base + 0.42, base + 3.48, 0.01, CREAM);
      // Recessed dark shop entrance + black Decodom/Inexa fascia
      f.box('plasterClean', 1.25, 4.35, base, base + 2.60, 0, 0.05, DARK_FRAME);
      f.quad('shopGlass', 1.35, 4.25, base + 0.15, base + 2.50, 0.058);
      f.box('plasterClean', 0.06, 4.90, base + 3.48, base + 4.20, 0, 0.16, SIGN_DARK);
      f.box('plasterClean', 0.12, 4.84, base + 3.55, base + 3.64, 0.15, 0.18, CREAM);
      drawRibbonStrip(f, 0.06, 4.90, base + 4.52, base + 5.60, 3, 0.01);
      // Crimson-red NW corner pier
      f.box('plasterClean', 4.90, len + 0.06, g0, yEave - 0.16, 0, 0.24, RED_PIER);
      // Small projecting green Prima banka blade sign on left pier
      f.box('plasterClean', -0.05, 0.12, base + 3.45, base + 4.22, 0.10, 0.82, PRIMA_GREEN);
    } else if (i === 5) {
      // SE street-side facade (L = 16.98m; p[6] at u = 16.98 is crosswalk corner on right!)
      // Corner Prima banka bay (u = 12.60..16.98m): ATM + corner bank entrance + wrap-around green fascia
      drawStorefront(f, 12.68, len - 0.05, base + 0.42, base + 3.48, 3, true, 1);
      // ATM inset on left side of corner bay
      f.box('plasterClean', 12.82, 13.48, base + 0.90, base + 2.18, 0.05, 0.12, PRIMA_GREEN);
      f.box('plasterClean', 12.92, 13.38, base + 1.15, base + 1.92, 0.11, 0.16, ATM_SILVER);
      drawPrimaFascia(f, 12.62, len + 0.12, base + 3.48, base + 4.28);
      drawRibbonStrip(f, 12.68, len - 0.05, base + 4.52, base + 5.62, 3, 0.01);
      // Crimson-red corner pier + downspout at u = 11.70..12.68
      f.box('plasterClean', 11.70, 12.68, g0, yEave - 0.16, 0, 0.24, RED_PIER);
      f.box('plasterClean', 12.46, 12.56, base, yEave - 0.18, 0.22, 0.31, DARK_FRAME);
      // Tall crimson-red INEXA stairwell tower (u = 7.35..11.70m, rising to base + 7.75m!)
      f.box('plasterClean', 7.35, 11.70, g0, base + 7.75, 0, 0.26, RED_PIER);
      f.box('plasterClean', 7.30, 11.75, base + 7.62, base + 7.82, 0, 0.34, DARK_FRAME);
      // Tall recessed glazed staircase window inside the red tower
      f.box('plasterClean', 8.15, 10.90, base + 0.25, base + 6.45, 0.22, 0.29, DARK_FRAME);
      f.quad('shopGlass', 8.26, 10.79, base + 0.35, base + 6.35, 0.298);
      f.box('plasterClean', 8.20, 10.85, base + 3.25, base + 3.42, 0.25, 0.32, DARK_FRAME);
      // Rear section of SE wall (u = 0..7.35m): red corner piers + cream infill + modern horizontal windows
      f.box('plasterClean', 0, 0.95, g0, yEave - 0.16, 0, 0.22, RED_PIER);
      drawRibbonStrip(f, 1.30, 6.80, base + 1.15, base + 2.85, 3, 0.01);
      drawRibbonStrip(f, 1.30, 6.80, base + 4.30, base + 5.55, 3, 0.01);
    } else {
      // SW & NW sides: red structural piers at corners + cream infill + clean modern windows
      if (len >= 2.5) {
        f.box('plasterClean', 0, 0.72, g0, yEave - 0.16, 0, 0.16, RED_PIER);
        f.box('plasterClean', len - 0.72, len, g0, yEave - 0.16, 0, 0.16, RED_PIER);
        if (len >= 4.2) {
          const panes = Math.max(2, Math.round((len - 2.0) / 2.2));
          drawRibbonStrip(f, 1.0, len - 1.0, base + 4.42, base + 5.58, panes, 0.01);
          drawRibbonStrip(f, 1.0, len - 1.0, base + 1.15, base + 2.95, panes, 0.01);
        }
      } else {
        f.box('plasterClean', 0, len, g0, yEave - 0.16, 0, 0.10, RED_DARK);
      }
    }
  }

  // 2. Dark charcoal-slate low-pitched hip roof (eave 6.10m -> ridge 8.55m) over #5272 footprint
  // Local frame aligned with main SW-NE axis (p[4] -> p[5] along SE, p[5] -> p[6] along NE)
  const [ox, oz] = pts[4]; // (-192.8, -196.3)
  const [p5x, p5z] = pts[5]; // (-180.3, -183.1)
  const [p6x, p6z] = pts[6]; // (-168.0, -194.8)
  const lU = Math.hypot(p5x - ox, p5z - oz);
  const ux = (p5x - ox) / lU, uz = (p5z - oz) / lU; // NW->SE (+0.688, +0.726)
  const lV = Math.hypot(p6x - p5x, p6z - p5z);
  const vx = (p6x - p5x) / lV, vz = (p6z - p5z) / lV; // SW->NE (+0.724, -0.689)
  const ptUV = (u, v, y) => [ox + ux * u + vx * v, y, oz + uz * u + vz * v];

  const ov = 0.42;
  const u0 = -ov, u1 = lU + ov;
  const v0 = -ov, v1 = lV + ov;
  const uR0 = lU * 0.30, uR1 = lU * 0.70, vMid = lV * 0.50;
  const yRidgeVis = base + 8.55;

  const addRoofQuad = (q0, q1, q2, q3) => {
    const ax = q1[0] - q0[0], ay = q1[1] - q0[1], az = q1[2] - q0[2];
    const bx = q3[0] - q0[0], by = q3[1] - q0[1], bz = q3[2] - q0[2];
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    const nl = Math.hypot(nx, ny, nz) || 1;
    if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
    const w = Math.hypot(ax, az) / 3.2, h = Math.hypot(bx, by, bz) / 3.2;
    builder.addQuad('roofSlate', q0, q1, q2, q3, [0, 0], [w, 0], [w, h], [0, h], [nx / nl, ny / nl, nz / nl]);
  };
  const addRoofTri = (q0, q1, q2) => {
    const ax = q1[0] - q0[0], ay = q1[1] - q0[1], az = q1[2] - q0[2];
    const bx = q2[0] - q0[0], by = q2[1] - q0[1], bz = q2[2] - q0[2];
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    const nl = Math.hypot(nx, ny, nz) || 1;
    if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
    builder.addTri('roofSlate', q0, q1, q2, [0, 0], [4, 0], [2, 2], [nx / nl, ny / nl, nz / nl]);
  };
  // Four clean hip slopes meeting at ridge (uR0..uR1, vMid, yRidgeVis)
  addRoofQuad(ptUV(u0, v0, yEave), ptUV(u1, v0, yEave), ptUV(uR1, vMid, yRidgeVis), ptUV(uR0, vMid, yRidgeVis));
  addRoofQuad(ptUV(u1, v1, yEave), ptUV(u0, v1, yEave), ptUV(uR0, vMid, yRidgeVis), ptUV(uR1, vMid, yRidgeVis));
  addRoofTri(ptUV(u0, v1, yEave), ptUV(u0, v0, yEave), ptUV(uR0, vMid, yRidgeVis));
  addRoofTri(ptUV(u1, v0, yEave), ptUV(u1, v1, yEave), ptUV(uR1, vMid, yRidgeVis));

  // Watertight flat dark roof soffit closing underside of eaves
  if (triangulateEarcut) {
    const { indices, allPts } = triangulateEarcut(pts);
    for (let k = 0; k < indices.length; k += 3) {
      const a = allPts[indices[k]], c = allPts[indices[k + 1]], d = allPts[indices[k + 2]];
      builder.addTri('plasterClean', [a[0], yEave - 0.02, a[1]], [c[0], yEave - 0.02, c[1]], [d[0], yEave - 0.02, d[1]], [0,0],[1,0],[0,1], [0,1,0], DARK_FRAME);
    }
  }

  // 3. Cap the taller crimson-red INEXA stairwell tower above the SE eave (u in [lU-4.3..lU+0.26], v in [7.35..11.70])
  const tU0 = lU - 4.1, tU1 = lU + 0.24;
  const tV0 = 7.35, tV1 = 11.70;
  const tTop = base + 7.75;
  const addBoxFace = (a, c, d, e, n, tint) =>
    builder.addQuad('plasterClean', a, c, d, e, [0,0],[1,0],[1,1],[0,1], n, tint);
  addBoxFace(ptUV(tU0, tV0, yEave), ptUV(tU1, tV0, yEave), ptUV(tU1, tV0, tTop), ptUV(tU0, tV0, tTop), [-vx, 0, -vz], RED_PIER);
  addBoxFace(ptUV(tU1, tV1, yEave), ptUV(tU0, tV1, yEave), ptUV(tU0, tV1, tTop), ptUV(tU1, tV1, tTop), [vx, 0, vz], RED_PIER);
  addBoxFace(ptUV(tU0, tV1, yEave), ptUV(tU0, tV0, yEave), ptUV(tU0, tV0, tTop), ptUV(tU0, tV1, tTop), [-ux, 0, -uz], RED_PIER);
  addBoxFace(ptUV(tU0, tV0, tTop), ptUV(tU1, tV0, tTop), ptUV(tU1, tV1, tTop), ptUV(tU0, tV1, tTop), [0, 1, 0], DARK_FRAME);

  return true;
}

// #2400 (Svätoplukova 430/5 — Mestský úrad / Odbor rozvoja mesta + SZPB, 8.84m airborne LiDAR)
// #4515 (Svätoplukova 431/7 — publicServices annex next to #4516 Mestský úrad, 9.41m airborne LiDAR)
// Replaces misclassified mint-green 18th-century historic plaster with clean 3-storey
// modernist municipal office facades matching #4516 (Mestský úrad, Svätoplukova 389/9).
export function renderSvatoplukovaOffice(b, builder, base, dem, colliderGrid, triangulateEarcut) {
  if (!b.svatoplukovaOffice || !b.p?.length) return false;
  const pts = b.p;
  if (colliderGrid) colliderGrid.addPolygon(pts);

  const WALL = col(b.i === 2400 ? '#e5e0d6' : '#ded9cf');
  const BAND = col('#cfc9bd');
  const PLINTH_C = col('#5d6166');
  const FRAME_C = col('#464c54');
  const MULLION_C = col('#f2efe8');

  const H = b.h || 8.95;
  const yTop = base + H;
  const sills = [1.18, 3.85, 6.45];

  for (let i = 0; i < pts.length; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % pts.length];
    const len = Math.hypot(x1 - x0, z1 - z0);
    if (len < 0.20) continue;
    const g0 = Math.min(dem.heightAt(x0, z0), dem.heightAt(x1, z1)) - 0.8;
    const f = addEdgeWall(builder, x0, z0, x1, z1, base, g0);
    const isParty = Boolean(b.f?.[i] & 1) || (b.i === 2400 && i === 6) || (b.i === 4515 && i === 1);

    // Dark stone plinth + warm light-stone plaster + crisp parapet coping
    f.quad('plasterClean', 0, len, g0, base + 0.72, 0, PLINTH_C);
    f.quad('plasterClean', 0, len, base + 0.72, yTop + 0.28, 0, WALL);
    f.box('plasterClean', 0, len, yTop + 0.22, yTop + 0.36, -0.02, 0.14, FRAME_C);

    if (isParty || len < 2.2) continue;

    // Subtle modernist floor spandrel bands
    for (const by of [3.22, 5.88]) {
      f.box('plasterClean', 0, len, base + by, base + by + 0.22, 0, 0.05, BAND);
    }

    // Wide rhythmic modern 3-storey municipal office windows (harmonizing with #4516 next door)
    const bays = Math.max(1, Math.round(len / 3.05));
    const isStreetEntry = (b.i === 2400 && i === 3) || (b.i === 4515 && i === 2);
    const entryBay = isStreetEntry ? Math.floor(bays / 2) : -1;

    for (let k = 0; k < bays; k++) {
      const cx = ((k + 0.5) * len) / bays;
      const ww = Math.min(1.88, (len / bays) * 0.64);
      const hw = ww * 0.5;
      for (let fl = 0; fl < sills.length; fl++) {
        if (fl === 0 && k === entryBay) {
          // Glazed municipal office entrance portal + concrete steps + projecting dark-trimmed canopy
          const dw = Math.min(2.30, ww + 0.40);
          const dhw = dw * 0.5;
          f.box('plasterClean', cx - dhw - 0.15, cx + dhw + 0.15, base - 0.15, base + 0.22, 0, 0.85, PLINTH_C);
          f.box('plasterClean', cx - dhw, cx + dhw, base + 0.22, base + 2.72, 0, 0.10, FRAME_C);
          f.quad('shopGlass', cx - dhw + 0.08, cx + dhw - 0.08, base + 0.30, base + 2.64, 0.108);
          f.box('plasterClean', cx - 0.04, cx + 0.04, base + 0.22, base + 2.72, 0.08, 0.13, FRAME_C);
          // Flat modernist entrance canopy
          f.box('plasterClean', cx - dhw - 0.32, cx + dhw + 0.32, base + 2.74, base + 2.98, 0, 1.25, FRAME_C);
          continue;
        }
        const sy0 = base + sills[fl];
        const sy1 = sy0 + 1.50;
        if (sy1 > yTop - 0.22) continue;
        // Clean modern 3-pane glazed office window (shopGlass + crisp white PVC/alu frame & mullions)
        f.box('plasterClean', cx - hw, cx + hw, sy0, sy1, 0, 0.05, MULLION_C);
        f.quad('shopGlass', cx - hw + 0.06, cx + hw - 0.06, sy0 + 0.06, sy1 - 0.06, 0.056);
        f.box('plasterClean', cx - hw * 0.34, cx - hw * 0.34 + 0.045, sy0, sy1, 0.03, 0.065, MULLION_C);
        f.box('plasterClean', cx + hw * 0.34 - 0.045, cx + hw * 0.34, sy0, sy1, 0.03, 0.065, MULLION_C);
        f.box('plasterClean', cx - hw - 0.07, cx + hw + 0.07, sy0 - 0.07, sy0 + 0.02, 0, 0.11, MULLION_C);
      }
    }
  }

  // Watertight flat bitumen roof deck inside parapet
  if (triangulateEarcut) {
    const { indices, allPts } = triangulateEarcut(pts);
    for (let k = 0; k < indices.length; k += 3) {
      const a = allPts[indices[k]], c = allPts[indices[k + 1]], d = allPts[indices[k + 2]];
      builder.addTri(
        'roofBitumen',
        [a[0], yTop + 0.04, a[1]], [c[0], yTop + 0.04, c[1]], [d[0], yTop + 0.04, d[1]],
        [a[0] / 4, a[1] / 4], [c[0] / 4, c[1] / 4], [d[0] / 4, d[1] / 4],
        [0, 1, 0]
      );
    }
  }

  return true;
}

