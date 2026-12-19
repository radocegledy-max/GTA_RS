import { Color } from 'three';

// Mestská plaváreň Rimavská Sobota (#908, 139,749 SRF1 points):
// - Footprint: 24-vertex OSM plan, long SW pool-hall facade L=46.47 m
// - Mono-pitch roof rising linearly west->east from 11.6 m to 13.4 m above street datum
// - Upper cladding (y=8.4 m..roof): metallic blue-silver panels (#8298b0)
// - Main pool-hall facade (y=2.1..8.4 m): full-length dark-glass curtain wall with bronze mullions
// - Iconic east entry portal fin (9,838 coral-red SRF1 points, median #c08788 -> terracotta/coral #b86464
//   with bright silver-white diagonal frame & recessed glass lobby entrance)

const CLAD_BLUE = new Color('#7f96ae').toArray();
const PLINTH_GREY = new Color('#b6b9be').toArray();
const BRONZE_MULL = new Color('#5c463d').toArray();
const CORAL_FIN = new Color('#bd6a68').toArray();
const SILVER_TRIM = new Color('#d6dbe2').toArray();
const ROOF_DARK = new Color('#4d5764').toArray();

// Local axis along the long SW pool-hall edge: [-1283.6, -40.4] -> [-1242.3, -19.1]
const OX = -1283.6, OZ = -40.4;
const EX = -1242.3 - OX, EZ = -19.1 - OZ, ELEN = Math.hypot(EX, EZ);
const UX = EX / ELEN, UZ = EZ / ELEN;     // ESE along pool hall (46.47 m)
const VX = UZ, VZ = -UX;                  // NNE inward across pool hall

