import { Color } from 'three';

// Real OSM sports pitches in Mestská záhrada & Futbalový štadión MŠK Rimavská Sobota:
// - park[163] (-1193.9, -247.5): 3 clay tennis courts (36.0 x 47.7 m)
// - park[166] (-1237.4, -225.6): 1 clay tennis court (21.4 x 36.5 m)
// - park[109] (-1136.4,   21.3): 4 clay tennis courts west of Štadión street
// - park[107] ( -976.9,    3.8): Main MŠK football stadium pitch (110.8 x 71.4 m)
// - park[120] (-1081.0,  -48.4): Secondary football stadium pitch (105.4 x 68.1 m)

const CLAY_MAIN = new Color('#b95c39').toArray();
const CLAY_RUNOFF = new Color('#a24f31').toArray();
const CHALK_WHITE = new Color('#f2f1eb').toArray();
const NET_DARK = new Color('#242a2e').toArray();
const POST_GREEN = new Color('#244a32').toArray();
const GOAL_WHITE = new Color('#f4f4f0').toArray();
const GOAL_NET = new Color('#cfd6d9').toArray();

function addFlatQuad(builder, mat, p0, p1, p2, p3, col) {
  builder.addQuad(mat, p0, p1, p2, p3, [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], col);
}

function addBox(builder, mat, cx, cz, y0, y1, w, d, ux, uz, vx, vz, col) {
  const hw = w * 0.5, hd = d * 0.5;
  const pt = (su, sv, y) => [cx + ux * su + vx * sv, y, cz + uz * su + vz * sv];
  const a0 = pt(-hw, -hd, y0), b0 = pt(hw, -hd, y0), c0 = pt(hw, hd, y0), d0 = pt(-hw, hd, y0);
  const a1 = pt(-hw, -hd, y1), b1 = pt(hw, -hd, y1), c1 = pt(hw, hd, y1), d1 = pt(-hw, hd, y1);
  builder.addQuad(mat, a0, b0, b1, a1, [0, 0], [1, 0], [1, 1], [0, 1], [-vx, 0, -vz], col);
  builder.addQuad(mat, c0, d0, d1, c1, [0, 0], [1, 0], [1, 1], [0, 1], [vx, 0, vz], col);
  builder.addQuad(mat, d0, a0, a1, d1, [0, 0], [1, 0], [1, 1], [0, 1], [-ux, 0, -uz], col);
  builder.addQuad(mat, b0, c0, c1, b1, [0, 0], [1, 0], [1, 1], [0, 1], [ux, 0, uz], col);
  builder.addQuad(mat, a1, b1, c1, d1, [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], col);
}

function addLine(builder, dem, ox, oz, ux, uz, vx, vz, u0, v0, u1, v1, width, lift, col = CHALK_WHITE) {
  const du = u1 - u0, dv = v1 - v0;
  const len = Math.hypot(du, dv);
  if (len < 0.05) return;
  const nu = -dv / len * (width * 0.5);
  const nv = du / len * (width * 0.5);
  const segs = Math.max(1, Math.ceil(len / 4.0));
  const world = (u, v) => {
    const x = ox + ux * u + vx * v;
    const z = oz + uz * u + vz * v;
    return [x, dem.heightAt(x, z) + lift, z];
  };
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs, t1 = (i + 1) / segs;
    const su0 = u0 + du * t0, sv0 = v0 + dv * t0;
    const su1 = u0 + du * t1, sv1 = v0 + dv * t1;
    addFlatQuad(
      builder,
      'plasterClean',
      world(su0 - nu, sv0 - nv),
      world(su1 - nu, sv1 - nv),
      world(su1 + nu, sv1 + nv),
      world(su0 + nu, sv0 + nv),
      col
    );
  }
}

