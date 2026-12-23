import { CanvasTexture, Color, MeshStandardMaterial, SRGBColorSpace } from 'three';

// Architectural field-verified renderers (v42.46–v43.05) grounded in SRF1 point clouds,
// ZBGIS heights, and ground photography:
// - #2008: 2-storey white modernist shopping pavilion beside Hotel Zlatý býk
// - #2424: Kino Orbis (Francisciho 752) — warm fluted ochre upper fascia & glazed cinema lobby
// - #2423: Všeobecná zdravotná poisťovňa (Francisciho 11) — 4-storey (14.65 m) stone-grey office block
// - #2425: Daňový úrad (Francisciho 1912/11) — 2-storey light-stone civic administrative building
// - #2458: Slovenská sporiteľňa / RS Clinic (Francisciho 629/3) — stepped Alucobond & curtain-glass bank/clinic
// - #2468/#2469: VÚB Banka (Francisciho 628/1) — 4-storey main block + 1-storey flat-roof annex
// - #487:  Včelinec utility substation beside the red cycleway (3.15 m eave, 4.13 m terracotta roof)

const col = hex => new Color(hex).toArray();

function flatRoof(builder, pts, yTop, triangulateEarcut, key = 'roofBitumen', tint = null) {
  const { indices, allPts } = triangulateEarcut(pts);
  for (let t = 0; t < indices.length; t += 3) {
    const a = allPts[indices[t]], b = allPts[indices[t + 1]], c = allPts[indices[t + 2]];
    builder.addTri(
      key,
      [a[0], yTop, a[1]], [b[0], yTop, b[1]], [c[0], yTop, c[1]],
      [a[0] / 5, a[1] / 5], [b[0] / 5, b[1] / 5], [c[0] / 5, c[1] / 5],
      [0, 1, 0], tint
    );
  }
}

function edgeHelper(builder, x0, z0, x1, z1, base, g0) {
  const dx = x1 - x0, dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  const tx = dx / len, tz = dz / len;
  const n = [-tz, 0, tx];
  const at = (u, y, d = 0) => [x0 + tx * u + n[0] * d, y, z0 + tz * u + n[2] * d];
  function quad(key, l, r, y0, y1, d = 0, tint = null) {
    if (r <= l || y1 <= y0) return;
    const w = (r - l) / 3, h = (y1 - y0) / 3;
    builder.addQuad(
      key, at(l, y0, d), at(r, y0, d), at(r, y1, d), at(l, y1, d),
      [0, 0], [w, 0], [w, h], [0, h], n, tint
    );
  }
  return { len, n, at, quad, g0 };
}

// #2008: 2-storey commercial pavilion beside Hotel Zlatý býk
// Verified 1:1 against real_busty.jpg & real_fontana_daxnera.jpg:
// warm cream-white 2-storey commercial facade, medium-blue EURONICS/ELEKTRO vertical
// corner fascia on plaza edge 4, and bright yellow FORTUNA fascia beside the hotel.
function renderPavilion2008(b, builder, base, dem, triangulateEarcut) {
  const pts = b.p;
  const h = b.h || 7.85;
  const yTop = base + h;
  const CREAM = col('#ebe8df');
  const WHITE = col('#f1f2f3');
  const BLUE_ELEKTRO = col('#4f83b5');
  const FORTUNA_YELLOW = col('#f2cf35');
  const FORTUNA_DARK = col('#2b2d30');
  const PLINTH = col('#52575e');
  const TRIM = col('#383e47');

  for (let i = 0; i < pts.length; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % pts.length];
    const len = Math.hypot(x1 - x0, z1 - z0);
    if (len < 0.25) continue;
    const g0 = Math.min(dem.heightAt(x0, z0), dem.heightAt(x1, z1)) - 0.5;
    const f = edgeHelper(builder, x0, z0, x1, z1, base, g0);

    f.quad('plasterClean', 0, len, g0, base + 0.35, 0, PLINTH);
    f.quad('plasterClean', 0, len, base + 3.05, base + 3.92, 0.02, CREAM);
    f.quad('plasterClean', 0, len, base + 5.90, yTop, 0.03, CREAM);
    f.quad('plasterClean', 0, len, yTop - 0.16, yTop, 0.05, TRIM);

    const isGlazed = len >= 6.5 && !(b.f?.[i] & 1);
    if (!isGlazed) {
      f.quad('plasterClean', 0, len, base + 0.35, base + 3.05, 0, CREAM);
      f.quad('plasterClean', 0, len, base + 3.92, base + 5.90, 0, CREAM);
      continue;
    }

    const pad = 0.55;
    f.quad('plasterClean', 0, pad, base + 0.35, base + 3.05, 0, CREAM);
    f.quad('plasterClean', len - pad, len, base + 0.35, base + 3.05, 0, CREAM);
    f.quad('shopGlass', pad, len - pad, base + 0.35, base + 3.05, -0.04);

    f.quad('plasterClean', 0, pad, base + 3.92, base + 5.90, 0, CREAM);
    f.quad('plasterClean', len - pad, len, base + 3.92, base + 5.90, 0, CREAM);
    f.quad('shopGlass', pad, len - pad, base + 3.92, base + 5.90, -0.04);

    const bays = Math.max(3, Math.round((len - 2 * pad) / 1.75));
    for (let k = 0; k <= bays; k++) {
      const u = pad + ((len - 2 * pad) * k) / bays;
      f.quad('trimWhite', u - 0.045, u + 0.045, base + 0.35, base + 3.05, 0.025, WHITE);
      f.quad('trimWhite', u - 0.045, u + 0.045, base + 3.92, base + 5.90, 0.025, WHITE);
    }
    f.quad('trimWhite', pad, len - pad, base + 2.38, base + 2.46, 0.025, WHITE);
    f.quad('trimWhite', pad, len - pad, base + 5.34, base + 5.42, 0.025, WHITE);

    // Signature plaza-facing commercial signage on edge 4 (real_busty.jpg & real_fontana_daxnera.jpg):
    // medium-blue EURONICS/ELEKTRO vertical fascia pier + yellow FORTUNA band next to Hotel Zlatý býk
    if (i === 4 && len > 20) {
      f.quad('plasterClean', 8.2, 13.8, base + 0.35, yTop - 0.16, 0.055, BLUE_ELEKTRO);
      f.quad('shopGlass', 9.2, 12.8, base + 0.45, base + 2.85, 0.07);
      f.quad('plasterClean', 18.8, len - 0.35, base + 2.95, base + 3.92, 0.075, FORTUNA_YELLOW);
      f.quad('plasterClean', 19.6, len - 1.15, base + 3.30, base + 3.58, 0.088, FORTUNA_DARK);
    }
  }
  flatRoof(builder, pts, yTop, triangulateEarcut, 'roofBitumen');
  return true;
}

// #2424: Kino Orbis (Francisciho 752) — verified 1:1 against real photo
// (wm_Rimavská_Sobota_-_Francisciho_9_-a.jpg): 2-storey yellow-ochre ceramic tile
// cladding (#c8b37e), solid auditorium side walls (no invented windows), flat ochre
// entrance canopy, glazed lobby doors & vertical steel poster frame.
function renderKinoOrbis2424(b, builder, base, dem, triangulateEarcut) {
  const pts = b.p;
  const h = b.h || 7.85;
  const yTop = base + h;
  const OCHRE_TILE = col('#c8b37e');
  const OCHRE_BAND = col('#b8a16d');
  const PLINTH = col('#6c6354');
  const COPING = col('#4a4640');
  const FRAME = col('#e8eaec');
  const STEEL_POST = col('#633a2c');
  const POSTER_GOLD = col('#c48b2a');

  for (let i = 0; i < pts.length; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % pts.length];
    const len = Math.hypot(x1 - x0, z1 - z0);
    if (len < 0.25) continue;
    const g0 = Math.min(dem.heightAt(x0, z0), dem.heightAt(x1, z1)) - 0.5;
    const f = edgeHelper(builder, x0, z0, x1, z1, base, g0);
    const mz = (z0 + z1) * 0.5;
    const isFront = mz > -44.5 && len >= 3.0;
    const ySplit = base + 3.45;

    // Unified yellow-ochre ceramic tile cladding matching Francisciho 9 complex
    f.quad('plasterClean', 0, len, g0, base + 0.35, 0, PLINTH);
    f.quad('plasterClean', 0, len, base + 0.35, yTop, 0, OCHRE_TILE);
    f.quad('plasterClean', 0, len, yTop - 0.20, yTop, 0.04, COPING);
    // Subtle vertical ceramic-panel joints
    const seams = Math.min(30, Math.floor(len / 2.4));
    for (let s = 1; s < seams; s++) {
      const u = (len * s) / seams;
      f.quad('plasterClean', u - 0.02, u + 0.02, base + 0.35, yTop - 0.20, 0.012, OCHRE_BAND);
    }

    if (isFront) {
      // Flat projecting ochre-clad cinema entrance canopy + glazed lobby beneath
      f.quad('plasterClean', 0, len, ySplit - 0.12, ySplit + 0.38, 1.30, OCHRE_TILE);
      f.quad('plasterClean', 0, len, ySplit + 0.34, ySplit + 0.42, 1.32, COPING);
      builder.addQuad(
        'plasterClean',
        f.at(0, ySplit - 0.12, 0), f.at(len, ySplit - 0.12, 0),
        f.at(len, ySplit - 0.12, 1.30), f.at(0, ySplit - 0.12, 1.30),
        [0, 0], [1, 0], [1, 1], [0, 1], [0, -1, 0], OCHRE_BAND
      );
      f.quad('shopGlass', 0.45, len - 0.45, base + 0.22, ySplit - 0.12, 0.015);
      const doors = Math.max(3, Math.round((len - 0.9) / 1.45));
      for (let k = 0; k <= doors; k++) {
        const u = 0.45 + ((len - 0.9) * k) / doors;
        f.quad('trimWhite', u - 0.05, u + 0.05, base + 0.22, ySplit - 0.12, 0.032, FRAME);
      }
      f.quad('trimWhite', 0.45, len - 0.45, base + 2.45, base + 2.53, 0.032, FRAME);
      // Iconic rust-brown vertical steel cinema banner posts + poster panel (left of entrance)
      if (len >= 5.0) {
        const pu = 1.65;
        f.quad('plasterClean', pu - 0.68, pu - 0.56, base + 0.10, base + 5.65, 1.45, STEEL_POST);
        f.quad('plasterClean', pu + 0.56, pu + 0.68, base + 0.10, base + 5.65, 1.45, STEEL_POST);
        f.quad('plasterClean', pu - 0.56, pu + 0.56, base + 1.85, base + 4.45, 1.46, POSTER_GOLD);
      }
    }
  }
  flatRoof(builder, pts, yTop, triangulateEarcut, 'roofBitumen');
  return true;
}

