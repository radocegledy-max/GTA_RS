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

// #2008: White 2-storey modernist commercial pavilion beside Hotel Zlatý býk
// (visible on left of real Hotel Zlatý býk photo; ZBGIS h=8.0 trade, SRF1 p90=7.37 m)
function renderPavilion2008(b, builder, base, dem, triangulateEarcut) {
  const pts = b.p;
  const h = b.h || 7.85;
  const yTop = base + h;
  const WHITE = col('#eff1f3');
  const PLINTH = col('#52575e');
  const TRIM = col('#383e47');

  for (let i = 0; i < pts.length; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % pts.length];
    const len = Math.hypot(x1 - x0, z1 - z0);
    if (len < 0.25) continue;
    const g0 = Math.min(dem.heightAt(x0, z0), dem.heightAt(x1, z1)) - 0.5;
    const f = edgeHelper(builder, x0, z0, x1, z1, base, g0);

    // Base plinth & white spandrel/fascia bands
    f.quad('plasterClean', 0, len, g0, base + 0.35, 0, PLINTH);
    f.quad('plasterClean', 0, len, base + 3.0, base + 3.85, 0.02, WHITE);
    f.quad('plasterClean', 0, len, base + 5.85, yTop, 0.03, WHITE);
    f.quad('plasterClean', 0, len, yTop - 0.16, yTop, 0.05, TRIM);

    const isGlazed = len >= 6.5 && !(b.f?.[i] & 1);
    if (!isGlazed) {
      f.quad('plasterClean', 0, len, base + 0.35, base + 3.0, 0, WHITE);
      f.quad('plasterClean', 0, len, base + 3.85, base + 5.85, 0, WHITE);
      continue;
    }

    // Continuous glazed ground storefronts & 2nd-floor commercial ribbon windows
    const pad = 0.55;
    f.quad('plasterClean', 0, pad, base + 0.35, base + 3.0, 0, WHITE);
    f.quad('plasterClean', len - pad, len, base + 0.35, base + 3.0, 0, WHITE);
    f.quad('shopGlass', pad, len - pad, base + 0.35, base + 3.0, -0.04);

    f.quad('plasterClean', 0, pad, base + 3.85, base + 5.85, 0, WHITE);
    f.quad('plasterClean', len - pad, len, base + 3.85, base + 5.85, 0, WHITE);
    f.quad('shopGlass', pad, len - pad, base + 3.85, base + 5.85, -0.04);

    // Crisp white vertical mullions matching real facade
    const bays = Math.max(3, Math.round((len - 2 * pad) / 1.75));
    for (let k = 0; k <= bays; k++) {
      const u = pad + ((len - 2 * pad) * k) / bays;
      f.quad('trimWhite', u - 0.045, u + 0.045, base + 0.35, base + 3.0, 0.025, WHITE);
      f.quad('trimWhite', u - 0.045, u + 0.045, base + 3.85, base + 5.85, 0.025, WHITE);
    }
    // Horizontal transom bars
    f.quad('trimWhite', pad, len - pad, base + 2.35, base + 2.43, 0.025, WHITE);
    f.quad('trimWhite', pad, len - pad, base + 5.32, base + 5.40, 0.025, WHITE);
  }
  flatRoof(builder, pts, yTop, triangulateEarcut, 'roofBitumen');
  return true;
}

