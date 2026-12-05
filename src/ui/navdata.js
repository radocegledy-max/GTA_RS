/**
 * Street network + points of interest for the minimap, the full map and the "where am I" label.
 */
export async function loadNav(url) {
  const nav = await (await fetch(url)).json();
  for (const r of nav.roads) {
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
    for (let i = 0; i < r.p.length; i += 2) {
      if (r.p[i] < minX) minX = r.p[i];
      if (r.p[i] > maxX) maxX = r.p[i];
      if (r.p[i + 1] < minZ) minZ = r.p[i + 1];
      if (r.p[i + 1] > maxZ) maxZ = r.p[i + 1];
    }
    r.bb = [minX, minZ, maxX, maxZ];
  }
  nav.memorials = nav.pois.filter((p) => p.kind === 'memorial');

  /** Name of the nearest named street within `max` metres, or ''. */
  nav.streetAt = (x, z, max = 45) => {
    let best = '', bestD = max;
    for (const r of nav.roads) {
      if (!r.n || x < r.bb[0] - bestD || x > r.bb[2] + bestD || z < r.bb[1] - bestD || z > r.bb[3] + bestD) continue;
      for (let i = 0; i + 3 < r.p.length; i += 2) {
        const ax = r.p[i], az = r.p[i + 1], bx = r.p[i + 2], bz = r.p[i + 3];
        const dx = bx - ax, dz = bz - az;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
        const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
        if (d < bestD) {
          bestD = d;
          best = r.n;
        }
      }
    }
    return best;
  };
  return nav;
}

const ROAD_STYLE = {
  primary: ['#f2c14e', 3.2], secondary: ['#e8dfc8', 2.6], tertiary: ['#d9dde3', 2.1], residential: ['#aab2bd', 1.5],
  living_street: ['#aab2bd', 1.3], unclassified: ['#aab2bd', 1.3], pedestrian: ['#c9b79c', 1.6], service: ['#6f7885', 0.9],
  secondary_link: ['#e8dfc8', 1.8],
};

/**
 * Draw the map into a 2D context. The caller sets the transform so that 1 unit = 1 metre and
 * passes the visible world rectangle for culling.
 */
export function drawNav(ctx, nav, view, scale, { minor = true } = {}) {
  const [x0, z0, x1, z1] = view;
  const line = (p) => {
    ctx.beginPath();
    ctx.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
    ctx.stroke();
  };
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.strokeStyle = '#3b6f8c';
  ctx.lineWidth = 14;
  for (const w of nav.water) line(w);
  ctx.strokeStyle = '#4a4f57';
  ctx.lineWidth = Math.max(1.2 / scale, 2);
  ctx.setLineDash([8, 8]);
  for (const r of nav.rail) line(r);
  ctx.setLineDash([]);
  for (const pass of ['service', 'other']) {
    for (const r of nav.roads) {
      if ((r.t === 'service') !== (pass === 'service')) continue;
      if (r.t === 'service' && !minor) continue;
      if (r.bb[2] < x0 || r.bb[0] > x1 || r.bb[3] < z0 || r.bb[1] > z1) continue;
      const [color, px] = ROAD_STYLE[r.t] || ROAD_STYLE.residential;
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(r.w, px / scale);
      line(r.p);
    }
  }
}
