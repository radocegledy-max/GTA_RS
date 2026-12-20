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
const C_RAIL = new Color('#264538').toArray();   // dark forest-green horizontal balcony railings
const C_GERANIUM = new Color('#b51a4e').toArray(); // signature magenta-red geranium flower boxes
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
  walls(b.p, (i, L, face, ribbon) => {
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
    face(metal, deck - 0.14, deck, 0.06);

    // Flush dark-brown & gold "HOTEL ZLATÝ BÝK" sign under the soffit on the real square-facing front (edge 6)
    if (i === 6 && L > 45) {
      const sl = 4.2, sr = 16.5;
      face(plaster, 2.38, 3.12, 0.12, sl, sr, C_BRONZE);
      face(plaster, 2.60, 2.94, 0.15, sl + 0.9, sr - 0.9, C_GOLD);
    }
  });
  cap(b.p, deck);

  // West 3rd-floor terrace wing
  const west = rect(-29.02, -22.3, -11.88, 12.05);
  walls(west, (i, L, face, ribbon) => {
    face(plaster, deck, 8.98, 0, 0, L, C_WHITE);
    ribbon(8.98, 10.82, Math.max(3, Math.round(L / 1.5)), true);
    face(plaster, 10.82, 12.44, 0, 0, L, C_WHITE);
    face(metal, 12.32, 12.44, 0.04);
  });
  cap(west, 12.44, 'roofFlatWhite');

  // 2. Iconic 6-bay tower verified 1:1 against real_fontana_daxnera.jpg & zoom_zlaty_byk.jpg:
  //    - Dark recessed mezzanine ribbon window strip (deck..9.52 m) directly under the lowest balcony slab
  //    - Exact floor counts [2, 3, 4, 5, 6, 6] across bays 0..5 (right -> left)
  //    - Crisp 6-tooth stepped white sawtooth triangular roof gables rising right-to-left over every bay
  //    - Pale sage-green recessed walls, dark green railings & magenta-red geranium flower boxes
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

    // Projecting white concrete floor slabs, dark forest-green railings & magenta-red geranium boxes
    walls(outerSlab, (side, L, face) => {
      if (side === 0 || side === 2) return;
      for (let j = 0; j < floorCount; j++) {
        const st = 10.14 + j * 2.83;
        face(plaster, st, st + 0.22, 0.02, 0, L, C_WHITE);
        face(plaster, st + 0.22, st + 1.02, 0.01, 0, L, C_RAIL);
        face(metal, st + 1.00, st + 1.08, 0.03, 0, L);
        // Signature magenta-red geranium flower troughs hanging along balcony railings (zoom_zlaty_byk.jpg)
        face(plaster, st + 0.72, st + 1.18, 0.14, 0.18, L - 0.18, C_GERANIUM);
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
    builder.addQuad('roofBitumen', ...roof, [0, 0], [0, 4], [1, 4], [1, 0], up, null, true);
  }

  // The face at u=13.9, v=-1.3..8.0 is visible to 33.3 m. The
  // offset upper returns extend to v=9.3 beyond the south slab.
  const core = rect(13.90, 19.85, -1.34, 8.00);
  solid(core, 28.20, eave - .35, plaster, C_WHITE);
  cap(core, 28.20, 'roofSoffit', [0, -1, 0]);
  const coping = rect(13.82, 19.93, -1.42, 8.08);
  solid(coping, eave - .35, eave, 'roofFlatWhite');
  cap(coping, eave - .35, 'roofSoffit', [0, -1, 0]);
  // Subtle gold crest ONLY on the east/right side return as in real_fontana_daxnera.jpg
  walls(core, (side, L, face) => {
    if (side === 0) {
      face(plaster, eave - 1.94, eave - .44, 0.05, L * 0.30, L * 0.70, C_GOLD);
    }
  });
  // Slender rooftop steel communications lattice mast (clearly visible in zoom_zlaty_byk.jpg)
  const mast = rect(16.65, 16.87, 1.65, 1.87);
  solid(mast, eave, peak, metal);
}