// #2424: Kino Orbis (Francisciho 752) — warm fluted ceramic ochre upper facade + glazed cinema lobby
function renderKinoOrbis2424(b, builder, base, dem, triangulateEarcut) {
  const pts = b.p;
  const h = b.h || 7.85;
  const yTop = base + h;
  const OCHRE = col('#d8b989');
  const OCHRE_RIB = col('#c6a473');
  const PLINTH = col('#625b52');
  const SOFFIT = col('#8a6845');
  const FRAME = col('#d8dce0');
  const COPING = col('#36393f');
  const POSTERS = [col('#1f4e8c'), col('#b5382e'), col('#d49a2a'), col('#2d6b52')];

  for (let i = 0; i < pts.length; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % pts.length];
    const len = Math.hypot(x1 - x0, z1 - z0);
    if (len < 0.25) continue;
    const g0 = Math.min(dem.heightAt(x0, z0), dem.heightAt(x1, z1)) - 0.5;
    const f = edgeHelper(builder, x0, z0, x1, z1, base, g0);
    const mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
    // South / Francisciho street entrance fronts (z > -44)
    const isFront = mz > -44.5 && len >= 3.0;

    // Upper auditorium / foyer fluted ceramic-tile cladding (3.55..yTop)
    const ySplit = base + 3.55;
    f.quad('plasterClean', 0, len, ySplit, yTop, isFront ? 0.28 : 0, OCHRE);
    f.quad('plasterClean', 0, len, yTop - 0.20, yTop, isFront ? 0.31 : 0.03, COPING);
    // Subtle vertical ceramic rib lines matching kino_orbis.jpg
    const ribs = Math.floor(len / 0.85);
    for (let r = 1; r < ribs; r++) {
      const u = (len * r) / ribs;
      f.quad('plasterClean', u - 0.04, u + 0.04, ySplit + 0.08, yTop - 0.22, isFront ? 0.305 : 0.025, OCHRE_RIB);
    }

    if (isFront) {
      // Recessed timber/warm-brown canopy fascia trim + full-width glazed cinema entrance doors
      f.quad('plasterClean', 0, len, ySplit - 0.16, ySplit + 0.04, 0.29, SOFFIT);
      f.quad('plasterClean', 0, len, g0, base + 0.14, 0, PLINTH);
      f.quad('shopGlass', 0.25, len - 0.25, base + 0.14, ySplit - 0.16, -0.18);
      f.quad('plasterClean', 0, 0.25, base + 0.14, ySplit - 0.16, 0, PLINTH);
      f.quad('plasterClean', len - 0.25, len, base + 0.14, ySplit - 0.16, 0, PLINTH);

      // Silver-white aluminium double cinema door mullions & movie poster vitrines
      const doors = Math.max(2, Math.round((len - 0.5) / 1.35));
      for (let k = 0; k <= doors; k++) {
        const u = 0.25 + ((len - 0.5) * k) / doors;
        f.quad('trimWhite', u - 0.055, u + 0.055, base + 0.14, ySplit - 0.16, -0.12, FRAME);
      }
      f.quad('trimWhite', 0.25, len - 0.25, base + 2.55, base + 2.66, -0.11, FRAME);
      f.quad('trimWhite', 0.25, len - 0.25, base + 0.14, base + 0.26, -0.11, FRAME);
      for (let k = 0; k < doors; k++) {
        const u0 = 0.25 + ((len - 0.5) * (k + 0.22)) / doors;
        const u1 = 0.25 + ((len - 0.5) * (k + 0.78)) / doors;
        f.quad('plasterClean', u0, u1, base + 0.85, base + 2.15, -0.14, POSTERS[(i + k) % POSTERS.length]);
      }
    } else {
      // Side & rear cinema walls: clean stone plinth + warm cream-ochre masonry (no fake square windows)
      f.quad('plasterClean', 0, len, g0, base + 0.85, 0, PLINTH);
      f.quad('plasterClean', 0, len, base + 0.85, ySplit, 0, col('#d2c6b2'));
      if (len >= 12 && mx < -10) {
        // Side foyer exit / high clerestory windows on west return
        const nWin = Math.max(2, Math.floor((len - 2) / 3.4));
        for (let k = 0; k < nWin; k++) {
          const uc = 1.8 + k * ((len - 3.6) / Math.max(1, nWin - 1));
          f.quad('shopGlass', uc - 0.85, uc + 0.85, base + 1.35, base + 2.85, 0.012);
          f.quad('trimWhite', uc - 0.90, uc + 0.90, base + 2.80, base + 2.88, 0.028, FRAME);
          f.quad('trimWhite', uc - 0.90, uc + 0.90, base + 1.30, base + 1.38, 0.028, FRAME);
        }
      }
    }
  }
  flatRoof(builder, pts, yTop, triangulateEarcut, 'roofBitumen');
  return true;
}