// #2423: Všeobecná zdravotná poisťovňa (Francisciho 11) — right wing of the
// unified Francisciho yellow-ochre ceramic-tiled civic complex (wm_Francisciho_9_-a.jpg).
function renderVszp2423(b, builder, base, dem, triangulateEarcut) {
  const pts = b.p;
  const h = b.h || 14.65;
  const yTop = base + h;
  const OCHRE_TILE = col('#c8b37e');
  const DARK_PIER = col('#584739');
  const PLINTH = col('#6c6354');
  const COPING = col('#4a4640');
  const WHITE_FRAME = col('#f2f4f6');
  const VSZP_GREEN = col('#2d8a56');

  const floors = [
    [3.85, 5.60],
    [7.25, 9.00],
    [10.65, 12.40],
  ];

  for (let i = 0; i < pts.length; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % pts.length];
    const len = Math.hypot(x1 - x0, z1 - z0);
    if (len < 0.25) continue;
    const g0 = Math.min(dem.heightAt(x0, z0), dem.heightAt(x1, z1)) - 0.5;
    const f = edgeHelper(builder, x0, z0, x1, z1, base, g0);

    f.quad('plasterClean', 0, len, g0, base + 0.45, 0, PLINTH);
    f.quad('plasterClean', 0, len, base + 0.45, yTop, 0, OCHRE_TILE);
    f.quad('plasterClean', 0, len, yTop - 0.24, yTop, 0.04, COPING);

    const isWindowWall = len >= 4.2 && !(b.f?.[i] & 1);
    if (!isWindowWall) continue;

    const pad = Math.min(0.85, len * 0.07);
    // Ground-floor recessed ochre/white bank/insurance front + green-accented white fascia
    f.quad('shopGlass', pad, len - pad, base + 0.55, base + 2.85, 0.012);
    f.quad('trimWhite', pad, len - pad, base + 2.85, base + 3.22, 0.04, WHITE_FRAME);
    f.quad('plasterClean', pad, len - pad, base + 3.22, base + 3.30, 0.045, VSZP_GREEN);
    const gBays = Math.max(2, Math.round((len - 2 * pad) / 1.9));
    for (let k = 0; k <= gBays; k++) {
      const u = pad + ((len - 2 * pad) * k) / gBays;
      f.quad('trimWhite', u - 0.055, u + 0.055, base + 0.55, base + 2.85, 0.028, WHITE_FRAME);
    }

    // Continuous white-framed ribbon windows separated by dark brown inter-window piers
    const uBays = Math.max(2, Math.round((len - 2 * pad) / 1.75));
    for (const [ya, yb] of floors) {
      if (base + yb > yTop - 0.45) continue;
      f.quad('shopGlass', pad, len - pad, base + ya, base + yb, 0.012);
      f.quad('trimWhite', pad, len - pad, base + ya, base + ya + 0.08, 0.028, WHITE_FRAME);
      f.quad('trimWhite', pad, len - pad, base + yb - 0.08, base + yb, 0.028, WHITE_FRAME);
      for (let k = 0; k <= uBays; k++) {
        const u = pad + ((len - 2 * pad) * k) / uBays;
        const isDarkPier = k > 0 && k < uBays;
        f.quad(
          isDarkPier ? 'plasterClean' : 'trimWhite',
          u - (isDarkPier ? 0.11 : 0.06),
          u + (isDarkPier ? 0.11 : 0.06),
          base + ya,
          base + yb,
          0.026,
          isDarkPier ? DARK_PIER : WHITE_FRAME
        );
      }
    }
  }
  flatRoof(builder, pts, yTop, triangulateEarcut, 'roofBitumen');
  return true;
}

// #2425: Daňový úrad, Francisciho 1912/11. The register distinguishes
// this two-storey wing from 752/9 next door. The entrance finish is
// approximate. Only the street face carries the canopy and flags.
function renderDanovyUrad2425(b, builder, base, dem, triangulateEarcut) {
  const pts = b.p;
  const yTop = base + b.h + .42;
  const OCHRE_TILE = col('#c8b37e');
  const OCHRE_SHADE = col('#b29b67');
  const DARK_PIER = col('#584739');
  const STEP_TERRACOTTA = col('#bd8476');
  const COPING = col('#4a4640');
  const WHITE_FRAME = col('#f2f4f6');

  const upperRows = [[4.20, 5.85]];

  for (let i = 0; i < pts.length; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % pts.length];
    const len = Math.hypot(x1 - x0, z1 - z0);
    if (len < 0.25) continue;
    const g0 = Math.min(dem.heightAt(x0, z0), dem.heightAt(x1, z1)) - 0.5;
    const f = edgeHelper(builder, x0, z0, x1, z1, base, g0);

    // Unified yellow-ochre ceramic tile facade
    f.quad('plasterClean', 0, len, g0, base + 0.55, 0, STEP_TERRACOTTA);
    f.quad('plasterClean', 0, len, base + 0.55, yTop, 0, OCHRE_TILE);
    f.quad('plasterClean', 0, len, yTop - 0.22, yTop, 0.04, COPING);

    if (len < 4.5 || (b.f?.[i] & 1)) continue;
    const pad = 0.85;
    // Continuous upper ribbon windows with white frames & dark-brown piers
    const bays = Math.max(3, Math.round((len - 2 * pad) / 1.85));
    const step = (len - 2 * pad) / bays;
    for (const [ya, yb] of upperRows) {
      f.quad('shopGlass', pad, len - pad, base + ya, base + yb, 0.012);
      f.quad('trimWhite', pad, len - pad, base + ya, base + ya + 0.08, 0.028, WHITE_FRAME);
      f.quad('trimWhite', pad, len - pad, base + yb - 0.08, base + yb, 0.028, WHITE_FRAME);
      for (let k = 0; k <= bays; k++) {
        const u = pad + k * step;
        if (k > 0 && k < bays) {
          f.quad('plasterClean', u - 0.12, u + 0.12, base + ya, base + yb, 0.025, DARK_PIER);
          f.quad('trimWhite', u - 0.16, u - 0.12, base + ya, base + yb, 0.028, WHITE_FRAME);
          f.quad('trimWhite', u + 0.12, u + 0.16, base + ya, base + yb, 0.028, WHITE_FRAME);
        } else {
          f.quad('trimWhite', u - 0.06, u + 0.06, base + ya, base + yb, 0.028, WHITE_FRAME);
        }
        if (k < bays) {
          const mid = u + step * 0.5;
          f.quad('trimWhite', mid - 0.032, mid + 0.032, base + ya, base + yb, 0.028, WHITE_FRAME);
        }
      }
    }

    // Ground floor: full 3D projecting flat ochre entrance canopy, wide terracotta steps & white-framed glass lobby
    if (i === 2 && len > 14) {
      const c0 = pad + 1.2, c1 = len - pad - 1.2;
      const canD = 1.55;
      f.quad('plasterClean', c0, c1, base + 2.95, base + 3.55, canD, OCHRE_TILE);
      f.quad('plasterClean', c0, c1, base + 3.48, base + 3.58, canD + 0.02, COPING);
      // Shadowed underside soffit + top cap + closed left/right end cheeks so canopy reads crisp in 3D
      builder.addQuad(
        'plasterClean',
        f.at(c0, base + 2.95, 0), f.at(c1, base + 2.95, 0),
        f.at(c1, base + 2.95, canD), f.at(c0, base + 2.95, canD),
        [0, 0], [1, 0], [1, 1], [0, 1], [0, -1, 0], DARK_PIER
      );
      builder.addQuad(
        'plasterClean',
        f.at(c0, base + 3.55, canD), f.at(c1, base + 3.55, canD),
        f.at(c1, base + 3.55, 0), f.at(c0, base + 3.55, 0),
        [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], OCHRE_SHADE
      );
      builder.addQuad(
        'plasterClean',
        f.at(c0, base + 2.95, 0), f.at(c0, base + 2.95, canD),
        f.at(c0, base + 3.55, canD), f.at(c0, base + 3.55, 0),
        [0, 0], [1, 0], [1, 1], [0, 1], [-f.n[2], 0, f.n[0]], OCHRE_SHADE
      );
      builder.addQuad(
        'plasterClean',
        f.at(c1, base + 2.95, canD), f.at(c1, base + 2.95, 0),
        f.at(c1, base + 3.55, 0), f.at(c1, base + 3.55, canD),
        [0, 0], [1, 0], [1, 1], [0, 1], [f.n[2], 0, -f.n[0]], OCHRE_SHADE
      );
      // Wide terracotta-pink concrete entrance steps
      f.quad('plasterClean', c0, c1, g0, base + 0.45, 0.95, STEP_TERRACOTTA);
      f.quad('plasterClean', c0, c1, g0, base + 0.24, 1.55, STEP_TERRACOTTA);
      // Glazed left lobby doors & right ground-floor window bay
      const mid = (c0 + c1) * 0.5;
      f.quad('shopGlass', c0 + 0.4, mid - 1.4, base + 0.45, base + 2.92, 0.015);
      for (let d = 0; d <= 4; d++) {
        const u = c0 + 0.4 + ((mid - 1.8 - c0) * d) / 4;
        f.quad('trimWhite', u - 0.055, u + 0.055, base + 0.45, base + 2.92, 0.04, WHITE_FRAME);
      }
      f.quad('shopGlass', mid + 1.4, c1 - 0.4, base + 0.95, base + 2.85, 0.015);
      f.quad('trimWhite', mid + 1.4, c1 - 0.4, base + 0.95, base + 1.04, 0.045, WHITE_FRAME);
      f.quad('trimWhite', mid + 1.4, c1 - 0.4, base + 2.77, base + 2.86, 0.045, WHITE_FRAME);
      for (let m = 0; m <= 4; m++) {
        const um = mid + 1.4 + ((c1 - 1.8 - mid) * m) / 4;
        f.quad('trimWhite', um - 0.05, um + 0.05, base + 0.95, base + 2.85, 0.045, WHITE_FRAME);
      }
      // Two official flagpoles mounted above entrance canopy center-left (clear of street tree!)
      const POLE_METAL = col('#9ca3af');
      const FLAG_BLUE = col('#1e40af');
      const FLAG_RED = col('#c81e1e');
      const uSK = mid - 3.6, uEU = mid - 1.8;
      f.quad('plasterClean', uSK - 0.035, uSK + 0.035, base + 3.55, base + 6.45, canD - 0.08, POLE_METAL);
      f.quad('plasterClean', uSK + 0.035, uSK + 1.05, base + 6.02, base + 6.38, canD - 0.04, WHITE_FRAME);
      f.quad('plasterClean', uSK + 0.035, uSK + 1.05, base + 5.66, base + 6.02, canD - 0.04, FLAG_BLUE);
      f.quad('plasterClean', uSK + 0.035, uSK + 1.05, base + 5.30, base + 5.66, canD - 0.04, FLAG_RED);
      f.quad('plasterClean', uEU - 0.035, uEU + 0.035, base + 3.55, base + 6.45, canD - 0.08, POLE_METAL);
      f.quad('plasterClean', uEU + 0.035, uEU + 1.05, base + 5.34, base + 6.36, canD - 0.04, FLAG_BLUE);
    }
  }
  flatRoof(builder, pts, yTop, triangulateEarcut, 'roofBitumen');
  return true;
}

