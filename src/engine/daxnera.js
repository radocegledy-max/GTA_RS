import earcut from 'earcut';
import { Color } from 'three';

// Nám. Š. M. Daxnera 413/1A — Hotel Zlatý býk (****).
// Registered SRF1 returns (48,189 pts) in local coordinates relative to (-70, 113), yaw 0.701.
// Real exterior geometry verified against SRF1 & ground photography:
// - 2-storey white ribbed modernist podium (7.65 m) with continuous horizontal ribbon glazing,
//   ground-floor colonnade pillars, and dark-bronze projecting entrance canopy.
// - 6-bay tower with continuous diagonal white sloped roofline rising smoothly across ALL bays
//   to the sharp triangular peak (36.1 m) + central rooftop elevator core (38.1 m) & antenna mast.
// - Recessed open hotel loggias on every floor with projecting white concrete slabs,
//   dark forest-green balcony railings, and pale sage-cream recessed room walls.
const eave = 33.4, peak = 38.1;
const C_WHITE = new Color('#eef0f2').toArray();
const C_CREAM = new Color('#e4e7e8').toArray();
const C_LOGGIA = new Color('#c5d1bf').toArray();
const C_RAIL = new Color('#243931').toArray();
const C_BRONZE = new Color('#473527').toArray();
const C_GOLD = new Color('#e6b83e').toArray();
const C_PLINTH = new Color('#585d63').toArray();
const C_DARK = new Color('#2b3036').toArray();