// #2423: Všeobecná zdravotná poisťovňa (Francisciho 11)
// SRF1 (1,396 pts): p50=13.65, p90=14.87, p98=15.12 m, wall=#8f8d7e, roof=#6f797d
function renderVszp2423(b, builder, base, dem, triangulateEarcut) {
  const pts = b.p;
  const h = b.h || 14.65;
  const yTop = base + h;
  const WALL = col('#a2a094');
  const SPANDREL = col('#767b7e');
  const PLINTH = col('#52565c');
  const COPING = col('#3c434a');
  const MULLION = col('#d3d8de');
  const ACCENT_BLUE = col('#1a6699');

  const floors = [
    [3.85, 5.65],
    [7.25, 9.05],
    [10.65, 12.45],
  ];

  for (let i = 0; i < pts.length; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % pts.length];
    const len = Math.hypot(x1 - x0, z1 - z0);
    if (len < 0.25) continue;
    const g0 = Math.min(dem.heightAt(x0, z0), dem.heightAt(x1, z1)) - 0.5;
    const f = edgeHelper(builder, x0, z0, x1, z1, base, g0);

    // Base solid shell
    f.quad('plasterClean', 0, len, g0, base + 0.45, 0, PLINTH);
    f.quad('plasterClean', 0, len, base + 0.45, yTop, 0, WALL);
    f.quad('plasterClean', 0, len, yTop - 0.26, yTop, 0.04, COPING);

    const isWindowWall = len >= 4.2 && !(b.f?.[i] & 1);
    if (!isWindowWall) continue;

    const pad = Math.min(0.9, len * 0.08);
    // Ground floor: glazed institutional lobby + subtle VšZP blue entrance fascia bar
    f.quad('shopGlass', pad, len - pad, base + 0.45, base + 2.95, 0.012);
    f.quad('plasterClean', pad, len - pad, base + 2.95, base + 3.25, 0.04, ACCENT_BLUE);
    const gBays = Math.max(2, Math.round((len - 2 * pad) / 2.2));
    for (let k = 0; k <= gBays; k++) {
      const u = pad + ((len - 2 * pad) * k) / gBays;
      f.quad('trimWhite', u - 0.05, u + 0.05, base + 0.45, base + 2.95, 0.028, MULLION);
    }

    // 3 upper office storeys with continuous horizontal ribbon glazing & vertical mullions
    const uBays = Math.max(2, Math.round((len - 2 * pad) / 1.85));
    for (const [ya, yb] of floors) {
      f.quad('plasterClean', 0, len, base + ya - 0.42, base + ya, 0.015, SPANDREL);
      f.quad('shopGlass', pad, len - pad, base + ya, base + yb, 0.012);
      f.quad('trimWhite', pad, len - pad, base + ya, base + ya + 0.07, 0.028, MULLION);
      f.quad('trimWhite', pad, len - pad, base + yb - 0.07, base + yb, 0.028, MULLION);
      for (let k = 0; k <= uBays; k++) {
        const u = pad + ((len - 2 * pad) * k) / uBays;
        f.quad('trimWhite', u - 0.045, u + 0.045, base + ya, base + yb, 0.028, MULLION);
      }
    }
  }
  flatRoof(builder, pts, yTop, triangulateEarcut, 'roofBitumen');
  return true;
}