// #2468: VÚB Banka (Francisciho 628/1) — 4-storey (13.8 m) stone-parter bank & office building
function renderVubBank2468(b, builder, base, dem, triangulateEarcut) {
  const pts = b.p;
  const h = b.h || 13.8;
  const yTop = base + h;
  const WALL = col('#e8e4da');
  const STONE = col('#5e6268');
  const VUB_ORANGE = col('#d96820');
  const VUB_NAVY = col('#1e3a5f');
  const COPING = col('#32373f');
  const FRAME = col('#dce0e4');

  const upperRows = [
    [4.10, 5.85],
    [7.35, 9.10],
    [10.60, 12.35],
  ];

  for (let i = 0; i < pts.length; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % pts.length];
    const len = Math.hypot(x1 - x0, z1 - z0);
    if (len < 0.25) continue;
    const g0 = Math.min(dem.heightAt(x0, z0), dem.heightAt(x1, z1)) - 0.5;
    const f = edgeHelper(builder, x0, z0, x1, z1, base, g0);

    // Granite bank ground floor + clean 3 upper office storeys
    f.quad('plasterClean', 0, len, g0, base + 3.45, 0, STONE);
    f.quad('plasterClean', 0, len, base + 3.45, yTop, 0, WALL);
    f.quad('plasterClean', 0, len, yTop - 0.28, yTop, 0.04, COPING);

    const isParty = Boolean(b.f?.[i] & 1);
    // e15 touches 13.3 m #5050 (true full-height party wall); e5 only touches 1-storey 3.8 m #2469,
    // so storeys 2–4 (y=4.1..13.8 m) are completely exposed above the roof!
    if (len < 2.8 || (isParty && i !== 5)) continue;
    const pad = Math.min(0.85, len * 0.08);
    if (!isParty) {
      // Ground-floor bank glazing + VÚB fascia stripe
      f.quad('shopGlass', pad, len - pad, base + 0.35, base + 2.95, 0.015);
      f.quad('plasterClean', pad, len - pad, base + 2.95, base + 3.24, 0.035, VUB_NAVY);
      f.quad('plasterClean', pad, len - pad, base + 3.24, base + 3.38, 0.04, VUB_ORANGE);
      const gBays = Math.max(2, Math.round((len - 2 * pad) / 2.2));
      for (let k = 0; k <= gBays; k++) {
        const u = pad + ((len - 2 * pad) * k) / gBays;
        f.quad('trimWhite', u - 0.05, u + 0.05, base + 0.35, base + 2.95, 0.03, FRAME);
      }
    }

    // 3 upper administrative storeys with paired crisp windows
    const count = Math.max(1, Math.round((len - 2 * pad) / 2.6));
    const step = (len - 2 * pad) / count;
    for (const [ya, yb] of upperRows) {
      for (let k = 0; k < count; k++) {
        const uc = pad + (k + 0.5) * step;
        const hw = Math.min(0.74, step * 0.31);
        f.quad('shopGlass', uc - hw, uc + hw, base + ya, base + yb, 0.012);
        f.quad('trimWhite', uc - hw - 0.05, uc + hw + 0.05, base + ya - 0.05, base + ya + 0.01, 0.028, FRAME);
        f.quad('trimWhite', uc - hw - 0.05, uc + hw + 0.05, base + yb - 0.01, base + yb + 0.05, 0.028, FRAME);
        f.quad('trimWhite', uc - 0.035, uc + 0.035, base + ya, base + yb, 0.028, FRAME);
      }
    }
  }
  flatRoof(builder, pts, yTop, triangulateEarcut, 'roofBitumen');
  return true;
}

// #5660: Železničiarska 5628/2A (Šibeničný vrch) — clean modern 2-storey commercial/office building
function renderSibenicny5660(b, builder, base, dem, triangulateEarcut) {
  const pts = b.p;
  const h = b.h || 6.8;
  const yTop = base + h;
  const WHITE = col('#e8eaec');
  const ACCENT = col('#525b66');
  const PLINTH = col('#62666c');
  const FRAME = col('#2d333b');

  for (let i = 0; i < pts.length; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % pts.length];
    const len = Math.hypot(x1 - x0, z1 - z0);
    if (len < 0.25) continue;
    const g0 = Math.min(dem.heightAt(x0, z0), dem.heightAt(x1, z1)) - 0.5;
    const f = edgeHelper(builder, x0, z0, x1, z1, base, g0);

    f.quad('plasterClean', 0, len, g0, base + 0.48, 0, PLINTH);
    f.quad('plasterClean', 0, len, base + 0.48, yTop, 0, WHITE);
    f.quad('plasterClean', 0, len, base + 3.25, base + 3.55, 0.02, ACCENT);
    f.quad('plasterClean', 0, len, yTop - 0.24, yTop, 0.04, FRAME);

    if (len < 4.0 || (b.f?.[i] & 1)) continue;
    const pad = 1.0;
    const count = Math.max(2, Math.round((len - 2 * pad) / 2.8));
    const step = (len - 2 * pad) / count;
    for (let k = 0; k < count; k++) {
      const uc = pad + (k + 0.5) * step;
      const hw = Math.min(0.84, step * 0.33);
      f.quad('shopGlass', uc - hw, uc + hw, base + 1.05, base + 2.65, 0.012);
      f.quad('plasterClean', uc - hw - 0.05, uc + hw + 0.05, base + 2.63, base + 2.70, 0.028, FRAME);
      f.quad('shopGlass', uc - hw, uc + hw, base + 4.15, base + 5.75, 0.012);
      f.quad('plasterClean', uc - hw - 0.05, uc + hw + 0.05, base + 5.73, base + 5.80, 0.028, FRAME);
    }
  }
  flatRoof(builder, pts, yTop, triangulateEarcut, 'roofBitumen');
  return true;
}

// #487: Včelinec utility/substation hut right next to the red cycleway
// SRF1 (1,928 pts): p50=2.78, p90=3.68, p98=4.13 m, wall=#615743, roof=#9d5659
function renderVcelinecHut487(b, builder, base, dem) {
  const pts = b.p;
  const h = b.h || 3.15;
  const ridge = b.surveyRidge || 4.13;
  const yTop = base + h;
  const yPeak = base + ridge;
  const WALL = col('#b4a690');
  const PLINTH = col('#625b50');
  const DOOR = col('#4c545c');
  const LOUVER = col('#383d42');

  let cx = 0, cz = 0;
  for (const [x, z] of pts) { cx += x; cz += z; }
  cx /= pts.length; cz /= pts.length;

  for (let i = 0; i < pts.length; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % pts.length];
    const len = Math.hypot(x1 - x0, z1 - z0);
    if (len < 0.2) continue;
    const g0 = Math.min(dem.heightAt(x0, z0), dem.heightAt(x1, z1)) - 0.4;
    const f = edgeHelper(builder, x0, z0, x1, z1, base, g0);

    f.quad('plasterClean', 0, len, g0, base + 0.45, 0, PLINTH);
    f.quad('plasterClean', 0, len, base + 0.45, yTop, 0, WALL);
    if (i === 0 && len >= 2.2) {
      const uc = len * 0.5;
      f.quad('plasterClean', uc - 0.58, uc + 0.58, base + 0.08, base + 2.15, 0.02, DOOR);
      f.quad('plasterClean', uc - 0.42, uc + 0.42, base + 2.38, base + 2.72, 0.025, LOUVER);
    } else if (len >= 2.2) {
      const uc = len * 0.5;
      f.quad('plasterClean', uc - 0.45, uc + 0.45, base + 2.25, base + 2.65, 0.025, LOUVER);
    }

    const mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
    const nx = mx - cx, nz = mz - cz;
    const nl = Math.hypot(nx, nz) || 1;
    const rn = [nx / nl * 0.55, 0.84, nz / nl * 0.55];
    builder.addTri(
      'roofTerra',
      [x0, yTop, z0], [x1, yTop, z1], [cx, yPeak, cz],
      [0, 0], [len / 2.2, 0], [len / 4.4, 1.1],
      rn
    );
  }
  return true;
}