function addTennisCourt(builder, dem, cx, cz, ux, uz, vx, vz) {
  // Standard ITF doubles court: length 23.77 m along u, width 10.97 m along v
  const hl = 11.885, hw = 5.485, hs = 4.115, serv = 6.40;
  const world = (u, v, lift) => {
    const x = cx + ux * u + vx * v;
    const z = cz + uz * u + vz * v;
    return [x, dem.heightAt(x, z) + lift, z];
  };
  // Brighter inner clay playing surface subdivided into 6x3 cells to follow DEM smoothly
  const nu = 6, nv = 3;
  for (let iu = 0; iu < nu; iu++) {
    const u0 = -hl + (2 * hl * iu) / nu, u1 = -hl + (2 * hl * (iu + 1)) / nu;
    for (let iv = 0; iv < nv; iv++) {
      const v0 = -hw + (2 * hw * iv) / nv, v1 = -hw + (2 * hw * (iv + 1)) / nv;
      addFlatQuad(
        builder,
        'plasterClean',
        world(u0, v0, 0.195),
        world(u1, v0, 0.195),
        world(u1, v1, 0.195),
        world(u0, v1, 0.195),
        CLAY_MAIN
      );
    }
  }
  const L = (u0, v0, u1, v1, w = 0.10) => addLine(builder, dem, cx, cz, ux, uz, vx, vz, u0, v0, u1, v1, w, 0.214);
  // Baselines & doubles sidelines
  L(-hl, -hw, -hl, hw, 0.11);
  L(hl, -hw, hl, hw, 0.11);
  L(-hl, -hw, hl, -hw, 0.10);
  L(-hl, hw, hl, hw, 0.10);
  // Singles sidelines
  L(-hl, -hs, hl, -hs, 0.09);
  L(-hl, hs, hl, hs, 0.09);
  // Service lines & center service line
  L(-serv, -hs, -serv, hs, 0.09);
  L(serv, -hs, serv, hs, 0.09);
  L(-serv, 0, serv, 0, 0.09);
  // Baseline center marks
  L(-hl, 0, -hl + 0.35, 0, 0.09);
  L(hl - 0.35, 0, hl, 0, 0.09);

  // Center net (12.8 m wide across v, 0.94 m tall) + two green net posts
  const netHalf = hw + 0.91;
  const g0 = dem.heightAt(cx, cz) + 0.195;
  const postA = [cx - vx * netHalf, cz - vz * netHalf];
  const postB = [cx + vx * netHalf, cz + vz * netHalf];
  for (const [px, pz] of [postA, postB]) {
    const py = dem.heightAt(px, pz) + 0.18;
    addBox(builder, 'plasterClean', px, pz, py, py + 1.07, 0.11, 0.11, ux, uz, vx, vz, POST_GREEN);
  }
  // Net mesh & white top tape
  const pA0 = [postA[0], g0 + 0.08, postA[1]], pB0 = [postB[0], g0 + 0.08, postB[1]];
  const pA1 = [postA[0], g0 + 0.88, postA[1]], pB1 = [postB[0], g0 + 0.88, postB[1]];
  const pA2 = [postA[0], g0 + 0.96, postA[1]], pB2 = [postB[0], g0 + 0.96, postB[1]];
  builder.addQuad('plasterClean', pA0, pB0, pB1, pA1, [0, 0], [1, 0], [1, 1], [0, 1], [ux, 0, uz], NET_DARK);
  builder.addQuad('plasterClean', pA1, pB1, pB2, pA2, [0, 0], [1, 0], [1, 1], [0, 1], [ux, 0, uz], CHALK_WHITE);
}

function addPerimeterFence(builder, dem, pts, height = 2.9) {
  for (let i = 0; i < pts.length; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[(i + 1) % pts.length];
    const dx = x1 - x0, dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 1.0) continue;
    const ux = dx / len, uz = dz / len;
    const vx = -uz, vz = ux;
    const posts = Math.max(2, Math.round(len / 4.2));
    for (let k = 0; k < posts; k++) {
      const t = k / posts;
      const px = x0 + dx * t, pz = z0 + dz * t;
      const py = dem.heightAt(px, pz) + 0.16;
      addBox(builder, 'plasterClean', px, pz, py, py + height, 0.09, 0.09, ux, uz, vx, vz, POST_GREEN);
    }
    // Top & mid horizontal fence rails
    const y0 = dem.heightAt(x0, z0) + 0.16;
    const y1 = dem.heightAt(x1, z1) + 0.16;
    for (const h of [height - 0.08, height * 0.52]) {
      const a0 = [x0, y0 + h - 0.035, z0], b0 = [x1, y1 + h - 0.035, z1];
      const b1 = [x1, y1 + h + 0.035, z1], a1 = [x0, y0 + h + 0.035, z0];
      builder.addQuad('plasterClean', a0, b0, b1, a1, [0, 0], [1, 0], [1, 1], [0, 1], [vx, 0, vz], POST_GREEN);
    }
  }
}