// #2425: Daňový úrad (Francisciho 9) — 2-storey warm-stone civic administrative building
// (ZBGIS h=8.0 office, SRF1 299 pts p98=7.73 m wall=#c5bdb4)
function renderDanovyUrad2425(b, builder, base, dem, triangulateEarcut) {
  const pts = b.p;
  const h = b.h || 7.55;
  const yTop = base + h;
  const STONE = col('#cfc8be');
  const PLINTH = col('#64615c');
  const BAND = col('#b7afa4');
  const COPING = col('#42454a');
  const FRAME = col('#e8eaec');

  for (let i = 0; i < pts.length; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % pts.length];
    const len = Math.hypot(x1 - x0, z1 - z0);
    if (len < 0.25) continue;
    const g0 = Math.min(dem.heightAt(x0, z0), dem.heightAt(x1, z1)) - 0.5;
    const f = edgeHelper(builder, x0, z0, x1, z1, base, g0);

    f.quad('plasterClean', 0, len, g0, base + 0.72, 0, PLINTH);
    f.quad('plasterClean', 0, len, base + 0.72, yTop, 0, STONE);
    // Horizontal stone string course & dark roof coping
    f.quad('plasterClean', 0, len, base + 3.65, base + 3.92, 0.025, BAND);
    f.quad('plasterClean', 0, len, yTop - 0.22, yTop, 0.04, COPING);

    if (len < 4.5 || (b.f?.[i] & 1)) continue;
    const pad = 1.4;
    const count = Math.max(2, Math.round((len - 2 * pad) / 3.1));
    const step = (len - 2 * pad) / count;
    for (let k = 0; k < count; k++) {
      const uc = pad + (k + 0.5) * step;
      const hw = Math.min(0.82, step * 0.31);
      // Ground floor window or central civic entrance portal
      const isDoor = len > 25 && k === Math.floor(count / 2);
      if (isDoor) {
        f.quad('shopGlass', uc - 1.15, uc + 1.15, base + 0.08, base + 2.85, 0.012);
        f.quad('plasterClean', uc - 1.45, uc + 1.45, base + 2.85, base + 3.22, 0.45, COPING);
        f.quad('trimWhite', uc - 0.05, uc + 0.05, base + 0.08, base + 2.85, 0.028, FRAME);
      } else {
        f.quad('shopGlass', uc - hw, uc + hw, base + 1.25, base + 2.95, 0.012);
        f.quad('trimWhite', uc - hw - 0.06, uc + hw + 0.06, base + 1.19, base + 1.26, 0.028, FRAME);
        f.quad('trimWhite', uc - hw - 0.06, uc + hw + 0.06, base + 2.94, base + 3.01, 0.028, FRAME);
        f.quad('trimWhite', uc - 0.035, uc + 0.035, base + 1.25, base + 2.95, 0.028, FRAME);
      }
      // 2nd floor recessed modern administrative window
      f.quad('shopGlass', uc - hw, uc + hw, base + 4.45, base + 6.25, 0.012);
      f.quad('trimWhite', uc - hw - 0.06, uc + hw + 0.06, base + 4.39, base + 4.46, 0.028, FRAME);
      f.quad('trimWhite', uc - hw - 0.06, uc + hw + 0.06, base + 6.24, base + 6.31, 0.028, FRAME);
      f.quad('trimWhite', uc - 0.035, uc + 0.035, base + 4.45, base + 6.25, 0.028, FRAME);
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
      // Steel utility door & ventilation louver
      const uc = len * 0.5;
      f.quad('plasterClean', uc - 0.58, uc + 0.58, base + 0.08, base + 2.15, 0.02, DOOR);
      f.quad('plasterClean', uc - 0.42, uc + 0.42, base + 2.38, base + 2.72, 0.025, LOUVER);
    } else if (len >= 2.2) {
      const uc = len * 0.5;
      f.quad('plasterClean', uc - 0.45, uc + 0.45, base + 2.25, base + 2.65, 0.025, LOUVER);
    }

    // Crisp terracotta hip roof triangle meeting apex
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
    case 487:  return renderVcelinecHut487(b, builder, base, dem);
    default: return false;
  }
}