// Shared local-box helper for stadium grandstands #841 & #846
function addGrandstandBox(builder, pt, ux, uz, vx, vz, u0, u1, y0, y1, v0, v1, rgb, mat = 'plasterClean') {
  const p = (u, y, v) => pt(u, y, v);
  builder.addQuad(mat, p(u0, y0, v1), p(u1, y0, v1), p(u1, y1, v1), p(u0, y1, v1), [0, 0], [1, 0], [1, 1], [0, 1], [vx, 0, vz], rgb);
  builder.addQuad(mat, p(u1, y0, v0), p(u0, y0, v0), p(u0, y1, v0), p(u1, y1, v0), [0, 0], [1, 0], [1, 1], [0, 1], [-vx, 0, -vz], rgb);
  builder.addQuad(mat, p(u0, y0, v0), p(u0, y0, v1), p(u0, y1, v1), p(u0, y1, v0), [0, 0], [1, 0], [1, 1], [0, 1], [-ux, 0, -uz], rgb);
  builder.addQuad(mat, p(u1, y0, v1), p(u1, y0, v0), p(u1, y1, v0), p(u1, y1, v1), [0, 0], [1, 0], [1, 1], [0, 1], [ux, 0, uz], rgb);
  builder.addQuad(mat, p(u0, y1, v1), p(u1, y1, v1), p(u1, y1, v0), p(u0, y1, v0), [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], rgb);
  builder.addQuad(mat, p(u0, y0, v0), p(u1, y0, v0), p(u1, y0, v1), p(u0, y0, v1), [0, 0], [1, 0], [1, 1], [0, 1], [0, -1, 0], rgb);
}

// #841: Futbalový štadión MŠK Rimavská Sobota — Main SW Covered Grandstand
// Verified 1:1 against wm_Rimavská_Sobota_-_Futbalový_štadión.jpg (left side) & aerial_stadion.png:
// - 44.2 m long along SW edge e5 (-1125.4, 0.5) -> (-1086.3, 21.1), facing NE directly onto main pitch
// - Pale mint-green clubhouse ground base + glazed clubhouse doors facing pitch
// - 6 tiered concrete risers with vivid green plastic stadium seats + white front safety rail
// - Tall white steel roof columns & trusses supporting sloped terracotta-red corrugated canopy roof
// - Exterior dark-steel / white-rail side access stairs at both ends
function renderStadiumGrandstand841(b, builder, base, dem) {
  const ox = -1125.4, oz = 0.5;
  const ex = -1086.3 - ox, ez = 21.1 - oz;
  const L = Math.hypot(ex, ez);
  const ux = ex / L, uz = ez / L;     // SE along grandstand (44.2 m)
  const vx = uz, vz = -ux;            // NE inward toward main football pitch
  const pt = (u, y, v) => [ox + ux * u + vx * v, base + y, oz + uz * u + vz * v];
  const gMin = Math.min(dem.heightAt(ox, oz), dem.heightAt(-1086.3, 21.1)) - base - 0.6;

  const CONCRETE = col('#c6c7c4');
  const WHITE = col('#eceef0');
  const MINT_BASE = col('#89bea4');
  const SEAT_GREEN = col('#279447');
  const STEEL_GREY = col('#8e969e');
  const DARK_STEP = col('#32373e');
  const ROOF_TERRA = col('#9e4d3c');
  const SOFFIT = col('#aeb4ba');
  const D = 13.6;

  // Ground-floor pale mint-green clubhouse / locker base (y = gMin..2.65 m)
  addGrandstandBox(builder, pt, ux, uz, vx, vz, 0, L, gMin, 2.65, 0.0, 9.8, MINT_BASE);
  // White concrete rear retaining wall facing SW tennis courts (NO residential windows!)
  addGrandstandBox(builder, pt, ux, uz, vx, vz, 0, L, 2.65, 6.25, 0.0, 0.65, WHITE);
  // Subtle recessed glazed clubhouse strip along front ground wall facing pitch
  addGrandstandBox(builder, pt, ux, uz, vx, vz, 3.0, L - 3.0, 0.45, 2.35, 9.75, 9.95, null, 'shopGlass');
  // White front balcony parapet & handrail along front of lower terrace (v = 10.6..11.2)
  addGrandstandBox(builder, pt, ux, uz, vx, vz, 0, L, 2.65, 3.55, 10.6, 10.95, WHITE);
  addGrandstandBox(builder, pt, ux, uz, vx, vz, 0, L, 2.40, 2.75, 9.8, 11.1, CONCRETE);

  // 6 stepped concrete seating tiers with vivid green stadium seats facing pitch (+v)
  const tiers = 6;
  for (let t = 0; t < tiers; t++) {
    const vBack = 0.75 + t * 1.55;
    const vFront = vBack + 1.55;
    const yTier = 5.45 - t * 0.46;
    addGrandstandBox(builder, pt, ux, uz, vx, vz, 0.4, L - 0.4, 2.65, yTier, vBack, vFront, CONCRETE);
    // Vivid green stadium seat benches along every tier (leaving 3 white aisle stairs)
    for (const [s0, s1] of [[1.0, 13.4], [15.4, 28.8], [30.8, L - 1.0]]) {
      addGrandstandBox(builder, pt, ux, uz, vx, vz, s0, s1, yTier, yTier + 0.36, vBack + 0.28, vBack + 0.72, SEAT_GREEN);
    }
  }

  // Exterior black-and-white access staircases on NW (u = -2.2..0) & SE (u = L..L+2.2) ends
  for (const [su0, su1] of [[-2.1, 0.0], [L, L + 2.1]]) {
    for (let st = 0; st < 7; st++) {
      const sy = 0.25 + st * 0.36;
      const sv = 10.8 - st * 0.45;
      addGrandstandBox(builder, pt, ux, uz, vx, vz, su0, su1, gMin, sy, sv - 0.45, sv, DARK_STEP);
    }
    addGrandstandBox(builder, pt, ux, uz, vx, vz, su0, su1, 2.65, 3.65, 7.6, 7.72, WHITE);
    addGrandstandBox(builder, pt, ux, uz, vx, vz, su0, su1, 2.65, 3.65, 10.75, 10.87, WHITE);
  }

  // Tall white structural steel canopy columns & overhead roof trusses (wm_Futbalovy_stadion.jpg)
  const cols = 8;
  for (let k = 0; k <= cols; k++) {
    const uc = 0.5 + ((L - 1.0) * k) / cols;
    // Rear & front steel columns
    addGrandstandBox(builder, pt, ux, uz, vx, vz, uc - 0.14, uc + 0.14, 2.65, 6.65, 0.55, 0.90, STEEL_GREY);
    addGrandstandBox(builder, pt, ux, uz, vx, vz, uc - 0.12, uc + 0.12, 2.65, 7.75, 10.35, 10.65, WHITE);
    // Overhead steel cantilever truss beam running back->front
    const p00 = pt(uc - 0.09, 6.25, 0.4), p10 = pt(uc - 0.09, 7.65, D + 0.6);
    const p11 = pt(uc - 0.09, 8.15, D + 0.6), p01 = pt(uc - 0.09, 6.68, 0.4);
    builder.addQuad('plasterClean', p00, p10, p11, p01, [0, 0], [4, 0], [4, 1], [0, 1], [-ux, 0, -uz], STEEL_GREY);
    const q00 = pt(uc + 0.09, 6.25, 0.4), q10 = pt(uc + 0.09, 7.65, D + 0.6);
    const q11 = pt(uc + 0.09, 8.15, D + 0.6), q01 = pt(uc + 0.09, 6.68, 0.4);
    builder.addQuad('plasterClean', q10, q00, q01, q11, [0, 0], [4, 0], [4, 1], [0, 1], [ux, 0, uz], STEEL_GREY);
  }

  // Sloped cantilevered terracotta-red corrugated canopy roof (matching aerial_stadion.png!)
  const rBackLo = 6.68, rFrontHi = 8.22;
  const rt0 = pt(-0.4, rBackLo, -0.3), rt1 = pt(L + 0.4, rBackLo, -0.3);
  const rt2 = pt(L + 0.4, rFrontHi, D + 1.0), rt3 = pt(-0.4, rFrontHi, D + 1.0);
  builder.addQuad('roofTerra', rt0, rt1, rt2, rt3, [0, 0], [L / 3, 0], [L / 3, D / 3], [0, D / 3], [0, 1, 0], ROOF_TERRA, true);
  // Roof underside soffit & front fascia trim
  const rb0 = pt(-0.4, rBackLo - 0.22, -0.3), rb1 = pt(L + 0.4, rBackLo - 0.22, -0.3);
  const rb2 = pt(L + 0.4, rFrontHi - 0.24, D + 1.0), rb3 = pt(-0.4, rFrontHi - 0.24, D + 1.0);
  builder.addQuad('plasterClean', rb3, rb2, rb1, rb0, [0, 0], [1, 0], [1, 1], [0, 1], [0, -1, 0], SOFFIT, true);
  builder.addQuad('plasterClean', rb3, rb2, rt2, rt3, [0, 0], [1, 0], [1, 1], [0, 1], [vx, 0, vz], WHITE, true);
  builder.addQuad('plasterClean', rb1, rb0, rt0, rt1, [0, 0], [1, 0], [1, 1], [0, 1], [-vx, 0, -vz], WHITE, true);
  return true;
}

