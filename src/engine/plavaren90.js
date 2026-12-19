import { Color } from 'three';

// Mestská plaváreň Rimavská Sobota (#908, 139,749 SRF1 points):
// - Footprint: 24-vertex OSM plan, long SW pool-hall facade L=46.47 m
// - Mono-pitch roof rising linearly west->east from 11.6 m to 13.4 m above street datum
// - Upper cladding (y=8.4 m..roof): metallic blue-silver panels (#8298b0)
// - Main pool-hall facade (y=2.1..8.4 m): full-length dark-glass curtain wall with bronze mullions
// - Iconic east entry portal fin (9,838 coral-red SRF1 points, median #c08788 -> terracotta/coral #b86464
//   with bright silver-white diagonal frame & recessed glass lobby entrance)

const CLAD_SILVER = new Color('#cfd5dc').toArray();
const OCHRE_TILE = new Color('#c2a572').toArray();
const OCHRE_BAND = new Color('#ad905e').toArray();
const PLINTH_GREY = new Color('#9fa4ab').toArray();
const BRONZE_MULL = new Color('#5c463d').toArray();
const CORAL_FIN = new Color('#a65d4c').toArray();
const SILVER_TRIM = new Color('#e4e7ec').toArray();
const ROOF_DARK = new Color('#4d5764').toArray();
const SIGN_WHITE = new Color('#f2f3f5').toArray();

// Local axis along the long SW pool-hall edge: [-1283.6, -40.4] -> [-1242.3, -19.1]
const OX = -1283.6, OZ = -40.4;
const EX = -1242.3 - OX, EZ = -19.1 - OZ, ELEN = Math.hypot(EX, EZ);
const UX = EX / ELEN, UZ = EZ / ELEN;     // ESE along pool hall (46.47 m)
const VX = UZ, VZ = -UX;                  // NNE inward across pool hall

const LOW_WING_H = 6.35; // 2-storey ochre ceramic-tiled entrance wing (wm_Kryta_plavaren.jpg)

function localUV(x, z) {
  return [(x - OX) * UX + (z - OZ) * UZ, (x - OX) * VX + (z - OZ) * VZ];
}

function hallRoofHeightAt(x, z) {
  const u = (x - OX) * UX + (z - OZ) * UZ;
  const t = Math.max(0, Math.min(1, u / ELEN));
  return 11.0 + t * 1.3; // 11.0 m west -> 12.3 m east (matches verified SRF1 top 12.32 m)
}

function isLowWingPoint(x, z) {
  const [u, v] = localUV(x, z);
  return v > 25.05 || u < -0.5;
}

function addWallQuad(builder, mat, a0, b0, b1, a1, n, col) {
  const w = Math.hypot(b0[0] - a0[0], b0[2] - a0[2]);
  const h = Math.abs(a1[1] - a0[1]);
  builder.addQuad(mat, a0, b0, b1, a1, [0, 0], [w / 4, 0], [w / 4, h / 4], [0, h / 4], n, col);
}

export function preparePlavaren90(models) {
  for (const b of models) {
    if (b.i !== 908) continue;
    b.plavaren90 = true;
    b.c = 'commercial';
    b.h = 11.4;
    b.surveyRidge = 12.32;
    b.rise = 0.92;
    b.rf = { m: 'flat' };
    b.estimate = { source: 'scan', h: 11.4 };
  }
}

