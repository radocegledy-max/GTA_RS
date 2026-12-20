// Measured SRF1 stepped entrances on Kirejevská (#853, #856),
// Dr. V. Clementisa (#850, #935), Por. Ušiaka (#928),
// L. Novomeského 1752/1–11 (#933), and T. Vansovej 1750/1–7 (#927).
//
// On #853, #856, #935 and #928, SRF1 horizontal slices at y=7..18 m prove
// the 4.2–5.0 m front L-projections contain ONLY the 1-storey covered stair
// flights — the upper 8-storey facade sits flush behind them. Just like
// approachShell73 (#4885) and westShell75 (#854), shell90 pulls the render
// outline of those 18 projections back to the main facade plane while
// keeping the original cadastre polygon untouched, so renderStairs builds
// open exterior flights + canopies + railings inside the exact real footprint.
const configs = {
  853: {
    vertices: 37,
    floors: 8,
    street: [3, 9, 15],
    pullBack: true,
    profile: [1.60, 2.00, 1.05, 3.60, 0, .29],
  },
  856: {
    vertices: 64,
    floors: 8,
    street: [29, 35, 41, 47, 53, 59],
    pullBack: true,
    profile: [1.54, 2.20, 1.05, 3.55, 0, .29],
  },
  935: {
    vertices: 36,
    floors: 8,
    street: [2, 26, 32],
    courtyard: [10, 14, 18],
    pullBack: true,
    profile: [1.48, 2.00, 1.05, 3.50, 0, .29],
  },
  928: {
    vertices: 43,
    floors: 8,
    street: [4, 10, 16, 22, 29, 35],
    pullBack: true,
    profile: [1.48, 2.40, 1.05, 3.55, 0, .29],
  },
  850: {
    vertices: 54,
    floors: 8,
    street: [20, 24, 32, 36, 44, 48],
    profile: [1.48, 2.60, 0.95, 0.70, 0, .28],
  },
  // L. Novomeského 1752/1–11: keep existing surveyed split entrances on
  // edges 17, 23, 30, 36, 42, 49 and attach their SRF1 recessed flights.
  933: {
    vertices: 58,
    floors: 8,
    street: [17, 23, 30, 36, 42, 49],
    keepExisting: true,
    profile: [1.48, 2.30, 1.00, 3.45, 0, .29],
  },
  // T. Vansovej 1750/1–7: visually confirmed SRF1 exterior stair flights.
  927: {
    vertices: 56,
    floors: 8,
    street: [1, 5, 13, 17, 26, 35],
    keepExisting: true,
    glazed: true,
    profile: [1.48, 2.40, 1.00, 0, 0, .29],
  },
  // Rožňavská 856/8–12 and 857/14–18: 5-step recessed entrance flights
  // measured in SRF1 (-1.8..0.0 m, rise ~0.85–0.88 m), flush at d=0.
  3328: {
    vertices: 17,
    floors: 5,
    street: [1, 5, 10],
    keepExisting: true,
    profile: [0.85, 2.40, 0.75, 1.90, 0, .27],
  },
  3334: {
    vertices: 20,
    floors: 5,
    street: [5, 10, 14],
    keepExisting: true,
    profile: [0.88, 2.40, 0.75, 1.90, 0, .27],
  },
};

const edgeLen = (b, i) => {
  const n = b.p.length;
  const [x0, z0] = b.p[i];
  const [x1, z1] = b.p[(i + 1) % n];
  return Math.hypot(x1 - x0, z1 - z0);
};

function matchConfig(b) {
  const cfg = configs[b.i];
  if (!cfg || b.c !== 'cinziak' || b.p?.length !== cfg.vertices) return null;
  if (b.series && b.series.floors !== cfg.floors) return null;
  return cfg;
}