// #846: Futbalový štadión MŠK Rimavská Sobota — Long NE Covered Grandstand (90.1 m)
// Verified 1:1 against wm_Rimavská_Sobota_-_Futbalový_štadión.jpg (right side) & aerial_stadion.png:
// - 90.1 m long along e0 (-1100.9, -109.0) -> (-1020.9, -67.5), open face looking SW onto pitch
// - 6 tiered concrete seating rows covered in vivid green seats + white aisle stairs
// - White rear retaining wall, white perimeter sponsor-board rail, white steel posts & silver canopy roof
function renderStadiumGrandstand846(b, builder, base, dem) {
  const ox = -1100.9, oz = -109.0;
  const ex = -1020.9 - ox, ez = -67.5 - oz;
  const L = Math.hypot(ex, ez);
  const ux = ex / L, uz = ez / L;     // SE along grandstand (90.1 m)
  const vx = -uz, vz = ux;            // SW outward toward main football pitch
  // Local v runs from rear NE wall (v = -9.0) forward to pitch-side front edge (v = 0.0)
  const pt = (u, y, v) => [ox + ux * u + vx * v, base + y, oz + uz * u + vz * v];
  const gMin = Math.min(dem.heightAt(ox, oz), dem.heightAt(-1020.9, -67.5)) - base - 0.6;

  const CONCRETE = col('#c8c9c6');
  const WHITE = col('#eceef0');
  const SEAT_GREEN = col('#2aa04c');
  const STEEL = col('#7e8690');
  const ROOF_SILVER = col('#bfc5cc');
  const AD_RED = col('#c43235');
  const AD_BLUE = col('#245ea8');

  // Solid white concrete rear retaining wall facing NE training pitch (v = -9.0..-8.45)
  addGrandstandBox(builder, pt, ux, uz, vx, vz, 0, L, gMin, 5.15, -9.0, -8.45, WHITE);
  // End concrete side walls closing the tribune cleanly
  addGrandstandBox(builder, pt, ux, uz, vx, vz, 0, 0.55, gMin, 4.95, -9.0, 0.0, CONCRETE);
  addGrandstandBox(builder, pt, ux, uz, vx, vz, L - 0.55, L, gMin, 4.95, -9.0, 0.0, CONCRETE);
  // Low white front pitch perimeter parapet + colorful stadium sponsor boards along v = 0
  addGrandstandBox(builder, pt, ux, uz, vx, vz, 0, L, gMin, 1.05, -0.35, 0.12, WHITE);
  for (let s = 0; s < 14; s++) {
    const su0 = 2.0 + s * 6.2;
    const su1 = Math.min(L - 2.0, su0 + 5.2);
    if (su1 <= su0) break;
    const adCol = s % 3 === 0 ? AD_RED : (s % 3 === 1 ? AD_BLUE : WHITE);
    addGrandstandBox(builder, pt, ux, uz, vx, vz, su0, su1, 0.12, 0.96, 0.12, 0.20, adCol);
  }

  // 6 stepped concrete risers with continuous bright-green plastic seats facing SW pitch (+v)
  const tiers = 6;
  const sections = [[1.2, 16.5], [18.2, 34.5], [36.2, 53.5], [55.2, 71.5], [73.2, L - 1.2]];
  for (let t = 0; t < tiers; t++) {
    const vBack = -8.45 + t * 1.34;
    const vFront = vBack + 1.34;
    const yTier = 4.15 - t * 0.50;
    addGrandstandBox(builder, pt, ux, uz, vx, vz, 0.55, L - 0.55, gMin, yTier, vBack, vFront, CONCRETE);
    for (const [s0, s1] of sections) {
      addGrandstandBox(builder, pt, ux, uz, vx, vz, s0, s1, yTier, yTier + 0.34, vBack + 0.22, vBack + 0.66, SEAT_GREEN);
    }
  }

  // 15 rhythmic steel canopy posts & rafters supporting sloped silver canopy roof
  const posts = 14;
  for (let k = 0; k <= posts; k++) {
    const uc = 0.7 + ((L - 1.4) * k) / posts;
    addGrandstandBox(builder, pt, ux, uz, vx, vz, uc - 0.11, uc + 0.11, 4.15, 5.45, -8.70, -8.42, STEEL);
    addGrandstandBox(builder, pt, ux, uz, vx, vz, uc - 0.09, uc + 0.09, 1.05, 6.25, -0.55, -0.32, STEEL);
  }
  // Sloped cantilevered silver-grey metal canopy roof (5.45 m rear -> 6.45 m front)
  const rt0 = pt(-0.3, 5.45, -9.2), rt1 = pt(L + 0.3, 5.45, -9.2);
  const rt2 = pt(L + 0.3, 6.45, 0.9), rt3 = pt(-0.3, 6.45, 0.9);
  builder.addQuad('roofFlatWhite', rt0, rt1, rt2, rt3, [0, 0], [L / 4, 0], [L / 4, 3], [0, 3], [0, 1, 0], ROOF_SILVER, true);
  const rb0 = pt(-0.3, 5.24, -9.2), rb1 = pt(L + 0.3, 5.24, -9.2);
  const rb2 = pt(L + 0.3, 6.24, 0.9), rb3 = pt(-0.3, 6.24, 0.9);
  builder.addQuad('plasterClean', rb3, rb2, rb1, rb0, [0, 0], [1, 0], [1, 1], [0, 1], [0, -1, 0], STEEL, true);
  builder.addQuad('plasterClean', rb3, rb2, rt2, rt3, [0, 0], [1, 0], [1, 1], [0, 1], [vx, 0, vz], WHITE, true);
  return true;
}

// #3071: Mlynská (súp. č. 5046) — Open concrete bulk-material storage bunkers
// (sklad sypkého materiálu: concrete floor slab, rear & side retaining walls,
// 4 internal divider walls forming 5 open bays facing the yard, and aggregate/sand mounds).
function renderBulkBunker3071(b, builder, base, dem) {
  const pts = b.p;
  if (!pts || pts.length < 4) return false;
  // Longest edge defines the bay row axis u; perpendicular is bay depth v
  let bestLen = 0, bestI = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % pts.length];
    const l = Math.hypot(x1 - x0, z1 - z0);
    if (l > bestLen) { bestLen = l; bestI = i; }
  }
  const [x0, z0] = pts[bestI], [x1, z1] = pts[(bestI + 1) % pts.length];
  // Orient open bays facing north/northwest toward Mlynská yard (rear wall on south side v=D)
  const midZ = 0.5 * (z0 + z1);
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  // Pick whichever long edge is on the north side (smaller z) as open front v = 0
  let fx0 = x0, fz0 = z0, fx1 = x1, fz1 = z1;
  if (midZ > cz) {
    const opp = (bestI + 2) % pts.length;
    [fx0, fz0] = pts[opp];
    [fx1, fz1] = pts[(opp + 1) % pts.length];
  }
  const fLen = Math.hypot(fx1 - fx0, fz1 - fz0) || bestLen;
  const uxf = (fx1 - fx0) / fLen, uzf = (fz1 - fz0) / fLen;
  let vx = -uzf, vz = uxf;
  if ((cx - fx0) * vx + (cz - fz0) * vz < 0) { vx = -vx; vz = -vz; }
  // Measure extent along v
  let maxV = 0;
  for (const [px, pz] of pts) {
    const pv = (px - fx0) * vx + (pz - fz0) * vz;
    if (pv > maxV) maxV = pv;
  }
  const L = fLen, D = Math.max(8, maxV);
  const pt = (u, y, v) => [fx0 + uxf * u + vx * v, base + y, fz0 + uzf * u + vz * v];
  const ux = uxf, uz = uzf;
  const gMin = Math.min(...pts.map(([px, pz]) => dem.heightAt(px, pz))) - base - 0.5;

  const CONC = col('#8f918e');
  const CONC_DARK = col('#6e706d');
  const SLAB = col('#7a7c79');
  const PILES = [col('#9e9584'), col('#b8a57a'), col('#7e7b74'), col('#a89b86'), col('#8a8478')];
  const wallH = 3.15, wallT = 0.45;

  // Concrete base apron across entire footprint
  addGrandstandBox(builder, pt, ux, uz, vx, vz, 0, L, gMin, 0.16, 0, D, SLAB);
  // Rear retaining wall along v = D (back toward Dukel. hrdinov, open toward yard v = 0)
  addGrandstandBox(builder, pt, ux, uz, vx, vz, 0, L, gMin, wallH, D - wallT, D, CONC);
  addGrandstandBox(builder, pt, ux, uz, vx, vz, 0, L, wallH, wallH + 0.12, D - wallT - 0.06, D + 0.06, CONC_DARK);
  // 6 vertical concrete bay walls (2 outer ends + 4 interior dividers = 5 open bulk bays)
  const nBays = 5;
  for (let k = 0; k <= nBays; k++) {
    const uc = (k / nBays) * (L - wallT);
    addGrandstandBox(builder, pt, ux, uz, vx, vz, uc, uc + wallT, gMin, wallH, 0.6, D - wallT, CONC);
    addGrandstandBox(builder, pt, ux, uz, vx, vz, uc - 0.04, uc + wallT + 0.04, wallH, wallH + 0.10, 0.55, D - wallT, CONC_DARK);
  }
  // Conical / pyramidal gravel & sand mounds inside each open bay
  const bayW = (L - wallT) / nBays;
  for (let k = 0; k < nBays; k++) {
    const u0 = k * bayW + wallT + 0.35;
    const u1 = (k + 1) * bayW - 0.35;
    const um = 0.5 * (u0 + u1);
    const vBack = D - wallT - 0.35;
    const vFront = 2.6 + (k % 2) * 1.4;
    const vm = 0.5 * (vFront + vBack) + 1.2;
    const hPeak = 2.15 + (k % 3) * 0.32;
    const pCol = PILES[k % PILES.length];
    const pFL = pt(u0, 0.15, vFront), pFR = pt(u1, 0.15, vFront);
    const pBR = pt(u1, 0.15, vBack), pBL = pt(u0, 0.15, vBack);
    const apex = pt(um, hPeak, vm);
    builder.addTri('plasterClean', pFL, pFR, apex, [0, 0], [1, 0], [0.5, 1], [0, 0.7, -0.7], pCol, true);
    builder.addTri('plasterClean', pFR, pBR, apex, [0, 0], [1, 0], [0.5, 1], [0.7, 0.7, 0], pCol, true);
    builder.addTri('plasterClean', pBR, pBL, apex, [0, 0], [1, 0], [0.5, 1], [0, 0.7, 0.7], pCol, true);
    builder.addTri('plasterClean', pBL, pFL, apex, [0, 0], [1, 0], [0.5, 1], [-0.7, 0.7, 0], pCol, true);
  }
  return true;
}