export function renderPlavaren90(b, builder, base, dem, colliderGrid, triangulateEarcut) {
  if (!b.plavaren90 || !b.p?.length) return false;
  const pts = b.p;
  colliderGrid.addPolygon(pts);

  // 1. Exterior walls following exact 24-vertex footprint:
  //    - NE entrance/locker wing (v > 25m or u < -0.5m): real 2-storey (6.35m) warm ochre ceramic
  //      tile wing with continuous dark horizontal ribbon windows (wm_Kryta_plavaren.jpg)
  //    - SW main pool hall (v <= 25m, u >= -0.5m): tall 11.0–12.3m silver-white hall + glazed pool wall
  for (let i = 0; i < pts.length; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[(i + 1) % pts.length];
    const dx = x1 - x0, dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.15) continue;
    const tx = dx / len, tz = dz / len;
    const n = [-tz, 0, tx]; // outward normal for CCW polygon
    const g0 = Math.min(dem.heightAt(x0, z0), dem.heightAt(x1, z1)) - 0.5;
    const mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
    const lowWing = isLowWingPoint(mx, mz);

    if (lowWing) {
      const yWingTop = base + LOW_WING_H;
      // Warm ochre ceramic-tiled 2-storey entrance & locker wing
      addWallQuad(builder, 'plasterClean', [x0, g0, z0], [x1, g0, z1], [x1, base + 0.55, z1], [x0, base + 0.55, z0], n, PLINTH_GREY);
      addWallQuad(builder, 'plasterClean', [x0, base + 0.55, z0], [x1, base + 0.55, z1], [x1, yWingTop, z1], [x0, yWingTop, z0], n, OCHRE_TILE);
      // Outward-offset (+0.045m) dark coping strip — ZERO Z-fighting!
      const cx = n[0] * 0.045, cz = n[2] * 0.045;
      addWallQuad(
        builder, 'anthraciteMetal',
        [x0 + cx, yWingTop - 0.22, z0 + cz], [x1 + cx, yWingTop - 0.22, z1 + cz],
        [x1 + cx, yWingTop + 0.04, z1 + cz], [x0 + cx, yWingTop + 0.04, z0 + cz], n
      );
      // Continuous horizontal dark-framed ribbon windows on exposed facades >= 5 m
      if (len >= 5.0) {
        const pad = 0.85;
        const wx0 = x0 + tx * pad + n[0] * 0.025, wz0 = z0 + tz * pad + n[2] * 0.025;
        const wx1 = x1 - tx * pad + n[0] * 0.025, wz1 = z1 - tz * pad + n[2] * 0.025;
        const ya = base + 3.25, yb = base + 4.35;
        addWallQuad(builder, 'shopGlass', [wx0, ya, wz0], [wx1, ya, wz1], [wx1, yb, wz1], [wx0, yb, wz0], n);
        // Dark window mullions
        const panes = Math.max(3, Math.round((len - 2 * pad) / 1.55));
        for (let k = 0; k <= panes; k++) {
          const s = pad + ((len - 2 * pad) * k) / panes;
          const px0 = x0 + tx * (s - 0.045) + n[0] * 0.04, pz0 = z0 + tz * (s - 0.045) + n[2] * 0.04;
          const px1 = x0 + tx * (s + 0.045) + n[0] * 0.04, pz1 = z0 + tz * (s + 0.045) + n[2] * 0.04;
          addWallQuad(builder, 'plasterClean', [px0, ya, pz0], [px1, ya, pz1], [px1, yb, pz1], [px0, yb, pz0], n, BRONZE_MULL);
        }
        // Subtle ochre ceramic sill band & entrance signboard plate on SE parking facade (p22->p23)
        if (i === 22 && len > 12) {
          const sx0 = x0 + tx * 4.5 + n[0] * 0.06, sz0 = z0 + tz * 4.5 + n[2] * 0.06;
          const sx1 = x0 + tx * 10.5 + n[0] * 0.06, sz1 = z0 + tz * 10.5 + n[2] * 0.06;
          addWallQuad(builder, 'plasterClean', [sx0, base + 4.75, sz0], [sx1, base + 4.75, sz1], [sx1, base + 5.65, sz1], [sx0, base + 5.65, sz0], n, SIGN_WHITE);
        }
      }
      continue;
    }

    const h0 = base + hallRoofHeightAt(x0, z0);
    const h1 = base + hallRoofHeightAt(x1, z1);
    const yPlinth = base + 2.05;
    const yGlazeTop = base + 8.35;

    // Lower concrete plinth (ground..2.05m)
    addWallQuad(builder, 'plasterClean', [x0, g0, z0], [x1, g0, z1], [x1, yPlinth, z1], [x0, yPlinth, z0], n, PLINTH_GREY);
    // Upper metallic silver-white ribbed fascia band (8.35m..sloped roof, matches wm_Kryta_plavaren.jpg)
    addWallQuad(builder, 'plasterClean', [x0, yGlazeTop, z0], [x1, yGlazeTop, z1], [x1, h1, z1], [x0, h0, z0], n, CLAD_SILVER);
    // Outward-offset (+0.045m) dark metal roof coping strip — ZERO Z-fighting!
    const cx = n[0] * 0.045, cz = n[2] * 0.045;
    addWallQuad(
      builder, 'anthraciteMetal',
      [x0 + cx, h0 - 0.26, z0 + cz], [x1 + cx, h1 - 0.26, z1 + cz],
      [x1 + cx, h1 + 0.06, z1 + cz], [x0 + cx, h0 + 0.06, z0 + cz], n
    );

    // Middle band (2.05..8.35m): long SW pool-hall wall gets panoramic dark-glass curtain wall + bronze mullions
    const isGlazedWall = len >= 18.0;
    if (isGlazedWall) {
      const rx = -n[0] * 0.04, rz = -n[2] * 0.04;
      addWallQuad(
        builder, 'shopGlass',
        [x0 + rx, yPlinth, z0 + rz], [x1 + rx, yPlinth, z1 + rz],
        [x1 + rx, yGlazeTop, z1 + rz], [x0 + rx, yGlazeTop, z0 + rz], n
      );
      for (const ty of [yPlinth, base + 4.85, yGlazeTop - 0.14]) {
        const ox = n[0] * 0.03, oz = n[2] * 0.03;
        addWallQuad(
          builder, 'plasterClean',
          [x0 + ox, ty, z0 + oz], [x1 + ox, ty, z1 + oz],
          [x1 + ox, ty + 0.16, z1 + oz], [x0 + ox, ty + 0.16, z0 + oz], n, BRONZE_MULL
        );
      }
      const bays = Math.max(4, Math.round(len / 2.22));
      for (let k = 0; k <= bays; k++) {
        const s = (k / bays) * len;
        const hw = (k === 0 || k === bays) ? 0.24 : 0.11;
        const s0 = Math.max(0, s - hw), s1 = Math.min(len, s + hw);
        const mx0 = x0 + tx * s0 + n[0] * 0.04, mz0 = z0 + tz * s0 + n[2] * 0.04;
        const mx1 = x0 + tx * s1 + n[0] * 0.04, mz1 = z0 + tz * s1 + n[2] * 0.04;
        addWallQuad(builder, 'plasterClean', [mx0, yPlinth, mz0], [mx1, yPlinth, mz1], [mx1, yGlazeTop, mz1], [mx0, yGlazeTop, mz0], n, BRONZE_MULL);
      }
    } else {
      addWallQuad(builder, 'plasterClean', [x0, yPlinth, z0], [x1, yPlinth, z1], [x1, yGlazeTop, z1], [x0, yGlazeTop, z0], n, CLAD_SILVER);
    }
  }

  // 2. Two-level roof decks:
  //    - Tall pool hall roof (u=0..46.47, v=0..25.0) sloping smoothly 11.0 -> 12.3 m
  //    - Low ochre wing roof (entire 24-vertex footprint at 6.35 m so there are ZERO gaps)
  const finPt = (u, v, h) => [OX + UX * u + VX * v, base + h, OZ + UZ * u + VZ * v];
  const { indices, allPts } = triangulateEarcut(pts);
  for (let t = 0; t < indices.length; t += 3) {
    const a = allPts[indices[t]], bb = allPts[indices[t + 1]], c = allPts[indices[t + 2]];
    const yl = base + LOW_WING_H;
    builder.addTri(
      'plasterClean',
      [a[0], yl, a[1]], [bb[0], yl, bb[1]], [c[0], yl, c[1]],
      [a[0] / 8, a[1] / 8], [bb[0] / 8, bb[1] / 8], [c[0] / 8, c[1] / 8],
      [0, 1, 0], ROOF_DARK, true
    );
  }
  // Tall pool-hall sloped roof + vertical silver-white step walls closing the tall hall over the low wing
  const hallW = 46.45, hallD = 25.0;
  const hWest = 11.0, hEast = 12.3;
  const r00 = finPt(0, 0, hWest), r10 = finPt(hallW, 0, hEast);
  const r11 = finPt(hallW, hallD, hEast), r01 = finPt(0, hallD, hWest);
  builder.addQuad('plasterClean', r00, r10, r11, r01, [0, 0], [8, 0], [8, 5], [0, 5], [0, 1, 0], ROOF_DARK, true);
  // NE vertical step wall rising above the 6.35m ochre entrance wing (clearly visible in wm_Kryta_plavaren.jpg!)
  addWallQuad(builder, 'plasterClean', finPt(hallW, hallD, LOW_WING_H), finPt(0, hallD, LOW_WING_H), r01, r11, [VX, 0, VZ], CLAD_SILVER);
  addWallQuad(builder, 'plasterClean', finPt(0, hallD, LOW_WING_H), finPt(0, 0, LOW_WING_H), r00, r01, [-UX, 0, -UZ], CLAD_SILVER);
  // Subtle ochre divider coping along step
  addWallQuad(builder, 'plasterClean', finPt(hallW, hallD + 0.05, LOW_WING_H - 0.12), finPt(0, hallD + 0.05, LOW_WING_H - 0.12), finPt(0, hallD + 0.05, LOW_WING_H + 0.06), finPt(hallW, hallD + 0.05, LOW_WING_H + 0.06), [VX, 0, VZ], OCHRE_BAND);

  // 3. Iconic tilted terracotta-rust & white ribbed A-frame end pylon on the SE facade
  //    Verified 1:1 against wm_Kryta_plavaren.jpg & 9,838 coral-red SRF1 points
  function tiltedPanel(uBot0, uBot1, uTop0, uTop1, v0, v1, hBot, hTop, col, mat = 'plasterClean') {
    const p00 = finPt(uBot0, v0, hBot), p10 = finPt(uBot1, v0, hBot);
    const p11 = finPt(uTop1, v0, hTop), p01 = finPt(uTop0, v0, hTop);
    const q00 = finPt(uBot0, v1, hBot), q10 = finPt(uBot1, v1, hBot);
    const q11 = finPt(uTop1, v1, hTop), q01 = finPt(uTop0, v1, hTop);
    builder.addQuad(mat, p00, p10, p11, p01, [0, 0], [1, 0], [1, 1], [0, 1], [-VX, 0, -VZ], col);
    builder.addQuad(mat, q10, q00, q01, q11, [0, 0], [1, 0], [1, 1], [0, 1], [VX, 0, VZ], col);
    builder.addQuad(mat, q00, p00, p01, q01, [0, 0], [1, 0], [1, 1], [0, 1], [-UX, 0, -UZ], col);
    builder.addQuad(mat, p10, q10, q11, p11, [0, 0], [1, 0], [1, 1], [0, 1], [UX, 0, UZ], col);
    builder.addQuad(mat, p01, p11, q11, q01, [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], col);
  }
  // Left terracotta-rust sloped pylon leg
  tiltedPanel(39.4, 43.2, 36.6, 40.4, -0.45, 1.4, -0.4, 12.45, CORAL_FIN);
  // Central bright silver-white sloped frame + glazed vertical portal
  tiltedPanel(43.2, 46.6, 40.4, 43.8, -0.45, 1.4, 8.2, 12.45, SILVER_TRIM);
  tiltedPanel(43.2, 46.6, 41.0, 44.4, -0.35, 0.8, 0.0, 8.2, undefined, 'shopGlass');
  // Right terracotta-rust sloped pylon wrapping the SE corner (v = -0.45..25.0, meeting low ochre wing cleanly!)
  tiltedPanel(46.6, 50.2, 43.8, 47.4, -0.45, 25.0, -0.4, 12.45, CORAL_FIN);

  return true;
}
