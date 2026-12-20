import { renderCentreRoof49 } from './centreRoofs49.js';
import { Color } from 'three';

// Nám. Š. M. Daxnera low modern glass pavilion (#3144, súp. č. 4760, 6.34 x 29.9 m)
// alongside Knižnica Mateja Hrebendu (#2169): full-height dark-framed glass curtain
// wall with rhythmic anthracite vertical mullions, low stone plinth, and dark coping.

const PLINTH_DARK = new Color('#474b52').toArray();
const FASCIA_DARK = new Color('#30363f').toArray();
const ROOF_GRAVEL = new Color('#5b6068').toArray();

export function renderGlassPavilion90(b, builder, base, dem, colliderGrid, triangulateEarcut) {
  if (!b.glassPavilion90 || !b.p?.length) return false;
  const pts = b.p;
  colliderGrid.addPolygon(pts);
  const h = b.h || 3.85;
  const yTop = base + h;
  const yFascia = yTop - 0.44;
  const yPlinth = base + 0.34;
  const yTransom = base + 2.58;

  for (let i = 0; i < pts.length; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[(i + 1) % pts.length];
    const dx = x1 - x0, dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.2) continue;
    const tx = dx / len, tz = dz / len;
    const n = [-tz, 0, tx];
    const g0 = Math.min(dem.heightAt(x0, z0), dem.heightAt(x1, z1)) - 0.4;

    // Low dark plinth curb
    builder.addQuad(
      'plasterClean',
      [x0, g0, z0], [x1, g0, z1], [x1, yPlinth, z1], [x0, yPlinth, z0],
      [0, 0], [len / 3, 0], [len / 3, 0.3], [0, 0.3],
      n, PLINTH_DARK
    );
    // Upper anthracite roof fascia band
    builder.addQuad(
      'plasterClean',
      [x0, yFascia, z0], [x1, yFascia, z1], [x1, yTop, z1], [x0, yTop, z0],
      [0, 0], [len / 3, 0], [len / 3, 0.2], [0, 0.2],
      n, FASCIA_DARK
    );

    // Full-height dark reflective glass curtain wall
    const rx = -n[0] * 0.03, rz = -n[2] * 0.03;
    builder.addQuad(
      'shopGlass',
      [x0 + rx, yPlinth, z0 + rz],
      [x1 + rx, yPlinth, z1 + rz],
      [x1 + rx, yFascia, z1 + rz],
      [x0 + rx, yFascia, z0 + rz],
      [0, 0], [len / 2.2, 0], [len / 2.2, 1], [0, 1],
      n
    );

    // Horizontal aluminum transom bar & sill/head rails
    const ox = n[0] * 0.025, oz = n[2] * 0.025;
    for (const [ya, yb] of [[yPlinth, yPlinth + 0.07], [yTransom, yTransom + 0.08], [yFascia - 0.07, yFascia]]) {
      builder.addQuad(
        'anthraciteMetal',
        [x0 + ox, ya, z0 + oz], [x1 + ox, ya, z1 + oz], [x1 + ox, yb, z1 + oz], [x0 + ox, yb, z0 + oz],
        [0, 0], [len / 2, 0], [len / 2, 0.1], [0, 0.1],
        n
      );
    }

    // Rhythmic vertical anthracite curtain-wall mullions every ~1.75 m
    const bays = Math.max(3, Math.round(len / 1.75));
    for (let k = 0; k <= bays; k++) {
      const s = (k / bays) * len;
      const hw = (k === 0 || k === bays) ? 0.14 : 0.055;
      const s0 = Math.max(0, s - hw), s1 = Math.min(len, s + hw);
      const ax = x0 + tx * s0 + ox, az = z0 + tz * s0 + oz;
      const bx = x0 + tx * s1 + ox, bz = z0 + tz * s1 + oz;
      builder.addQuad(
        'anthraciteMetal',
        [ax, yPlinth, az], [bx, yPlinth, bz], [bx, yFascia, bz], [ax, yFascia, az],
        [0, 0], [0.1, 0], [0.1, 1], [0, 1],
        n
      );
    }
  }

  if (b.centreRoof49) return renderCentreRoof49(b, builder, yTop, b.r, null);

  // Flat roof slab only for the fallback without flight data.
  const { indices, allPts } = triangulateEarcut(pts);
  for (let t = 0; t < indices.length; t += 3) {
    const a = allPts[indices[t]], bb = allPts[indices[t + 1]], c = allPts[indices[t + 2]];
    builder.addTri(
      'plasterClean',
      [a[0], yTop, a[1]], [bb[0], yTop, bb[1]], [c[0], yTop, c[1]],
      [a[0] / 6, a[1] / 6], [bb[0] / 6, bb[1] / 6], [c[0] / 6, c[1] / 6],
      [0, 1, 0],
      ROOF_GRAVEL
    );
  }
  return true;
}