// #2312: Sídlisko Rimava shopping pavilion / COOP Jednota Potraviny (30.5 m x 30.5 m)
// Verified directly against SRF1 (7,352 pts on e=2, 4,276 pts on e=5):
// blue-grey cantilevered fascia canopy, full-width recessed dark-glazed shopfront windows,
// crimson-red supermarket entrance portal & level concrete shopping apron bridging the grade.
function renderRimavaShop2312(b, builder, base, dem, triangulateEarcut) {
  const pts = b.p;
  const h = b.h || 4.95;
  const yTop = base + h;
  const FASCIA = col('#627286');
  const SOFFIT = col('#8994a0');
  const WALL = col('#d8dbe0');
  const RED_SHOP = col('#b81d2b');
  const WHITE = col('#f1f3f5');
  const FRAME = col('#2b3139');
  const APRON = col('#a2a5aa');
  const PLINTH = col('#6e7278');

  for (let i = 0; i < pts.length; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % pts.length];
    const len = Math.hypot(x1 - x0, z1 - z0);
    if (len < 0.25) continue;
    const g0 = Math.min(dem.heightAt(x0, z0), dem.heightAt(x1, z1)) - 0.85;
    const f = edgeHelper(builder, x0, z0, x1, z1, base, g0);
    const isMainFront = i === 2 || i === 5;
    const isGlazedSide = isMainFront || len >= 10.0;

    // Ground plinth / retaining skirt + level paved customer apron on street faces
    f.quad('plasterClean', 0, len, g0, base + 0.22, 0, PLINTH);
    if (isMainFront) {
      const aD = 2.6;
      const gApron = Math.min(dem.heightAt(x0 + f.n[0] * aD, z0 + f.n[2] * aD), dem.heightAt(x1 + f.n[0] * aD, z1 + f.n[2] * aD)) - 0.55;
      builder.addQuad('sidewalk', f.at(0, base + 0.04, 0), f.at(len, base + 0.04, 0), f.at(len, base + 0.04, aD), f.at(0, base + 0.04, aD), [0, 0], [len / 3, 0], [len / 3, 1], [0, 1], [0, 1, 0], APRON);
      builder.addQuad('plasterClean', f.at(0, gApron, aD), f.at(len, gApron, aD), f.at(len, base + 0.04, aD), f.at(0, base + 0.04, aD), [0, 0], [len / 3, 0], [len / 3, 0.5], [0, 0.5], f.n, PLINTH);
    }

    // Cantilevered blue-grey upper fascia band (y = base+3.55..yTop) + roof overhang
    const ov = isMainFront ? 1.45 : 0.45;
    f.quad('plasterClean', -0.05, len + 0.05, base + 3.55, yTop, ov, FASCIA);
    f.quad('plasterClean', -0.05, len + 0.05, yTop - 0.14, yTop, ov + 0.04, FRAME);
    builder.addQuad('plasterClean', f.at(0, base + 3.55, 0), f.at(len, base + 3.55, 0), f.at(len, base + 3.55, ov), f.at(0, base + 3.55, ov), [0, 0], [len / 3, 0], [len / 3, 0.5], [0, 0.5], [0, -1, 0], SOFFIT);
    builder.addQuad('roofBitumen', f.at(0, yTop, 0), f.at(len, yTop, 0), f.at(len, yTop, ov), f.at(0, yTop, ov), [0, 0], [len / 3, 0], [len / 3, 0.5], [0, 0.5], [0, 1, 0]);

    if (!isGlazedSide) {
      f.quad('plasterClean', 0, len, base + 0.22, base + 3.55, 0, WALL);
      continue;
    }

    // Full-width recessed supermarket shopfront glazing + dark aluminum mullions
    const pad = 0.85;
    f.quad('plasterClean', 0, pad, base + 0.22, base + 3.55, 0, WALL);
    f.quad('plasterClean', len - pad, len, base + 0.22, base + 3.55, 0, WALL);
    f.quad('plasterClean', pad, len - pad, base + 0.22, base + 0.52, -0.04, PLINTH);
    f.quad('shopGlass', pad, len - pad, base + 0.52, base + 3.25, -0.10);
    f.quad('plasterClean', pad, len - pad, base + 3.25, base + 3.55, 0, WALL);

    const nBays = Math.max(3, Math.round((len - 2 * pad) / 2.2));
    for (let k = 0; k <= nBays; k++) {
      const u = pad + ((len - 2 * pad) * k) / nBays;
      f.quad('plasterClean', u - 0.055, u + 0.055, base + 0.22, base + 3.55, -0.03, FRAME);
    }
    f.quad('plasterClean', pad, len - pad, base + 2.55, base + 2.63, -0.02, FRAME);

    // Crimson-red & white supermarket entrance portal & canopy columns on main street face e=2 (SRF1)
    if (i === 2 && len > 25) {
      const eL = 17.5, eR = 26.8;
      f.quad('plasterClean', eL, eR, base + 3.58, yTop - 0.16, ov + 0.06, RED_SHOP);
      f.quad('plasterClean', eL + 0.8, eR - 0.8, base + 4.02, base + 4.46, ov + 0.085, WHITE);
      // Wide automatic sliding glass entrance doors centered under the red fascia
      const dL = 20.6, dR = 23.7;
      f.quad('plasterClean', dL - 0.12, dR + 0.12, base + 0.06, base + 2.75, 0.02, FRAME);
      f.quad('shopGlass', dL, dR, base + 0.12, base + 2.62, 0.04);
      f.quad('plasterClean', (dL + dR) * 0.5 - 0.04, (dL + dR) * 0.5 + 0.04, base + 0.12, base + 2.62, 0.055, FRAME);
      // Steel columns supporting the 1.45 m front arcade overhang
      for (const pu of [2.5, 9.5, 16.5, 27.5]) {
        f.quad('plasterClean', pu - 0.14, pu + 0.14, base + 0.04, base + 3.55, ov - 0.12, FRAME);
      }
    }
  }
  flatRoof(builder, pts, yTop, triangulateEarcut, 'roofBitumen');
  return true;
}

function ensureSignMat2458(mats, key, drawFn, w = 512, h = 128) {
  if (!mats || typeof document === 'undefined') return null;
  if (mats[key]) return key;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d');
  drawFn(ctx, w, h);
  const map = new CanvasTexture(cv);
  map.colorSpace = SRGBColorSpace;
  mats[key] = new MeshStandardMaterial({ map, roughness: 0.38 });
  return key;
}

// #2469: VÚB Banka 1-storey flat-roof SE banking annex (Francisciho 628/1)
// Verified on 2024 orthophoto: shares continuous flat grey bitumen roof with #2468 (NO pitched cottage roof!).
function renderVubAnnex2469(b, builder, base, dem, triangulateEarcut) {
  const pts = b.p;
  const h = b.h || 4.45;
  const yTop = base + h;
  const WALL = col('#e8e4da');
  const STONE = col('#5e6268');
  const VUB_ORANGE = col('#d96820');
  const VUB_NAVY = col('#1e3a5f');
  const COPING = col('#32373f');
  const FRAME = col('#dce0e4');

  for (let i = 0; i < pts.length; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % pts.length];
    const len = Math.hypot(x1 - x0, z1 - z0);
    if (len < 0.25) continue;
    const g0 = Math.min(dem.heightAt(x0, z0), dem.heightAt(x1, z1)) - 0.5;
    const f = edgeHelper(builder, x0, z0, x1, z1, base, g0);

    // Granite plinth + clean light stucco fascia + anthracite parapet coping
    f.quad('plasterClean', 0, len, g0, base + 0.42, 0, STONE);
    f.quad('plasterClean', 0, len, base + 0.42, yTop, 0, WALL);
    f.quad('plasterClean', 0, len, yTop - 0.26, yTop, 0.04, COPING);

    const isParty = Boolean(b.f?.[i] & 1);
    if (isParty || len < 3.0) continue;

    const pad = Math.min(0.85, len * 0.10);
    // Modern bank glazing + VÚB corporate navy & orange fascia trim
    f.quad('shopGlass', pad, len - pad, base + 0.45, base + 2.98, 0.016);
    f.quad('plasterClean', pad, len - pad, base + 2.98, base + 3.28, 0.036, VUB_NAVY);
    f.quad('plasterClean', pad, len - pad, base + 3.28, base + 3.42, 0.042, VUB_ORANGE);
    const nBays = Math.max(2, Math.round((len - 2 * pad) / 2.2));
    for (let k = 0; k <= nBays; k++) {
      const u = pad + ((len - 2 * pad) * k) / nBays;
      f.quad('trimWhite', u - 0.05, u + 0.05, base + 0.45, base + 2.98, 0.03, FRAME);
    }
    f.quad('trimWhite', pad, len - pad, base + 2.38, base + 2.44, 0.03, FRAME);
  }
  flatRoof(builder, pts, yTop, triangulateEarcut, 'roofBitumen');
  return true;
}

