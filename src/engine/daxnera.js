import earcut from 'earcut';
import { Color } from 'three';

// Nám. Š. M. Daxnera 413/1A — Hotel Zlatý býk (****).
// Registered SRF1 returns (48,189 pts) in local coordinates relative to (-70, 113), yaw 0.701.
// Real exterior geometry verified against SRF1 & ground photography:
// - 2-storey white ribbed modernist podium (7.65 m) with continuous horizontal ribbon glazing,
//   ground-floor colonnade pillars, and dark-bronze projecting entrance canopy.
// - Six stepped roof bays. SRF1 has a second copy of the same edges
//   ~5 m higher, shifted laterally ~1 m. Keep the lower continuous
//   profile. The mast tip is an estimate, not the top of the lift core.
// - Recessed open hotel loggias on every floor with projecting white concrete slabs,
//   dark forest-green balcony railings, and pale sage-cream recessed room walls.
const eave = 33.4, peak = 38.1;
const C_WHITE = new Color('#eef1f3').toArray();
const C_CREAM = new Color('#e6e8e9').toArray();
const C_LOGGIA = new Color('#bbd2bc').toArray(); // pale mint/sage-green recessed balcony plaster
const C_RAIL = new Color('#7d868d').toArray();   // grey balcony railings (v74, photograph 2119_0)
const C_SLOPE = new Color('#dcdfe8').toArray();  // pale sheet on the stepped slopes (v74)
const C_JOINT = new Color('#6a6d7a').toArray();
const C_LETTER = new Color('#7f8188').toArray();
const C_TENT = new Color('#e8dfcb').toArray();
const C_TEAL = new Color('#5f9a94').toArray();
const C_TEALDARK = new Color('#234a47').toArray();
const C_YARD = new Color('#a9a9b0').toArray();
const C_BRONZE = new Color('#422e20').toArray();
const C_GOLD = new Color('#e6b635').toArray();
const C_PLINTH = new Color('#585d63').toArray();
const C_DARK = new Color('#272c32').toArray();

export function prepareDaxnera(models) {
  for (const b of models) {
    if (b.i !== 2119 || b.zbgis || b.square || b.p?.length !== 10 || b.ho?.length) continue;
    b.daxnera = true;
    b.h = eave;
    b.rf = { m: 'flat' };
    b.surveyRidge = peak;
    b.rise = +(peak - eave).toFixed(2);
    b.calibrated = false;
    b.estimate = { source: 'scan', h: eave };
  }
}