export function prepareApproaches90(models) {
  for (const b of models) {
    const cfg = matchConfig(b);
    // Upstream profiles can rebuild entrances on reload. Reapply the measured
    // flags to the current doors even when the block has already been prepared.
    if (!cfg) continue;
    const baseSeries = b.series ?? {floors: cfg.floors, edges: {}};
    const edges = {...(baseSeries.edges ?? {})};
    if (cfg.keepExisting) {
      const entrances = (baseSeries.entrances ?? []).map(d =>
        cfg.street.includes(d.edge) ? {...d, approach90: true} : d
      );
      // Vansovej has offset landing glazing above the six flights.
      if (!cfg.glazed) for (const edge of cfg.street) edges[edge] = {windows: [], cellar: [], balconies: []};
      b.series = {...baseSeries, edges, entrances};
      b.approach90 = true;
      continue;
    }
    const skip = new Set([...cfg.street, ...(cfg.courtyard ?? [])]);
    const entrances = (baseSeries.entrances ?? []).filter(d => !skip.has(d.edge));
    for (const edge of cfg.street) {
      const L = edgeLen(b, edge);
      if (L < 1.8 || L > 5.2) continue;
      edges[edge] = {windows: [], cellar: [], balconies: []};
      entrances.push({edge, x: +(L / 2).toFixed(3), confirmed: true, approach90: true});
    }
    for (const edge of (cfg.courtyard ?? [])) {
      const L = edgeLen(b, edge);
      if (L < 1.8) continue;
      entrances.push({edge, x: +(L / 2).toFixed(3), confirmed: true});
    }
    b.series = {...baseSeries, edges, entrances};
    b.approach90 = true;
  }
}

// Pull the 1-storey stair porch projections of #853, #856, #935 and #928
// back onto the real 8-storey facade line on the render copy only, keeping
// the original cadastre polygon intact for audit and editing.
export function shell90(b) {
  const cfg = matchConfig(b);
  if (!cfg?.pullBack || !b.approach90 || b.shell90) return b;
  const n = b.p.length;
  const p = b.p.map(pt => pt.slice());
  const edges = {...(b.series?.edges ?? {})};
  const entrances = (b.series?.entrances ?? []).map(d => ({...d}));
  for (const i of cfg.street) {
    const endK = (b.i === 928 && i === 22) ? (i + 5) % n : (i + 4) % n;
    const prev = (i - 1 + n) % n;
    const [x0, z0] = p[prev];
    const [x1, z1] = p[endK];
    const span = Math.hypot(x1 - x0, z1 - z0);
    if (span < 3.6 || span > 6.5) return b;
    const tx = (x1 - x0) / span, tz = (z1 - z0) / span;
    const w = Math.min(2.6, Math.max(2.0, edgeLen(b, i)));
    const count = (endK - i + n) % n; // 4 (or 5 for #928 e22)
    // Distribute the retracted vertices cleanly along the main facade line
    // from x0..x1 so edge `i` holds the full width `w` for the stair entrance.
    const pos = [0.06, 0.06 + w];
    const rem = count - 2;
    for (let m = 1; m <= rem; m++) {
      pos.push(0.06 + w + (span - 0.12 - w) * (m / (rem + 1)));
    }
    for (let k = 0; k < count; k++) {
      const vi = (i + k) % n;
      p[vi] = [x0 + tx * pos[k], z0 + tz * pos[k]];
      edges[vi] = {windows: [], cellar: [], balconies: []};
    }
    edges[prev] = {windows: [], cellar: [], balconies: []};
    const door = entrances.find(d => d.edge === i && d.approach90);
    if (door) door.x = +(w / 2).toFixed(3);
  }
  return {...b, p, series: {...b.series, edges, entrances}, shell90: true};
}

export function stairProfile90(b, e) {
  const cfg = matchConfig(b);
  if (!cfg || !cfg.street.includes(e.i)) return;
  const door = b.series?.entrances?.find(d => d.edge === e.i && d.approach90);
  if (!door) return;
  const [rise, span, landing, recess, skin, run] = cfg.profile;
  // On pulled-back shells, the stairs project outward from the flush facade
  // into the exact space previously occupied by the cadastral stair box.
  if (cfg.pullBack && b.shell90) return [rise, span, landing, 0, skin, run];
  return cfg.profile;
}