// #2458: Francisciho 629/3 — Slovenská sporiteľňa / RS Clinic / NN Slovensko
// Verified from ground photo (slsp_629_zbox.jpg), 2024 orthophoto & 2026 SRF1 LiDAR (p98=9.52 m):
//  1) Lower 5.35 m modern bank & commercial hall with continuous aluminum curtain-wall glazing,
//     smooth silver-grey Alucobond fascia parapet, entrance canopy, and SLSP / RS Clinic signage.
//  2) Upper stepped 9.45 m bright-white clinic/office block + signature NW corner accent tower
//     with dark anthracite + crimson-red + light-silver geometric cladding panels.
//  3) Real low NW concrete wheelchair access ramp (u=29.3..39.2) with silver tubular steel railing
//     and red/white Packeta Z-BOX parcel locker beside the sidewalk (NOT an extruded 2-storey wall!).
function renderSlspClinic2458(b, builder, base, dem, mats) {
  const pts = b.p;
  if (pts.length < 19) return false;
  const p18 = pts[18], p0 = pts[0];
  const L18 = Math.hypot(p0[0] - p18[0], p0[1] - p18[1]) || 1;
  // +u runs SE -> NW (-1.95..30.66 m); +v runs NE -> SW toward Francisciho (0..30.91 m)
  const ux = (p0[0] - p18[0]) / L18, uz = (p0[1] - p18[1]) / L18;
  const vx = uz, vz = -ux;
  const ox = p18[0], oz = p18[1];
  const pt = (u, y, v) => [ox + ux * u + vx * v, y, oz + uz * u + vz * v];

  const nPosV = [vx, 0, vz];    // SW Francisciho street-facing normal
  const nNegV = [-vx, 0, -vz];  // NE rear courtyard normal
  const nPosU = [ux, 0, uz];    // NW VÚB / ramp-facing normal
  const nNegU = [-ux, 0, -uz];  // SE Kuzmányho-facing normal
  const nUp = [0, 1, 0];
  const nDown = [0, -1, 0];

  // Exact right-hand outward-normal box in local (u, y, v) frame
  function addBox(u0, u1, y0, y1, v0, v1, tint, mat = 'plasterClean') {
    if (u1 <= u0 || y1 <= y0 || v1 <= v0) return;
    const uw = Math.max(0.2, (u1 - u0) / 3), vw = Math.max(0.2, (v1 - v0) / 3), hw = Math.max(0.2, (y1 - y0) / 3);
    // +v (SW): left is +u, right is -u -> u1 -> u0
    builder.addQuad(mat, pt(u1, y0, v1), pt(u0, y0, v1), pt(u0, y1, v1), pt(u1, y1, v1), [0, 0], [uw, 0], [uw, hw], [0, hw], nPosV, tint);
    // -v (NE): u0 -> u1
    builder.addQuad(mat, pt(u0, y0, v0), pt(u1, y0, v0), pt(u1, y1, v0), pt(u0, y1, v0), [0, 0], [uw, 0], [uw, hw], [0, hw], nNegV, tint);
    // +u (NW): left is -v, right is +v -> v0 -> v1
    builder.addQuad(mat, pt(u1, y0, v0), pt(u1, y0, v1), pt(u1, y1, v1), pt(u1, y1, v0), [0, 0], [vw, 0], [vw, hw], [0, hw], nPosU, tint);
    // -u (SE): left is +v, right is -v -> v1 -> v0
    builder.addQuad(mat, pt(u0, y0, v1), pt(u0, y0, v0), pt(u0, y1, v0), pt(u0, y1, v1), [0, 0], [vw, 0], [vw, hw], [0, hw], nNegU, tint);
    // +y (top): (+v) x (+u) = +y
    builder.addQuad(mat, pt(u0, y1, v0), pt(u0, y1, v1), pt(u1, y1, v1), pt(u1, y1, v0), [0, 0], [vw, 0], [vw, uw], [0, uw], nUp, tint);
    // -y (bottom)
    builder.addQuad(mat, pt(u0, y0, v0), pt(u1, y0, v0), pt(u1, y0, v1), pt(u0, y0, v1), [0, 0], [uw, 0], [uw, vw], [0, vw], nDown, tint);
  }

  const PLINTH = col('#3b4048');
  const ALU_SILVER = col('#c6ccd2');
  const ALU_LIGHT = col('#dce0e5');
  const WHITE = col('#eff1f3');
  const ANTHRACITE = col('#343942');
  const COPING = col('#262b32');
  const CRIMSON = col('#b43238');
  const MULLION = col('#d8dde2');
  const SLSP_BLUE = col('#0065b3');
  const CONCRETE = col('#9ea3a8');
  const RAIL_WHITE = col('#e8ecf0');
  const PACKETA_RED = col('#c81d25');

  const gMin = b.y0 - 0.55;
  const h1 = 5.35;           // Lower banking hall parapet height
  const h2 = b.h || 9.45;    // Upper stepped clinic/office height (SRF1 p98 = 9.52 m)
  const y1 = base + h1;
  const y2 = base + h2;

  const U0 = -1.95, U1 = 30.60;
  const V0 = 0.0, V1 = 30.70;

  // 1) LOWER BANKING & COMMERCIAL HALL (5.35 m)
  addBox(U0, U1, gMin, base + 0.40, V0, V1, PLINTH);
  addBox(U0, U1, base + 0.40, base + 3.92, V0, V1, ALU_LIGHT);
  // Smooth silver-grey Alucobond fascia parapet + slim anthracite coping (exact match to slsp_629_zbox.jpg)
  addBox(U0 - 0.06, U1 + 0.06, base + 3.92, y1 - 0.16, V0 - 0.06, V1 + 0.06, ALU_SILVER);
  addBox(U0 - 0.09, U1 + 0.09, y1 - 0.16, y1, V0 - 0.09, V1 + 0.09, COPING);
  // Bitumen terrace roof deck at y1
  builder.addQuad('roofBitumen', pt(U0, y1 + 0.02, V0), pt(U0, y1 + 0.02, V1), pt(U1, y1 + 0.02, V1), pt(U1, y1 + 0.02, V0),
    [0, 0], [6, 0], [6, 6], [0, 6], nUp);

  // SW Francisciho street front (+v = V1): full-height continuous aluminum curtain-wall glazing + recessed bank portal
  const swGlassU0 = U0 + 1.1, swGlassU1 = U1 - 1.1;
  builder.addQuad('shopGlass',
    pt(swGlassU1, base + 0.42, V1 + 0.02), pt(swGlassU0, base + 0.42, V1 + 0.02),
    pt(swGlassU0, base + 3.88, V1 + 0.02), pt(swGlassU1, base + 3.88, V1 + 0.02),
    [0, 0], [10, 0], [10, 1.4], [0, 1.4], nPosV);
  const swBays = 16;
  for (let k = 0; k <= swBays; k++) {
    const mu = swGlassU0 + (swGlassU1 - swGlassU0) * k / swBays;
    addBox(mu - 0.045, mu + 0.045, base + 0.42, base + 3.90, V1, V1 + 0.09, MULLION);
  }
  // Horizontal transom bar + sill trim
  addBox(swGlassU0, swGlassU1, base + 2.68, base + 2.76, V1, V1 + 0.09, MULLION);
  addBox(swGlassU0, swGlassU1, base + 0.36, base + 0.45, V1, V1 + 0.10, ANTHRACITE);
  // Cantilevered dark-metal entrance canopy + double glass bank sliding door handles near center-NW (u=19.0..24.6)
  addBox(18.6, 25.0, base + 3.30, base + 3.48, V1, V1 + 1.25, ANTHRACITE);
  addBox(21.62, 21.68, base + 0.90, base + 1.60, V1 + 0.06, V1 + 0.14, RAIL_WHITE);
  addBox(21.92, 21.98, base + 0.90, base + 1.60, V1 + 0.06, V1 + 0.14, RAIL_WHITE);
  // SLSP corporate blue vertical accent pylon beside entrance
  addBox(24.95, 25.35, base + 0.40, base + 3.92, V1, V1 + 0.16, SLSP_BLUE);

  // NW entrance/ramp elevation (+u = U1, directly visible on right of slsp_629_zbox.jpg!):
  // Full-height tall curtain glass bays with crisp silver mullions!
  const nwGlassV0 = 13.5, nwGlassV1 = V1 - 1.2;
  builder.addQuad('shopGlass',
    pt(U1 + 0.02, base + 0.55, nwGlassV0), pt(U1 + 0.02, base + 0.55, nwGlassV1),
    pt(U1 + 0.02, base + 3.88, nwGlassV1), pt(U1 + 0.02, base + 3.88, nwGlassV0),
    [0, 0], [5, 0], [5, 1.4], [0, 1.4], nPosU);
  const nwBays = 9;
  for (let k = 0; k <= nwBays; k++) {
    const mv = nwGlassV0 + (nwGlassV1 - nwGlassV0) * k / nwBays;
    addBox(U1, U1 + 0.09, base + 0.55, base + 3.90, mv - 0.045, mv + 0.045, MULLION);
  }
  addBox(U1, U1 + 0.09, base + 2.68, base + 2.76, nwGlassV0, nwGlassV1, MULLION);

  // SE Kuzmányho elevation (-u = U0): clean modern wide ribbon windows
  const seGlassV0 = 3.5, seGlassV1 = V1 - 2.0;
  builder.addQuad('shopGlass',
    pt(U0 - 0.02, base + 1.05, seGlassV1), pt(U0 - 0.02, base + 1.05, seGlassV0),
    pt(U0 - 0.02, base + 3.35, seGlassV0), pt(U0 - 0.02, base + 3.35, seGlassV1),
    [0, 0], [8, 0], [8, 1], [0, 1], nNegU);
  for (let k = 0; k <= 10; k++) {
    const mv = seGlassV0 + (seGlassV1 - seGlassV0) * k / 10;
    addBox(U0 - 0.08, U0, base + 1.05, base + 3.35, mv - 0.04, mv + 0.04, MULLION);
  }
  addBox(U0 - 0.09, U0, base + 0.98, base + 1.08, seGlassV0, seGlassV1, MULLION);

  // Illuminated fascia signs on SW Francisciho Alucobond parapet (y = base+4.10..5.05)
  const slspMat = ensureSignMat2458(mats, 'slspSign2458', (ctx, w, h) => {
    ctx.fillStyle = '#0065b3';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#e1251b';
    ctx.fillRect(0, h - 12, w, 12);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 40px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SLOVENSKÁ SPORITEĽŇA', w * 0.5, h * 0.46);
  }, 640, 128);
  if (slspMat) {
    // +v face (left=+u, right=-u)
    builder.addQuad(slspMat,
      pt(26.5, base + 4.10, V1 + 0.08), pt(16.5, base + 4.10, V1 + 0.08),
      pt(16.5, base + 5.04, V1 + 0.08), pt(26.5, base + 5.04, V1 + 0.08),
      [0, 0], [1, 0], [1, 1], [0, 1], nPosV);
  }
  const clinicMat = ensureSignMat2458(mats, 'rsClinicSign2458', (ctx, w, h) => {
    ctx.fillStyle = '#f4f6f8';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#0f766e';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = '#0f4c5c';
    ctx.font = '700 44px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('RS CLINIC  •  NN', w * 0.5, h * 0.52);
  }, 512, 128);
  if (clinicMat) {
    builder.addQuad(clinicMat,
      pt(12.2, base + 4.14, V1 + 0.08), pt(4.2, base + 4.14, V1 + 0.08),
      pt(4.2, base + 5.00, V1 + 0.08), pt(12.2, base + 5.00, V1 + 0.08),
      [0, 0], [1, 0], [1, 1], [0, 1], nPosV);
  }

  // 2) UPPER STEPPED WHITE CLINIC / OFFICE BLOCK (y = 5.35..9.45 m, matching SRF1 p98=9.52 m)
  const uU0 = 0.2, uU1 = 28.6, uV0 = 0.2, uV1 = 21.8;
  addBox(uU0, uU1, y1 - 0.05, y2 - 0.22, uV0, uV1, WHITE);
  addBox(uU0 - 0.06, uU1 + 0.06, y2 - 0.22, y2, uV0 - 0.06, uV1 + 0.06, COPING);
  builder.addQuad('roofBitumen', pt(uU0, y2 + 0.02, uV0), pt(uU0, y2 + 0.02, uV1), pt(uU1, y2 + 0.02, uV1), pt(uU1, y2 + 0.02, uV0),
    [0, 0], [5, 0], [5, 4], [0, 4], nUp);

  // Upper floor continuous modern ribbon windows on SW (Francisciho), SE, and NE faces
  const uwY0 = base + 6.30, uwY1 = base + 8.15;
  // SW ribbon window (u = 1.6..21.5, leaving room for NW corner accent tower!)
  builder.addQuad('shopGlass',
    pt(21.4, uwY0, uV1 + 0.02), pt(1.6, uwY0, uV1 + 0.02),
    pt(1.6, uwY1, uV1 + 0.02), pt(21.4, uwY1, uV1 + 0.02),
    [0, 0], [8, 0], [8, 1], [0, 1], nPosV);
  for (let k = 0; k <= 10; k++) {
    const mu = 1.6 + (21.4 - 1.6) * k / 10;
    addBox(mu - 0.04, mu + 0.04, uwY0, uwY1, uV1, uV1 + 0.08, ANTHRACITE);
  }
  addBox(1.5, 21.5, uwY0 - 0.06, uwY0 + 0.02, uV1, uV1 + 0.10, MULLION);
  addBox(1.5, 21.5, uwY1 - 0.02, uwY1 + 0.06, uV1, uV1 + 0.08, ANTHRACITE);

  // SE upper ribbon window
  builder.addQuad('shopGlass',
    pt(uU0 - 0.02, uwY0, uV1 - 1.6), pt(uU0 - 0.02, uwY0, uV0 + 1.6),
    pt(uU0 - 0.02, uwY1, uV0 + 1.6), pt(uU0 - 0.02, uwY1, uV1 - 1.6),
    [0, 0], [7, 0], [7, 1], [0, 1], nNegU);
  for (let k = 0; k <= 8; k++) {
    const mv = (uV0 + 1.6) + (uV1 - uV0 - 3.2) * k / 8;
    addBox(uU0 - 0.08, uU0, uwY0, uwY1, mv - 0.04, mv + 0.04, ANTHRACITE);
  }

  // NE courtyard upper ribbon window (matches SRF1 scan wall!)
  builder.addQuad('shopGlass',
    pt(1.8, uwY0, uV0 - 0.02), pt(26.8, uwY0, uV0 - 0.02),
    pt(26.8, uwY1, uV0 - 0.02), pt(1.8, uwY1, uV0 - 0.02),
    [0, 0], [9, 0], [9, 1], [0, 1], nNegV);
  for (let k = 0; k <= 10; k++) {
    const mu = 1.8 + (26.8 - 1.8) * k / 10;
    addBox(mu - 0.04, mu + 0.04, uwY0, uwY1, uV0 - 0.08, uV0, ANTHRACITE);
  }

  // 2B) Signature NW Corner Accent Tower (exact match to slsp_629_zbox.jpg background upper volume!)
  // Geometric dark-anthracite + crimson-red + light-silver facade panels rising to y2 + 0.45 m
  const tU0 = 22.4, tU1 = 29.0, tV0 = 14.0, tV1 = 22.3;
  const yTower = y2 + 0.42;
  addBox(tU0, tU1, y1 - 0.05, yTower - 0.16, tV0, tV1, ANTHRACITE);
  addBox(tU0 - 0.06, tU1 + 0.06, yTower - 0.16, yTower, tV0 - 0.06, tV1 + 0.06, COPING);
  // Crimson-red & light-silver geometric accent bands on SW (+v) and NW (+u) faces of corner tower
  addBox(tU0 + 0.15, tU1 - 0.15, base + 7.20, base + 8.05, tV1 - 0.02, tV1 + 0.07, CRIMSON);
  addBox(tU0 + 0.15, tU1 - 0.15, base + 5.75, base + 6.85, tV1 - 0.02, tV1 + 0.06, ALU_SILVER);
  addBox(tU1 - 0.02, tU1 + 0.07, base + 7.20, base + 8.05, tV0 + 0.20, tV1 - 0.20, CRIMSON);
  addBox(tU1 - 0.02, tU1 + 0.06, base + 5.75, base + 6.85, tV0 + 0.20, tV1 - 0.20, ALU_SILVER);
  // Tall vertical staircase window on SW tower face
  builder.addQuad('shopGlass',
    pt(tU0 + 2.6, base + 5.55, tV1 + 0.09), pt(tU0 + 0.8, base + 5.55, tV1 + 0.09),
    pt(tU0 + 0.8, base + 9.10, tV1 + 0.09), pt(tU0 + 2.6, base + 9.10, tV1 + 0.09),
    [0, 0], [1, 0], [1, 2], [0, 2], nPosV);

  // 3) LOW NW CONCRETE WHEELCHAIR ACCESS RAMP (u = 29.8..39.4, v = 24.6..27.6) + HANDRAIL + PACKETA Z-BOX
  const nRampSegs = 6;
  const rU0 = 30.2, rU1 = 39.2, rV0 = 24.8, rV1 = 27.6;
  for (let s = 0; s < nRampSegs; s++) {
    const a = rU0 + (rU1 - rU0) * s / nRampSegs;
    const c = rU0 + (rU1 - rU0) * (s + 1) / nRampSegs;
    const hDeck = 0.92 * (1 - (s + 0.5) / nRampSegs) + 0.08;
    addBox(a, c, gMin, base + hDeck, rV0, rV1, CONCRETE);
    // Tubular white/silver safety handrail posts + top rail along outer SW ramp edge
    const midU = (a + c) * 0.5;
    addBox(midU - 0.03, midU + 0.03, base + hDeck, base + hDeck + 0.95, rV1 - 0.14, rV1 - 0.08, RAIL_WHITE);
    addBox(a, c, base + hDeck + 0.88, base + hDeck + 0.95, rV1 - 0.15, rV1 - 0.07, RAIL_WHITE);
  }
  // Red/white Packeta Z-BOX parcel locker standing cleanly beside the ramp (slsp_629_zbox.jpg!)
  const zU0 = 32.2, zU1 = 35.8, zV0 = 28.4, zV1 = 29.15;
  const zY0 = dem.heightAt(...pt(34.0, 0, 28.8).filter((_, idx) => idx !== 1));
  addBox(zU0, zU1, zY0 - 0.15, zY0 + 0.18, zV0, zV1, CONCRETE);
  addBox(zU0, zU1, zY0 + 0.18, zY0 + 2.18, zV0, zV1, ALU_SILVER);
  const zboxMat = ensureSignMat2458(mats, 'packetaZbox2458', (ctx, w, h) => {
    ctx.fillStyle = '#c81d25';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.strokeStyle = '#d4d8dc';
    ctx.lineWidth = 2;
    for (let c = 1; c < 6; c++) { ctx.beginPath(); ctx.moveTo(w * c / 6, 12); ctx.lineTo(w * c / 6, h - 12); ctx.stroke(); }
    for (let r = 1; r < 6; r++) { ctx.beginPath(); ctx.moveTo(12, h * r / 6); ctx.lineTo(w - 12, h * r / 6); ctx.stroke(); }
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 48px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Packeta  Z-BOX', w * 0.5, h * 0.28);
  }, 512, 256);
  if (zboxMat) {
    builder.addQuad(zboxMat,
      pt(zU1 - 0.05, zY0 + 0.22, zV1 + 0.02), pt(zU0 + 0.05, zY0 + 0.22, zV1 + 0.02),
      pt(zU0 + 0.05, zY0 + 2.12, zV1 + 0.02), pt(zU1 - 0.05, zY0 + 2.12, zV1 + 0.02),
      [0, 0], [1, 0], [1, 1], [0, 1], nPosV);
  } else {
    addBox(zU0 + 0.04, zU1 - 0.04, zY0 + 0.22, zY0 + 2.12, zV1, zV1 + 0.03, PACKETA_RED);
  }
  return true;
}