function roofHeightAt(x, z) {
  const u = (x - OX) * UX + (z - OZ) * UZ;
  const t = Math.max(0, Math.min(1, u / ELEN));
  return 11.0 + t * 1.3; // 11.0 m west -> 12.3 m east (matches verified SRF1 top 12.32 m)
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

  // 1. Exterior walls following exact 24-vertex footprint up to sloped mono-pitch roof
  for (let i = 0; i < pts.length; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[(i + 1) % pts.length];
    const dx = x1 - x0, dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.15) continue;
    const tx = dx / len, tz = dz / len;
    const n = [-tz, 0, tx]; // outward normal for CCW polygon
    const g0 = Math.min(dem.heightAt(x0, z0), dem.heightAt(x1, z1)) - 0.5;
    const h0 = base + roofHeightAt(x0, z0);
    const h1 = base + roofHeightAt(x1, z1);
    const yPlinth = base + 2.05;
    const yGlazeTop = base + 8.35;

    // Lower concrete plinth (ground..2.05m)
    addWallQuad(builder, 'plasterClean', [x0, g0, z0], [x1, g0, z1], [x1, yPlinth, z1], [x0, yPlinth, z0], n, PLINTH_GREY);

    // Upper metallic silver-blue fascia band (8.35m..sloped roof)
    addWallQuad(builder, 'plasterClean', [x0, yGlazeTop, z0], [x1, yGlazeTop, z1], [x1, h1, z1], [x0, h0, z0], n, CLAD_BLUE);
    // Dark metal roof coping strip along top edge
    addWallQuad(builder, 'anthraciteMetal', [x0, h0 - 0.28, z0], [x1, h1 - 0.28, z1], [x1, h1 + 0.06, z1], [x0, h0 + 0.06, z0], n);

    // Middle band (2.05..8.35m): long pool-hall walls get full panoramic dark-glass curtain wall + bronze mullions
    const isGlazedWall = len >= 10.0;
    if (isGlazedWall) {
      // Dark glass plane slightly recessed by 0.04 m behind mullions
      const rx = -n[0] * 0.04, rz = -n[2] * 0.04;
      addWallQuad(
        builder,
        'shopGlass',
        [x0 + rx, yPlinth, z0 + rz],
        [x1 + rx, yPlinth, z1 + rz],
        [x1 + rx, yGlazeTop, z1 + rz],
        [x0 + rx, yGlazeTop, z0 + rz],
        n
      );
      // Horizontal bronze spandrel transoms (at y=2.12, 4.85, 8.28 m matching SRF1 bands)
      for (const ty of [yPlinth, base + 4.85, yGlazeTop - 0.14]) {
        const ox = n[0] * 0.03, oz = n[2] * 0.03;
        addWallQuad(
          builder,
          'plasterClean',
          [x0 + ox, ty, z0 + oz],
          [x1 + ox, ty, z1 + oz],
          [x1 + ox, ty + 0.16, z1 + oz],
          [x0 + ox, ty + 0.16, z0 + oz],
          n,
          BRONZE_MULL
        );
      }
      // Vertical structural bronze-brown mullions every ~2.25 m (21 bays along 46.5 m facade)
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
      addWallQuad(builder, 'plasterClean', [x0, yPlinth, z0], [x1, yPlinth, z1], [x1, yGlazeTop, z1], [x0, yGlazeTop, z0], n, SILVER_TRIM);
    }
  }

  // 2. Sloped mono-pitch roof surface (rising smoothly west->east from 11.6 to 13.4 m)
  const { indices, allPts } = triangulateEarcut(pts);
  for (let t = 0; t < indices.length; t += 3) {
    const a = allPts[indices[t]], bb = allPts[indices[t + 1]], c = allPts[indices[t + 2]];
    const ya = base + roofHeightAt(a[0], a[1]);
    const yb = base + roofHeightAt(bb[0], bb[1]);
    const yc = base + roofHeightAt(c[0], c[1]);
    builder.addTri(
      'plasterClean',
      [a[0], ya, a[1]],
      [bb[0], yb, bb[1]],
      [c[0], yc, c[1]],
      [a[0] / 8, a[1] / 8],
      [bb[0] / 8, bb[1] / 8],
      [c[0] / 8, c[1] / 8],
      [0, 1, 0],
      ROOF_DARK,
      true
    );
  }

  // 3. Iconic tilted coral-red & silver architectural entrance fin on the SE corner
  // Measured directly from 9,838 coral-red SRF1 points (X=-1245..-1234, Z=-40..-20, H=0..13.5 m,
  // leaning inward by ~3.2 m over 13.5 m height along the facade!).
  const finPt = (u, v, h) => [OX + UX * u + VX * v, base + h, OZ + UZ * u + VZ * v];
  function tiltedPanel(uBot0, uBot1, uTop0, uTop1, v0, v1, hBot, hTop, col, mat = 'plasterClean') {
    const p00 = finPt(uBot0, v0, hBot), p10 = finPt(uBot1, v0, hBot);
    const p11 = finPt(uTop1, v0, hTop), p01 = finPt(uTop0, v0, hTop);
    const q00 = finPt(uBot0, v1, hBot), q10 = finPt(uBot1, v1, hBot);
    const q11 = finPt(uTop1, v1, hTop), q01 = finPt(uTop0, v1, hTop);
    // Front face (facing -V / south street)
    builder.addQuad(mat, p00, p10, p11, p01, [0, 0], [1, 0], [1, 1], [0, 1], [-VX, 0, -VZ], col);
    // Back face (+V)
    builder.addQuad(mat, q10, q00, q01, q11, [0, 0], [1, 0], [1, 1], [0, 1], [VX, 0, VZ], col);
    // Left sloped edge (-U)
    builder.addQuad(mat, q00, p00, p01, q01, [0, 0], [1, 0], [1, 1], [0, 1], [-UX, 0, -UZ], col);
    // Right sloped edge (+U)
    builder.addQuad(mat, p10, q10, q11, p11, [0, 0], [1, 0], [1, 1], [0, 1], [UX, 0, UZ], col);
    // Top cap
    builder.addQuad(mat, p01, p11, q11, q01, [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], col);
  }
  // Left coral-red sloped pylon (leaning west as it rises, matching plavaren_908_srf1.png!)
  tiltedPanel(39.4, 43.2, 36.6, 40.4, -0.45, 1.4, -0.4, 12.45, CORAL_FIN);
  // Central bright silver-white sloped frame + dark glazed main entry portal
  tiltedPanel(43.2, 46.6, 40.4, 43.8, -0.45, 1.4, 8.2, 12.45, SILVER_TRIM);
  tiltedPanel(43.2, 46.6, 41.0, 44.4, -0.35, 0.8, 0.0, 8.2, undefined, 'shopGlass');
  // Right coral-red sloped pylon wrapping around east corner
  tiltedPanel(46.6, 50.4, 43.8, 47.6, -0.45, 16.0, -0.4, 12.45, CORAL_FIN);

  return true;
}