export function renderDaxnera(b, builder) {
  const base = b.yg + 0.14, scale = b.h / eave;
  const y = h => base + (h > 0 ? h * scale : h);
  const c = Math.cos(0.701), s = Math.sin(0.701);
  const world = (u, v) => [-70 + c * u + s * v, 113 - s * u + c * v];
  const rect = (l, r, n, f) => [world(l, n), world(l, f), world(r, f), world(r, n)];
  const plaster = 'plasterClean', metal = 'anthraciteMetal', glass = 'shopGlass', white = 'trimWhite';
  const up = [0, 1, 0];

  function cap(p, h, key = 'roofBitumen', normal = up, color = null) {
    const indices = earcut(p.flat());
    const pts = p.map(([x, z]) => [x, y(h), z]), uv = p.map(([x, z]) => [x / 4, z / 4]);
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i], d = indices[i + 1], e = indices[i + 2];
      builder.addTri(key, pts[a], pts[d], pts[e], uv[a], uv[d], uv[e], normal, color, true);
    }
  }

  function walls(p, draw) {
    p.forEach(([x, z], i) => {
      const [x2, z2] = p[(i + 1) % p.length], L = Math.hypot(x2 - x, z2 - z);
      if (L < 0.01) return;
      const tx = (x2 - x) / L, tz = (z2 - z) / L;
      const at = (u, h, d = 0) => [x + tx * u - tz * d, y(h), z + tz * u + tx * d];
      function face(key, lo, hi, d = 0, l = 0, r = L, col = null) {
        if (r <= l || hi <= lo) return;
        const w = (r - l) / 3, hh = (hi - lo) / 3;
        builder.addQuad(
          key, at(l, lo, d), at(r, lo, d), at(r, hi, d), at(l, hi, d),
          [0, 0], [w, 0], [w, hh], [0, hh], [-tz, 0, tx], col, true
        );
      }
      function ribbon(lo, hi, n, frameWhite = true) {
        face(glass, lo, hi, -0.02);
        face(frameWhite ? white : metal, hi - 0.10, hi, 0.024, 0, L, frameWhite ? C_WHITE : null);
        face(white, lo, lo + 0.08, 0.032, 0, L, C_WHITE);
        for (let j = 0; j <= n; j++) {
          const u = 0.04 + (L - 0.08) * j / n;
          face(frameWhite ? white : metal, lo, hi, 0.038, u - 0.035, u + 0.035, frameWhite ? C_WHITE : null);
        }
      }
      draw(i, L, face, ribbon, at, tx, tz);
    });
  }

  function solid(p, lo, hi, key, col = null) {
    walls(p, (_i, _L, face) => face(key, lo, hi, 0, 0, _L, col));
    cap(p, hi, key, up, col);
  }

  // 1. Two-storey modernist white podium (7.65 m) with horizontal white-framed ribbon glazing & arcade
  const deck = 7.65;
  // v74: the storey above the ground ends at u=-22.3. West of it lies an open
  // terrace under four tents: photograph 2119_0, the orthophoto and the lidar
  // (floor about 4.4 m, tents 7.2-9.0 m) agree, there is no third storey.
  const cut = -22.3, crown = 8.15;
  const main = [...b.p.slice(0, 7), world(cut, -12.48), world(cut, 12.49)];
  // Glazing of the restaurant behind the terrace.
  function upperWest(L, face) {
    face(plaster, -3, 5.0, 0, 0, L, C_WHITE);
    face(plaster, 5.0, 7.5, -0.02, 0, L, C_TEALDARK);
    for (let u = 0; u <= L; u += L / 14) face(metal, 5.0, 7.5, 0.02, Math.max(0, u - 0.04), Math.min(L, u + 0.04));
    face(plaster, 7.5, crown, 0.04, 0, L, C_WHITE);
    face(metal, crown - 0.1, crown, 0.06);
  }
  // Yard side: white upper wall with a green glazed corner and short window
  // strips, a dark canopy along the whole length, a grey wall below.
  function south(L, face, at, tx, tz) {
    face(plaster, -3, 4.5, 0, 0, L, C_YARD);
    for (const u of [16, 19.2, 24.5, 27.5, 33, 38.5]) face(glass, 2.7, 3.7, 0.02, u, u + 1.5);
    face(plaster, 4.5, crown, 0.04, 0, L, C_WHITE);
    face(metal, crown - 0.1, crown, 0.06);
    face(plaster, 5.65, 7.5, 0.05, 0.12, 6, C_TEAL);
    for (let k = 0; k <= 7; k++) face(white, 5.65, 7.5, 0.07, 0.12 + 5.8 * k / 7, 0.2 + 5.8 * k / 7, C_WHITE);
    for (const [l, r] of [[6.5, 12.7], [13.3, 16.4], [20.1, 25.8], [26.7, 32.8], [34, 39.5]]) {
      face(glass, 6.75, 7.5, 0.05, l, r);
      const n = Math.round((r - l) / 1.05);
      for (let k = 0; k <= n; k++) face(white, 6.75, 7.5, 0.07, Math.max(l, l + (r - l) * k / n - 0.05), Math.min(r, l + (r - l) * k / n + 0.05), C_WHITE);
    }
    const out = 1.6, q = (h, d) => [at(0, h, d), at(L, h, d)];
    const [a0, a1] = q(4.92, 0), [b0, b1] = q(4.92, out), [c0, c1] = q(4.6, 0), [d0, d1] = q(4.6, out);
    const uv = [[0, 0], [9, 0], [9, 1], [0, 1]];
    builder.addQuad(plaster, d0, d1, b1, b0, ...uv, [-tz, 0, tx], C_PLINTH, true);
    builder.addQuad(metal, a0, a1, b1, b0, ...uv, up, null, true);
    builder.addQuad(plaster, c0, c1, d1, d0, ...uv, [0, -1, 0], C_DARK, true);
    builder.addQuad(plaster, c0, d0, b0, a0, ...uv, [-tx, 0, -tz], C_DARK, true);
    builder.addQuad(plaster, c1, d1, b1, a1, ...uv, [tx, 0, tz], C_DARK, true);
  }
  walls(main, (i, L, face, ribbon, at, tx, tz) => {
    if (i === 7) return upperWest(L, face);
    if (i === 8) return south(L, face, at, tx, tz);
    if (i >= 7) i = 9;
    if (L < 7 || (b.f?.[i] & 1)) {
      face(plaster, -3, deck, 0, 0, L, C_CREAM);
      return;
    }
    const panes = Math.max(4, Math.round(L / 1.55));
    face(plaster, -3, 0.28, 0, 0, L, C_PLINTH);
    face(glass, 0.28, 3.02, -0.35);
    const cols = Math.max(2, Math.round(L / 4.4));
    for (let k = 0; k <= cols; k++) {
      const u = (L * k) / cols;
      const hw = (k === 0 || k === cols) ? 0.24 : 0.18;
      face(plaster, 0.28, 3.08, 0.02, Math.max(0, u - hw), Math.min(L, u + hw), C_WHITE);
    }
    face(plaster, 3.02, 4.18, 0.04, 0, L, C_WHITE);
    face(metal, 4.14, 4.20, 0.055);
    ribbon(4.18, 6.08, panes, true);
    face(plaster, 6.08, deck, 0.04, 0, L, C_WHITE);
    face(plaster, deck, crown, 0.04, 0, L, C_WHITE);
    face(metal, crown - 0.1, crown, 0.06);

    // Flush dark-brown & gold "HOTEL ZLATÝ BÝK" sign under the soffit on the real square-facing front (edge 6)
    if (i === 6 && L > 45) {
      const sl = 4.2, sr = 16.5;
      face(plaster, 2.38, 3.12, 0.12, sl, sr, C_BRONZE);
      face(plaster, 2.60, 2.94, 0.15, sl + 0.9, sr - 0.9, C_GOLD);
    }
  });
  cap(main, deck);

  // The terrace: recessed dark ground floor, white parapet band, four tents.
  const terrace = [world(cut, -12.48), b.p[7], b.p[8], b.p[9], world(cut, 12.49)];
  walls(terrace, (i, L, face) => {
    if (i === 4) return;
    face(plaster, -3, 0.28, 0, 0, L, C_PLINTH);
    face(glass, 0.28, 4.3, -0.35);
    const cols = Math.max(1, Math.round(L / 5.2));
    for (let k = 0; k <= cols; k++) {
      const u = L * k / cols;
      face(plaster, 0.28, 4.3, 0.02, Math.max(0, u - 0.2), Math.min(L, u + 0.2), C_DARK);
    }
  });
  cap(terrace, 4.4, 'roofFlatWhite');
  cap(terrace, 4.25, 'roofSoffit', [0, -1, 0]);
  for (const q of [rect(-29.4, -29.14, -12.5, 12.5), rect(-29.14, cut, -12.52, -12.28), rect(-29.14, cut, 12.26, 12.5)]) {
    solid(q, 4.2, 5.55, plaster, C_WHITE);
    solid(q, 5.55, 5.62, metal);
  }
  for (const v of [-8.9, -2.95, 3.0, 8.95]) {
    const l = -28.9, r = -22.9, n = v - 2.9, f = v + 2.9, e = [[l, n], [l, f], [r, f], [r, n]];
    for (const [u, w] of e) solid(rect(Math.min(u, r - 0.08), Math.min(u, r - 0.08) + 0.08, Math.min(w, f - 0.08), Math.min(w, f - 0.08) + 0.08), 4.4, 7.2, metal);
    walls(rect(l, r, n, f), (_i, L, face) => face(plaster, 7.0, 7.45, 0, 0, L, C_TENT));
    const top = (() => { const [x, z] = world(-25.9, v); return [x, y(9), z]; })();
    e.forEach(([u, w], k) => {
      const [u2, w2] = e[(k + 1) % 4], [x, z] = world(u, w), [x2, z2] = world(u2, w2);
      builder.addTri(plaster, [x, y(7.45), z], [x2, y(7.45), z2], top, [0, 0], [1, 0], [0.5, 1], up, C_TENT, true);
      builder.addTri(plaster, [x, y(7.4), z], [x2, y(7.4), z2], [top[0], y(8.95), top[2]], [0, 0], [1, 0], [0.5, 1], [0, -1, 0], C_TENT, true);
    });
  }

  // 2. Iconic 6-bay tower verified 1:1 against real_fontana_daxnera.jpg & zoom_zlaty_byk.jpg:
  //    - Dark recessed mezzanine ribbon window strip (deck..9.52 m) directly under the lowest balcony slab
  //    - Exact floor counts [2, 3, 4, 5, 6, 6] across bays 0..5 (right -> left)
  //    - Crisp 6-tooth stepped white sawtooth triangular roof gables rising right-to-left over every bay
  //    - Pale sage-green recessed walls, dark green railings
  const axis = i => -0.59 + 3.625 * i;
  const mezz = rect(-0.52, 21.10, -7.25, 7.50);
  walls(mezz, (side, L, face, ribbon) => {
    if (side === 1 || side === 3) {
      face(plaster, deck, 7.95, 0, 0, L, C_DARK);
      ribbon(7.95, 9.28, 14, false);
      face(plaster, 9.28, 9.52, 0.03, 0, L, C_WHITE);
    } else {
      face(plaster, deck, 9.52, 0, 0, L, C_DARK);
    }
  });
  cap(mezz, 9.52, 'roofFlatWhite');
  // Overhanging crisp white soffit beam supporting the 6-bay balcony tower
  solid(rect(-0.74, 21.32, -7.77, 8.03), 9.52, 10.14, plaster, C_WHITE);

  const BAY_FLOORS = [2, 3, 4, 5, 6, 6]; // verified exact count from zoom_zlaty_byk.jpg
  const bayTopH = i => 10.14 + BAY_FLOORS[i] * 2.83;
  // Each bay i=0..5 has a stepped white right-triangle sawtooth gable (low on right uL, high on left uR)
  const gableLo = i => bayTopH(i) + (i === 5 ? 2.55 : 0.72);
  const gableHi = i => Math.min(eave, bayTopH(i) + (i === 5 ? 6.45 : 3.72));

  for (let i = 0; i < 7; i++) {
    const u = axis(i);
    const rib = rect(u - 0.14, u + 0.14, -7.76, 8.04);
    const topH = i === 0 ? gableLo(0) : (i === 6 ? gableHi(5) : Math.max(gableHi(i - 1), gableLo(i)));
    walls(rib, (side, L, face) => {
      if (i === 0 && side === 0) {
        face(plaster, 9.52, topH, 0, 0, 7.36, C_WHITE);
        face(metal, 9.52, topH, 0, 7.36, 9.15);
        face(plaster, 9.52, topH, 0, 9.15, L, C_WHITE);
      } else {
        face(plaster, 9.52, topH, 0, 0, L, C_WHITE);
      }
    });
    cap(rib, topH, 'roofFlatWhite');
    if (i === 6) break;

    const floorCount = BAY_FLOORS[i];
    const uL = u + 0.13, uR = axis(i + 1) - 0.13;
    const outerSlab = rect(uL, uR, -7.22, 7.46);
    const innerCore = rect(uL, uR, -6.28, 6.52);
    const h = bayTopH(i);

    // Recessed pale mint/sage-green hotel walls & crisp white-framed twin windows + door
    walls(innerCore, (side, L, face) => {
      if (side === 0 || side === 2) return;
      for (let j = 0; j < floorCount; j++) {
        const st = 10.14 + j * 2.83;
        face(plaster, st, st + 2.83, 0, 0, L, C_LOGGIA);
        const pad = 0.26;
        face(glass, st + 0.35, st + 2.42, 0.02, pad, L - pad);
        face(white, st + 0.32, st + 2.46, 0.036, pad - 0.05, pad + 0.05, C_WHITE);
        face(white, st + 0.32, st + 2.46, 0.036, L - pad - 0.05, L - pad + 0.05, C_WHITE);
        face(white, st + 0.32, st + 2.46, 0.036, L * 0.50 - 0.04, L * 0.50 + 0.04, C_WHITE);
        face(white, st + 2.38, st + 2.46, 0.036, pad, L - pad, C_WHITE);
        face(white, st + 0.32, st + 0.40, 0.036, pad, L - pad, C_WHITE);
      }
    });

    // Projecting white concrete floor slabs, grey railings
    walls(outerSlab, (side, L, face) => {
      if (side === 0 || side === 2) return;
      for (let j = 0; j < floorCount; j++) {
        const st = 10.14 + j * 2.83;
        face(plaster, st, st + 0.22, 0.02, 0, L, C_WHITE);
        face(plaster, st + 0.22, st + 1.02, 0.01, 0, L, C_RAIL);
        face(metal, st + 1.00, st + 1.08, 0.03, 0, L);
        for (let m = 1; m <= 3; m++) {
          const xm = (L * m) / 4;
          face(metal, st + 0.22, st + 1.02, 0.03, xm - 0.024, xm + 0.024);
        }
        face(plaster, st + 2.66, st + 2.83, 0.02, 0, L, C_WHITE);
      }
    });

    // Stepped white sawtooth triangular roof gable over bay i (low at right uL, high vertical step at left uR)
    const yLo = gableLo(i);
    const yHi = gableHi(i);
    const bottom = outerSlab.map(([x, z]) => [x, y(h), z]);
    const roof = outerSlab.map(([x, z], k) => [x, y(k < 2 ? yLo : yHi), z]);
    for (const j of [1, 3]) {
      const next = (j + 1) % 4;
      builder.addQuad(
        plaster, bottom[j], bottom[next], roof[next], roof[j],
        [0, 0], [1, 0], [1, 1], [0, 1.2], j === 1 ? [s, 0, c] : [-s, 0, -c], C_WHITE, true
      );
    }
    // Crisp white vertical side-cheeks closing each sawtooth step
    builder.addQuad(
      plaster, bottom[2], bottom[3], roof[3], roof[2],
      [0, 0], [1, 0], [1, 1], [0, 1], [c, 0, -s], C_WHITE, true
    );
    builder.addQuad(
      plaster, bottom[0], bottom[1], roof[1], roof[0],
      [0, 0], [1, 0], [1, 1], [0, 1], [-c, 0, s], C_WHITE, true
    );
    builder.addQuad(plaster, ...roof, [0, 0], [0, 4], [1, 4], [1, 0], up, C_SLOPE, true);
    // Shaded joint along the foot of every step.
    const lift = ([x, h, z]) => [x, h + 0.03, z], mixR = (p, q, t) => p.map((v, k) => v + (q[k] - v) * t);
    builder.addQuad(plaster, lift(roof[0]), lift(roof[1]), lift(mixR(roof[1], roof[2], 0.15)), lift(mixR(roof[0], roof[3], 0.15)),
      [0, 0], [4, 0], [4, .1], [0, .1], up, C_JOINT, true);
  }

  // The face at u=13.9, v=-1.3..8.0 is visible to 33.3 m. The
  // offset upper returns extend to v=9.3 beyond the south slab.
  const core = rect(13.90, 19.85, -1.34, 8.00);
  solid(core, 28.20, eave - .35, plaster, C_WHITE);
  cap(core, 28.20, 'roofSoffit', [0, -1, 0]);
  const coping = rect(13.82, 19.93, -1.42, 8.08);
  solid(coping, eave - .35, eave, 'roofFlatWhite');
  cap(coping, eave - .35, 'roofSoffit', [0, -1, 0]);
  // Two rows of flat grey letters on the west side, drawn as plain bars (v74).
  walls(core, (side, L, face) => {
    if (side === 0) {
      for (const [lo, hi, n, l, r] of [[eave - 2.0, eave - 1.2, 5, .34, .66], [eave - 3.3, eave - 2.4, 8, .24, .8]])
        for (let k = 0; k < n; k++) {
          const w = L * (r - l) / n;
          face(plaster, lo, hi, 0.06, L * l + k * w, L * l + (k + .72) * w, C_LETTER);
        }
    }
  });
  // Slender rooftop steel communications lattice mast (clearly visible in zoom_zlaty_byk.jpg)
  const mast = rect(16.65, 16.87, 1.65, 1.87);
  solid(mast, eave, peak, metal);
}
