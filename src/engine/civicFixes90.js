import { Color } from 'three';

// Architectural field-verified renderers (v42.46) grounded in SRF1 point clouds,
// ZBGIS heights, and ground photography:
// - #2008: 2-storey white modernist shopping pavilion beside Hotel Zlatý býk
// - #2424: Kino Orbis (Francisciho 752) — warm fluted ochre upper fascia & glazed cinema lobby
// - #2423: Všeobecná zdravotná poisťovňa (Francisciho 11) — 4-storey (14.65 m) stone-grey office block
// - #2425: Daňový úrad (Francisciho 9) — 2-storey light-stone civic administrative building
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

// #2425: Daňový úrad (Francisciho 9) — verified 1:1 against real photo
// (wm_Rimavská_Sobota_-_Francisciho_9_-a.jpg): 3-storey yellow-ochre ceramic tile
// building (10.6 m), 2 continuous upper bands of paired white windows separated by
// dark-brown piers, flat projecting ochre canopy, wide terracotta-pink entrance steps.
function renderDanovyUrad2425(b, builder, base, dem, triangulateEarcut) {
  const pts = b.p;
  const h = b.h || 10.6;
  const yTop = base + h;
  const OCHRE_TILE = col('#c8b37e');
  const OCHRE_SHADE = col('#b29b67');
  const DARK_PIER = col('#584739');
  const STEP_TERRACOTTA = col('#bd8476');
  const COPING = col('#4a4640');
  const WHITE_FRAME = col('#f2f4f6');

  const upperRows = [
    [4.20, 5.85],
    [7.25, 8.95],
  ];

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

    // Ground floor: projecting flat ochre entrance canopy, wide terracotta steps & white-framed glass lobby
    if (len > 14) {
      const c0 = pad + 1.2, c1 = len - pad - 1.2;
      f.quad('plasterClean', c0, c1, base + 2.95, base + 3.55, 1.35, OCHRE_TILE);
      f.quad('plasterClean', c0, c1, base + 3.50, base + 3.58, 1.37, COPING);
      builder.addQuad(
        'plasterClean',
        f.at(c0, base + 2.95, 0), f.at(c1, base + 2.95, 0),
        f.at(c1, base + 2.95, 1.35), f.at(c0, base + 2.95, 1.35),
        [0, 0], [1, 0], [1, 1], [0, 1], [0, -1, 0], OCHRE_SHADE
      );
      // Wide terracotta-pink concrete entrance steps
      f.quad('plasterClean', c0, c1, g0, base + 0.45, 0.95, STEP_TERRACOTTA);
      f.quad('plasterClean', c0, c1, g0, base + 0.24, 1.55, STEP_TERRACOTTA);
      // Glazed left lobby doors & right ground-floor window bay
      const mid = (c0 + c1) * 0.5;
      f.quad('shopGlass', c0 + 0.4, mid - 1.4, base + 0.45, base + 2.92, 0.015);
      for (let d = 0; d <= 4; d++) {
        const u = c0 + 0.4 + ((mid - 1.8 - c0) * d) / 4;
        f.quad('trimWhite', u - 0.05, u + 0.05, base + 0.45, base + 2.92, 0.03, WHITE_FRAME);
      }
      f.quad('shopGlass', mid + 1.4, c1 - 0.4, base + 0.95, base + 2.85, 0.015);
      f.quad('trimWhite', mid + 1.4, c1 - 0.4, base + 0.95, base + 1.03, 0.03, WHITE_FRAME);
      f.quad('trimWhite', mid + 1.4, c1 - 0.4, base + 2.78, base + 2.86, 0.03, WHITE_FRAME);
      for (let m = 0; m <= 3; m++) {
        const um = mid + 1.4 + ((c1 - 1.8 - mid) * m) / 3;
        f.quad('trimWhite', um - 0.04, um + 0.04, base + 0.95, base + 2.85, 0.03, WHITE_FRAME);
      }
      // Two official flagpoles mounted above entrance canopy (Slovak tricolor + EU blue, wm_Francisciho_9_-a.jpg)
      const POLE_METAL = col('#9ca3af');
      const FLAG_BLUE = col('#1e40af');
      const FLAG_RED = col('#c81e1e');
      const uSK = c0 + 1.8, uEU = c0 + 3.2;
      f.quad('plasterClean', uSK - 0.03, uSK + 0.03, base + 3.55, base + 6.15, 1.32, POLE_METAL);
      f.quad('plasterClean', uSK + 0.03, uSK + 0.85, base + 5.75, base + 6.08, 1.34, WHITE_FRAME);
      f.quad('plasterClean', uSK + 0.03, uSK + 0.85, base + 5.42, base + 5.75, 1.34, FLAG_BLUE);
      f.quad('plasterClean', uSK + 0.03, uSK + 0.85, base + 5.10, base + 5.42, 1.34, FLAG_RED);
      f.quad('plasterClean', uEU - 0.03, uEU + 0.03, base + 3.55, base + 6.15, 1.32, POLE_METAL);
      f.quad('plasterClean', uEU + 0.03, uEU + 0.85, base + 5.15, base + 6.05, 1.34, FLAG_BLUE);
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

    if (len < 3.6 || (b.f?.[i] & 1)) continue;
    const pad = Math.min(0.85, len * 0.08);
    // Ground-floor bank glazing + VÚB fascia stripe
    f.quad('shopGlass', pad, len - pad, base + 0.35, base + 2.95, 0.015);
    f.quad('plasterClean', pad, len - pad, base + 2.95, base + 3.24, 0.035, VUB_NAVY);
    f.quad('plasterClean', pad, len - pad, base + 3.24, base + 3.38, 0.04, VUB_ORANGE);
    const gBays = Math.max(2, Math.round((len - 2 * pad) / 2.2));
    for (let k = 0; k <= gBays; k++) {
      const u = pad + ((len - 2 * pad) * k) / gBays;
      f.quad('trimWhite', u - 0.05, u + 0.05, base + 0.35, base + 2.95, 0.03, FRAME);
    }

    // 3 upper administrative storeys with paired crisp windows
    const count = Math.max(2, Math.round((len - 2 * pad) / 2.6));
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

// #4731: Daxnerova 470/2 facing Námestie M. Tompu park (scan photos 4731_0 & 4731_21)
// Cream-white 2-storey historic civic building with framed tall windows & terracotta hip roof.
function renderTompu4731(b, builder, base, dem) {
  const pts = b.p;
  const h = b.h || 8.4;
  const ridge = b.surveyRidge || 11.4;
  const yTop = base + h;
  const yPeak = base + ridge;
  const CREAM = col('#ebe6dc');
  const PLINTH = col('#7c7972');
  const TRIM = col('#f8f6f0');
  const CORNICE = col('#d8d1c4');
  const DOOR_WOOD = col('#4b382c');

  let cx = 0, cz = 0;
  for (const [x, z] of pts) { cx += x; cz += z; }
  cx /= pts.length; cz /= pts.length;

  for (let i = 0; i < pts.length; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % pts.length];
    const len = Math.hypot(x1 - x0, z1 - z0);
    if (len < 0.25) continue;
    const g0 = Math.min(dem.heightAt(x0, z0), dem.heightAt(x1, z1)) - 0.5;
    const f = edgeHelper(builder, x0, z0, x1, z1, base, g0);

    f.quad('plasterClean', 0, len, g0, base + 0.85, 0, PLINTH);
    f.quad('plasterClean', 0, len, base + 0.85, yTop, 0, CREAM);
    f.quad('plasterClean', 0, len, base + 4.15, base + 4.42, 0.035, CORNICE);
    f.quad('plasterClean', 0, len, yTop - 0.30, yTop, 0.06, CORNICE);

    if (len >= 4.2 && !(b.f?.[i] & 1)) {
      const pad = 1.1;
      const count = Math.max(2, Math.round((len - 2 * pad) / 2.75));
      const step = (len - 2 * pad) / count;
      for (let k = 0; k < count; k++) {
        const uc = pad + (k + 0.5) * step;
        const hw = Math.min(0.62, step * 0.26);
        const isPortal = len > 16 && k === Math.floor(count / 2);
        if (isPortal) {
          f.quad('plasterClean', uc - 0.92, uc + 0.92, base + 0.10, base + 3.25, 0.02, DOOR_WOOD);
          f.quad('trimWhite', uc - 1.05, uc + 1.05, base + 3.22, base + 3.40, 0.05, TRIM);
        } else {
          f.quad('shopGlass', uc - hw, uc + hw, base + 1.35, base + 3.35, 0.012);
          f.quad('trimWhite', uc - hw - 0.09, uc + hw + 0.09, base + 3.33, base + 3.45, 0.04, TRIM);
          f.quad('trimWhite', uc - hw - 0.08, uc + hw + 0.08, base + 1.27, base + 1.36, 0.04, TRIM);
        }
        // 2nd storey classic tall framed window
        f.quad('shopGlass', uc - hw, uc + hw, base + 4.95, base + 7.15, 0.012);
        f.quad('trimWhite', uc - hw - 0.09, uc + hw + 0.09, base + 7.13, base + 7.26, 0.04, TRIM);
        f.quad('trimWhite', uc - hw - 0.08, uc + hw + 0.08, base + 4.87, base + 4.96, 0.04, TRIM);
        f.quad('trimWhite', uc - 0.03, uc + 0.03, base + 4.95, base + 7.15, 0.028, TRIM);
      }
    }

    // Crisp terracotta hip roof triangle meeting ridge apex
    const mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
    const nx = mx - cx, nz = mz - cz;
    const nl = Math.hypot(nx, nz) || 1;
    const rn = [nx / nl * 0.45, 0.89, nz / nl * 0.45];
    builder.addTri(
      'roofTerra',
      [x0, yTop, z0], [x1, yTop, z1], [cx, yPeak, cz],
      [0, 0], [len / 3.0, 0], [len / 6.0, 2.2],
      rn
    );
  }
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

// #2075: Kaufland Rimavská Sobota (P. Hostinského 3795/5, scan photos 2075_3 & 2075_6)
// Silver-grey corrugated hypermarket facade, signature red parapet fascia, glazed red main entrance portal.
function renderKaufland2075(b, builder, base, dem, triangulateEarcut) {
  const pts = b.p;
  const h = b.h || 6.8;
  const yTop = base + h;
  const PANEL = col('#cfd3d9');
  const PANEL_RIB = col('#bfc4cc');
  const KAUF_RED = col('#c82420');
  const PLINTH = col('#64686e');
  const FRAME = col('#2b3036');
  const ORANGE_DOOR = col('#d85020');

  for (let i = 0; i < pts.length; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % pts.length];
    const len = Math.hypot(x1 - x0, z1 - z0);
    if (len < 0.25) continue;
    const g0 = Math.min(dem.heightAt(x0, z0), dem.heightAt(x1, z1)) - 0.5;
    const f = edgeHelper(builder, x0, z0, x1, z1, base, g0);

    // Silver-grey industrial cladding + signature Kaufland red parapet frieze
    f.quad('plasterClean', 0, len, g0, base + 0.45, 0, PLINTH);
    f.quad('plasterClean', 0, len, base + 0.45, yTop - 1.05, 0, PANEL);
    f.quad('plasterClean', 0, len, yTop - 1.05, yTop, 0.04, KAUF_RED);
    f.quad('plasterClean', 0, len, yTop - 0.14, yTop, 0.07, FRAME);

    // Subtle vertical cladding seams matching scan photo 2075_6
    const ribs = Math.min(40, Math.floor(len / 2.2));
    for (let r = 1; r < ribs; r++) {
      const u = (len * r) / ribs;
      f.quad('plasterClean', u - 0.03, u + 0.03, base + 0.45, yTop - 1.05, 0.015, PANEL_RIB);
    }

    // Main street/parking front (edge 3 or longest parking-facing edge >= 45 m): red glazed entrance portal
    if ((i === 3 || len > 55) && len >= 20) {
      const uc = len * 0.42;
      const pw = Math.min(18.0, len * 0.34);
      f.quad('plasterClean', uc - pw * 0.5, uc + pw * 0.5, base + 0.15, yTop + 0.65, 0.18, KAUF_RED);
      f.quad('shopGlass', uc - pw * 0.42, uc + pw * 0.42, base + 0.15, base + 3.45, 0.22);
      const bays = Math.max(4, Math.round(pw / 2.1));
      for (let k = 0; k <= bays; k++) {
        const u = uc - pw * 0.42 + (pw * 0.84 * k) / bays;
        f.quad('plasterClean', u - 0.05, u + 0.05, base + 0.15, base + 3.45, 0.24, FRAME);
      }
      // Subtle red-orange fire exit door along side wall (matching 2075_6)
    } else if (len >= 18) {
      const uc = len * 0.5;
      f.quad('plasterClean', uc - 0.65, uc + 0.65, base + 0.15, base + 2.45, 0.03, ORANGE_DOOR);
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

export function renderCivicFix90(b, builder, base, dem, colliderGrid, triangulateEarcut) {
  if (!b.civicFix90 || !b.p?.length) return false;
  colliderGrid.addPolygon(b.p);
  switch (b.i) {
    case 2008: return renderPavilion2008(b, builder, base, dem, triangulateEarcut);
    case 2424: return renderKinoOrbis2424(b, builder, base, dem, triangulateEarcut);
    case 2423: return renderVszp2423(b, builder, base, dem, triangulateEarcut);
    case 2425: return renderDanovyUrad2425(b, builder, base, dem, triangulateEarcut);
    case 2468: return renderVubBank2468(b, builder, base, dem, triangulateEarcut);
    case 4731: return renderTompu4731(b, builder, base, dem);
    case 5660: return renderSibenicny5660(b, builder, base, dem, triangulateEarcut);
    case 2075: return renderKaufland2075(b, builder, base, dem, triangulateEarcut);
    case 487:  return renderVcelinecHut487(b, builder, base, dem);
    default: return false;
  }
}