function addFootballPitch(builder, dem, pts) {
  if (pts.length < 4) return;
  const e0 = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]);
  const e1 = Math.hypot(pts[2][0] - pts[1][0], pts[2][1] - pts[1][1]);
  const [pA, pB, pC] = e0 >= e1 ? [pts[0], pts[1], pts[2]] : [pts[1], pts[2], pts[3]];
  const L = Math.hypot(pB[0] - pA[0], pB[1] - pA[1]);
  const W = Math.hypot(pC[0] - pB[0], pC[1] - pB[1]);
  const ux = (pB[0] - pA[0]) / L, uz = (pB[1] - pA[1]) / L;
  const vx = (pC[0] - pB[0]) / W, vz = (pC[1] - pB[1]) / W;
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;

  const hl = Math.min(52.5, L * 0.46), hw = Math.min(34.0, W * 0.46);
  const ln = (u0, v0, u1, v1) => addLine(builder, dem, cx, cz, ux, uz, vx, vz, u0, v0, u1, v1, 0.24, 0.205);

  // Touchlines, goal lines & halfway line
  ln(-hl, -hw, hl, -hw);
  ln(-hl, hw, hl, hw);
  ln(-hl, -hw, -hl, hw);
  ln(hl, -hw, hl, hw);
  ln(0, -hw, 0, hw);

  // Center circle (r = 9.15 m)
  const segs = 24, r = 9.15;
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
    ln(Math.cos(a0) * r, Math.sin(a0) * r, Math.cos(a1) * r, Math.sin(a1) * r);
  }

  // Penalty areas (16.5 x 40.3 m) & 5.5 m goal areas + 3D white football goals (7.32 x 2.44 m)
  for (const sgn of [-1, 1]) {
    const gl = sgn * hl;
    const pen = sgn * (hl - 16.5);
    const box = sgn * (hl - 5.5);
    ln(gl, -20.15, pen, -20.15);
    ln(gl, 20.15, pen, 20.15);
    ln(pen, -20.15, pen, 20.15);
    ln(gl, -9.16, box, -9.16);
    ln(gl, 9.16, box, 9.16);
    ln(box, -9.16, box, 9.16);

    // 3D Goal frame at x = gl
    const gx = cx + ux * gl, gz = cz + uz * gl;
    const gy = dem.heightAt(gx, gz) + 0.16;
    const gh = 2.44, gw = 3.66, gd = 1.65;
    for (const ps of [-1, 1]) {
      const px = gx + vx * (ps * gw), pz = gz + vz * (ps * gw);
      addBox(builder, 'plasterClean', px, pz, gy, gy + gh, 0.14, 0.14, ux, uz, vx, vz, GOAL_WHITE);
      // Rear net stanchion
      const rx = px + ux * (sgn * gd), rz = pz + uz * (sgn * gd);
      addBox(builder, 'plasterClean', rx, rz, gy, gy + gh * 0.85, 0.08, 0.08, ux, uz, vx, vz, GOAL_NET);
    }
    // Crossbar
    addBox(builder, 'plasterClean', gx, gz, gy + gh - 0.13, gy + gh, 0.14, gw * 2 + 0.14, ux, uz, vx, vz, GOAL_WHITE);
    // Back net panel
    const bx = gx + ux * (sgn * gd), bz = gz + uz * (sgn * gd);
    const n0 = [bx - vx * gw, gy, bz - vz * gw], n1 = [bx + vx * gw, gy, bz + vz * gw];
    const n2 = [bx + vx * gw, gy + gh * 0.85, bz + vz * gw], n3 = [bx - vx * gw, gy + gh * 0.85, bz - vz * gw];
    builder.addQuad('plasterClean', n0, n1, n2, n3, [0, 0], [1, 0], [1, 1], [0, 1], [sgn * ux, 0, sgn * uz], GOAL_NET);
  }
}

function triangulateClayBase(builder, dem, pts, triangulatePolyXZ) {
  function emit(a, b, c) {
    const d2 = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2;
    const ab = d2(a, b), bc = d2(b, c), ca = d2(c, a);
    if (Math.max(ab, bc, ca) > 64) {
      if (bc >= ab && bc >= ca) [a, b, c] = [b, c, a];
      else if (ca >= ab) [a, b, c] = [c, a, b];
      const m = [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5];
      emit(a, m, c);
      emit(m, b, c);
      return;
    }
    builder.addTri(
      'plasterClean',
      [a[0], dem.heightAt(a[0], a[1]) + 0.175, a[1]],
      [b[0], dem.heightAt(b[0], b[1]) + 0.175, b[1]],
      [c[0], dem.heightAt(c[0], c[1]) + 0.175, c[1]],
      [a[0] / 8, a[1] / 8], [b[0] / 8, b[1] / 8], [c[0] / 8, c[1] / 8],
      [0, 1, 0],
      CLAY_RUNOFF
    );
  }
  for (const [ia, ib, ic] of triangulatePolyXZ(pts)) {
    emit(pts[ia], pts[ib], pts[ic]);
  }
}