export function renderCivicFix90(b, builder, base, dem, colliderGrid, triangulateEarcut, mats = null) {
  if (!b.civicFix90 || !b.p?.length) return false;
  if (b.i === 2458) {
    // Keep collider strictly on the main building volume (exclude the narrow NW wheelchair ramp tail)
    const p18 = b.p[18], p0 = b.p[0];
    const L18 = Math.hypot(p0[0] - p18[0], p0[1] - p18[1]) || 1;
    const ux = (p0[0] - p18[0]) / L18, uz = (p0[1] - p18[1]) / L18;
    const vx = uz, vz = -ux;
    const pt2 = (u, v) => [p18[0] + ux * u + vx * v, p18[1] + uz * u + vz * v];
    colliderGrid.addPolygon([pt2(-1.95, 0), pt2(30.6, 0), pt2(30.6, 30.7), pt2(-1.95, 30.7)]);
  } else {
    colliderGrid.addPolygon(b.p);
  }
  switch (b.i) {
    case 841:  return renderStadiumGrandstand841(b, builder, base, dem);
    case 846:  return renderStadiumGrandstand846(b, builder, base, dem);
    case 2008: return renderPavilion2008(b, builder, base, dem, triangulateEarcut);
    case 2312: return renderRimavaShop2312(b, builder, base, dem, triangulateEarcut);
    case 2424: return renderKinoOrbis2424(b, builder, base, dem, triangulateEarcut);
    case 2423: return renderVszp2423(b, builder, base, dem, triangulateEarcut);
    case 2425: return renderDanovyUrad2425(b, builder, base, dem, triangulateEarcut);
    case 2458: return renderSlspClinic2458(b, builder, base, dem, mats);
    case 2468: return renderVubBank2468(b, builder, base, dem, triangulateEarcut);
    case 2469: return renderVubAnnex2469(b, builder, base, dem, triangulateEarcut);
    case 5660: return renderSibenicny5660(b, builder, base, dem, triangulateEarcut);
    case 3071: return renderBulkBunker3071(b, builder, base, dem);

    case 487:  return renderVcelinecHut487(b, builder, base, dem);
    default: return false;
  }
}