export function prepareDaxnera(models) {
  for (const b of models) {
    if (b.i !== 2119 || b.zbgis || b.square || b.p?.length !== 10 || b.ho?.length) continue;
    b.daxnera = true;
    b.h = eave;
    b.rf = { m: 'flat' };
    b.surveyRidge = peak;
    b.rise = 4.7;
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

  // 1. Two-storey modernist white podium (7.65 m) with horizontal ribbed fascia bands & colonnade.
  const deck = 7.65;
  walls(b.p, (i, L, face, ribbon) => {
    if (L < 7 || (b.f?.[i] & 1)) {
      face(plaster, -3, deck, 0, 0, L, C_CREAM);
      return;
    }
    const panes = Math.max(4, Math.round(L / 1.55));
    // Dark granite base curb
    face(plaster, -3, 0.28, 0, 0, L, C_PLINTH);
    // Ground-floor recessed shop & hotel lobby arcade with crisp white colonnade pillars
    face(glass, 0.28, 2.95, -0.35);
    const cols = Math.max(2, Math.round(L / 4.2));
    for (let k = 0; k <= cols; k++) {
      const u = (L * k) / cols;
      const hw = (k === 0 || k === cols) ? 0.24 : 0.18;
      face(plaster, 0.28, 3.05, 0.02, Math.max(0, u - hw), Math.min(L, u + hw), C_WHITE);
    }
    // Crisp white ribbed spandrel band between ground & 1st floor
    face(plaster, 2.95, 4.18, 0.04, 0, L, C_WHITE);
    face(metal, 4.14, 4.20, 0.055);
    // Continuous 1st-floor restaurant/conference ribbon windows with white frames
    ribbon(4.18, 6.02, panes, true);
    // Tall crisp white upper parapet fascia
    face(plaster, 6.02, deck, 0.04, 0, L, C_WHITE);
    face(metal, deck - 0.14, deck, 0.06);

    // Signature dark-bronze projecting entrance canopy along the main front (longest square-facing wall)
    if (L > 35 && i === 0) {
      const cl = L * 0.22, cr = L * 0.48;
      face(plaster, 2.95, 4.15, 1.85, cl, cr, C_BRONZE);
      face(plaster, 3.32, 3.82, 1.89, cl + 1.1, cr - 1.1, C_GOLD);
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

  // 2. Iconic 6-bay sloped tower with recessed open balconies & continuous diagonal roofline
  const axis = i => -0.59 + 3.625 * i;
  solid(rect(-0.74, 21.32, -7.77, 8.03), deck, 9.52, plaster, C_WHITE);

  // Smooth continuous diagonal crest line across all 6 bays (matches real photo & SRF1 crests)
  // Low east/right end (i=0) -> sharp triangular peak at west/left end (i=6)
  const ribTop = i => 18.2 + i * 2.98; // 18.2, 21.18, 24.16, 27.14, 30.12, 33.10, 36.08 m

  for (let i = 0; i < 7; i++) {
    const u = axis(i);
    const rib = rect(u - 0.145, u + 0.145, -7.76, 8.04);
    const topH = ribTop(i);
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

    // Floor count rises smoothly from 3 floors (bay 0) to 7 floors (bays 4 & 5)
    const floorCount = Math.min(7, 3 + i);
    const uL = u + 0.13, uR = axis(i + 1) - 0.13;
    const outerSlab = rect(uL, uR, -7.22, 7.46);
    const innerCore = rect(uL, uR, -6.28, 6.52); // 0.94 m recessed open loggia wall!
    const h = 10.14 + floorCount * 2.83;

    // Recessed sage-cream room walls & crisp white-framed balcony windows/doors
    walls(innerCore, (side, L, face) => {
      if (side === 0 || side === 2) return;
      face(plaster, 9.52, 10.14, 0, 0, L, C_DARK);
      for (let j = 0; j < floorCount; j++) {
        const st = 10.14 + j * 2.83;
        // Pale sage-cream recessed room wall
        face(plaster, st, st + 2.83, 0, 0, L, C_LOGGIA);
        // White-framed balcony door + window opening inside the recessed loggia
        const pad = 0.28;
        face(glass, st + 0.35, st + 2.42, 0.02, pad, L - pad);
        face(white, st + 0.32, st + 2.46, 0.035, pad - 0.05, pad + 0.05, C_WHITE);
        face(white, st + 0.32, st + 2.46, 0.035, L - pad - 0.05, L - pad + 0.05, C_WHITE);
        face(white, st + 0.32, st + 2.46, 0.035, L * 0.52 - 0.04, L * 0.52 + 0.04, C_WHITE);
        face(white, st + 2.38, st + 2.46, 0.035, pad, L - pad, C_WHITE);
        face(white, st + 0.32, st + 0.40, 0.035, pad, L - pad, C_WHITE);
      }
    });

    // Projecting white concrete floor slabs & dark forest-green horizontal balcony railings
    walls(outerSlab, (side, L, face) => {
      if (side === 0 || side === 2) return;
      face(metal, 9.52, 10.14);
      for (let j = 0; j < floorCount; j++) {
        const st = 10.14 + j * 2.83;
        // Projecting white balcony slab edge
        face(plaster, st, st + 0.24, 0.02, 0, L, C_WHITE);
        // Dark forest-green balcony parapet railing (signature look of Hotel Zlatý býk!)
        face(plaster, st + 0.24, st + 1.06, 0.01, 0, L, C_RAIL);
        // Top metal handrail
        face(metal, st + 1.04, st + 1.12, 0.03, 0, L);
        // Vertical dark railing dividers
        for (let m = 1; m <= 3; m++) {
          const xm = (L * m) / 4;
          face(metal, st + 0.24, st + 1.06, 0.03, xm - 0.025, xm + 0.025);
        }
        // Soffit beam under next slab
        face(plaster, st + 2.66, st + 2.83, 0.02, 0, L, C_WHITE);
      }
    });

    // Continuous white triangular/diagonal sloped roofline spanning ALL 6 bays (i = 0..5)
    // Low edge matches ribTop(i), high edge matches ribTop(i + 1)
    const yLo = Math.max(h + 0.35, ribTop(i));
    const yHi = Math.max(h + 2.95, ribTop(i + 1));
    const bottom = outerSlab.map(([x, z]) => [x, y(h), z]);
    const roof = outerSlab.map(([x, z], k) => [x, y(k < 2 ? yLo : yHi), z]);
    for (const j of [1, 3]) {
      const next = (j + 1) % 4;
      builder.addQuad(
        plaster, bottom[j], bottom[next], roof[next], roof[j],
        [0, 0], [1, 0], [1, 1], [0, 1.2], j === 1 ? [s, 0, c] : [-s, 0, -c], C_WHITE, true
      );
    }
    builder.addQuad('roofBitumen', ...roof, [0, 0], [0, 4], [1, 4], [1, 0], up, null, true);
  }

  // 3. Rooftop elevator core shaft + iconic HOTEL ZLATÝ BÝK top panel & slender antenna mast
  const core = rect(13.71, 21.31, -1.34, 8.56);
  solid(core, 29.89, 37.85, plaster, C_WHITE);
  cap(core, 29.89, 'roofSoffit', [0, -1, 0]);
  const coping = rect(13.62, 21.40, -1.43, 8.65);
  solid(coping, 37.85, peak, 'roofFlatWhite');
  cap(coping, 37.85, 'roofSoffit', [0, -1, 0]);
  // Gold hotel crest panel on the south/west face of the rooftop shaft
  walls(core, (side, L, face) => {
    if (side === 1 || side === 3) {
      face(plaster, 34.4, 36.6, 0.08, L * 0.22, L * 0.78, C_GOLD);
    }
  });
  // Slender rooftop steel communications mast (clearly visible in real photo)
  const mast = rect(17.38, 17.64, 3.45, 3.71);
  solid(mast, peak, peak + 5.8, metal);
}