/**
 * Render real OSM sports pitches (clay tennis courts + football stadium pitches)
 * in Mestská záhrada & Štadión. Returns true if the park polygon's ground surface
 * was fully rendered (so city.js should skip drawing plain parkLawn on top).
 */
export function renderSportsPitch90(pk, pts, roadBuilder, dem, triangulatePolyXZ) {
  if (pk.t !== 'pitch' || pts.length < 4) return false;
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;

  // 1. Mestská záhrada 3-court clay tennis complex (park[163], c ≈ (-1193.9, -247.5))
  if (Math.hypot(cx + 1193.9, cz + 247.5) < 10 && pts.length === 4) {
    triangulateClayBase(roadBuilder, dem, pts, triangulatePolyXZ);
    // p0->p1 = 36.0 m (court length axis), p1->p2 = 47.6 m (row of 3 courts)
    const p0 = pts[0], p1 = pts[1], p2 = pts[2];
    const lu = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    const lv = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const ux = (p1[0] - p0[0]) / lu, uz = (p1[1] - p0[1]) / lu;
    const vx = (p2[0] - p1[0]) / lv, vz = (p2[1] - p1[1]) / lv;
    for (const k of [-1, 0, 1]) {
      const off = k * (lv / 3);
      addTennisCourt(roadBuilder, dem, cx + vx * off, cz + vz * off, ux, uz, vx, vz);
    }
    addPerimeterFence(roadBuilder, dem, pts, 3.0);
    return true;
  }

  // 2. Mestská záhrada single clay tennis court (park[166], c ≈ (-1237.4, -225.6))
  if (Math.hypot(cx + 1237.4, cz + 225.6) < 10 && pts.length === 4) {
    triangulateClayBase(roadBuilder, dem, pts, triangulatePolyXZ);
    // p1->p2 = 35.7 m (court length axis), p0->p1 = 21.2 m (width)
    const p0 = pts[0], p1 = pts[1], p2 = pts[2];
    const lu = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const ux = (p2[0] - p1[0]) / lu, uz = (p2[1] - p1[1]) / lu;
    const vx = -uz, vz = ux;
    addTennisCourt(roadBuilder, dem, cx, cz, ux, uz, vx, vz);
    addPerimeterFence(roadBuilder, dem, pts, 3.0);
    return true;
  }

  // 3. Štadión west clay tennis complex (park[109], c ≈ (-1136.4, 21.3), 4 side-by-side clay courts)
  if (Math.hypot(cx + 1136.4, cz - 21.3) < 15) {
    triangulateClayBase(roadBuilder, dem, pts, triangulatePolyXZ);
    // Long north edge runs from [-1164.0, -10.4] to [-1095.2, 25.9] (~77.8 m, row of 4 courts)
    // Short west edge runs from [-1167.4, -13.9] to [-1185.6, 20.5] (~38.9 m, court length axis)
    const rx = -1095.2 - (-1164.0), rz = 25.9 - (-10.4), rl = Math.hypot(rx, rz);
    const vx = rx / rl, vz = rz / rl;
    const ux = -vz, uz = vx;
    // Center of main rectangular court field inside park[109]
    const bx = -1140.0, bz = 24.5;
    for (const k of [-1.5, -0.5, 0.5, 1.5]) {
      const off = k * 17.5;
      addTennisCourt(roadBuilder, dem, bx + vx * off, bz + vz * off, ux, uz, vx, vz);
    }
    addPerimeterFence(roadBuilder, dem, pts, 3.0);
    return true;
  }

  // 4. MŠK Rimavská Sobota Stadium Football Pitches (park[107] & park[120])
  if (
    pts.length === 4 &&
    (Math.hypot(cx + 976.9, cz - 3.8) < 15 || Math.hypot(cx + 1081.0, cz + 48.4) < 15)
  ) {
    addFootballPitch(roadBuilder, dem, pts);
    // Keep parkLawn grass underneath
    return false;
  }

  return false;
}
