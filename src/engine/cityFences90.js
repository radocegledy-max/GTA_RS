import * as THREE from 'three';
import { BucketBuilder } from './city.js';

const FRONT_COL = new THREE.Color('#2f353d').toArray();
const SIDE_WOOD = new THREE.Color('#6f543b').toArray();
const POST_COL = new THREE.Color('#3b4048').toArray();
const PLINTH_COL = new THREE.Color('#8e918c').toArray();
const RAIL_STEEL = new THREE.Color('#b6bec7').toArray();

/**
 * Builds toggleable real cadastral residential fences and river road guardrails
 * from /data/rs-fences90.json (generated strictly from rs-parcels.json + OSM roads/waterways).
 * Returns a THREE.Group whose `.visible` property can be toggled instantaneously from the HUD.
 */
export function buildCityFences90(fencesData, dem, mats) {
  const group = new THREE.Group();
  group.name = 'CityFences90';
  if (!Array.isArray(fencesData) || !fencesData.length) return group;

  const builder = new BucketBuilder();
  const addBar = (matKey, x0, z0, x1, z1, y0, y1, halfThick, tint) => {
    const dx = x1 - x0, dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.15) return;
    const nx = (-dz / len) * halfThick;
    const nz = (dx / len) * halfThick;
    const nOut = [-dz / len, 0, dx / len];
    const nIn = [dz / len, 0, -dx / len];
    const a0 = [x0 + nx, y0, z0 + nz], a1 = [x1 + nx, y0, z1 + nz];
    const a2 = [x1 + nx, y1, z1 + nz], a3 = [x0 + nx, y1, z0 + nz];
    const b0 = [x0 - nx, y0, z0 - nz], b1 = [x1 - nx, y0, z1 - nz];
    const b2 = [x1 - nx, y1, z1 - nz], b3 = [x0 - nx, y1, z0 - nz];
    const u = len / 2.4, v = (y1 - y0) / 1.4;
    builder.addQuad(matKey, a0, a1, a2, a3, [0, 0], [u, 0], [u, v], [0, v], nOut, tint);
    builder.addQuad(matKey, b1, b0, b3, b2, [0, 0], [u, 0], [u, v], [0, v], nIn, tint);
    builder.addQuad(matKey, a3, a2, b2, b3, [0, 0], [u, 0], [u, 0.2], [0, 0.2], [0, 1, 0], tint);
  };

  const addPost = (matKey, px, pz, y0, y1, r, tint) => {
    builder.addQuad(matKey, [px - r, y0, pz + r], [px + r, y0, pz + r], [px + r, y1, pz + r], [px - r, y1, pz + r], [0, 0], [1, 0], [1, 1], [0, 1], [0, 0, 1], tint);
    builder.addQuad(matKey, [px + r, y0, pz - r], [px - r, y0, pz - r], [px - r, y1, pz - r], [px + r, y1, pz - r], [0, 0], [1, 0], [1, 1], [0, 1], [0, 0, -1], tint);
    builder.addQuad(matKey, [px + r, y0, pz + r], [px + r, y0, pz - r], [px + r, y1, pz - r], [px + r, y1, pz + r], [0, 0], [1, 0], [1, 1], [0, 1], [1, 0, 0], tint);
    builder.addQuad(matKey, [px - r, y0, pz - r], [px - r, y0, pz + r], [px - r, y1, pz + r], [px - r, y1, pz - r], [0, 0], [1, 0], [1, 1], [0, 1], [-1, 0, 0], tint);
  };

  for (let idx = 0; idx < fencesData.length; idx++) {
    const [ax, az, bx, bz, style] = fencesData[idx];
    const totalLen = Math.hypot(bx - ax, bz - az);
    if (totalLen < 1.2) continue;
    const chunks = Math.max(1, Math.ceil(totalLen / 5.5));
    for (let c = 0; c < chunks; c++) {
      const t0 = c / chunks, t1 = (c + 1) / chunks;
      const x0 = ax + (bx - ax) * t0, z0 = az + (bz - az) * t0;
      const x1 = ax + (bx - ax) * t1, z1 = az + (bz - az) * t1;
      const g0 = dem.heightAt(x0, z0);
      const g1 = dem.heightAt(x1, z1);
      const gBase = Math.min(g0, g1) - 0.10;
      const gTop = 0.5 * (g0 + g1) + 0.08;

      if (style === 2) {
        // Highway/river steel W-beam guardrail
        addBar('anthraciteMetal', x0, z0, x1, z1, gTop + 0.44, gTop + 0.74, 0.045, RAIL_STEEL);
        addPost('anthraciteMetal', x0, z0, gBase, gTop + 0.76, 0.045, POST_COL);
        if (c === chunks - 1) addPost('anthraciteMetal', x1, z1, gBase, gTop + 0.76, 0.045, POST_COL);
      } else if (style === 1) {
        // Street-facing residential fence: low concrete plinth + metal rails + dark pillars
        addBar('plasterClean', x0, z0, x1, z1, gBase, gTop + 0.36, 0.09, PLINTH_COL);
        addBar('anthraciteMetal', x0, z0, x1, z1, gTop + 0.46, gTop + 0.54, 0.025, FRONT_COL);
        addBar('anthraciteMetal', x0, z0, x1, z1, gTop + 1.22, gTop + 1.32, 0.025, FRONT_COL);
        addBar('anthraciteMetal', x0, z0, x1, z1, gTop + 0.54, gTop + 1.22, 0.018, FRONT_COL);
        addPost('plasterClean', x0, z0, gBase, gTop + 1.42, 0.11, PLINTH_COL);
        if (c === chunks - 1) addPost('plasterClean', x1, z1, gBase, gTop + 1.42, 0.11, PLINTH_COL);
      } else {
        // Side/rear property boundary timber/mesh fence
        addBar('benchWood', x0, z0, x1, z1, gBase, gTop + 1.24, 0.035, SIDE_WOOD);
        addPost('anthraciteMetal', x0, z0, gBase, gTop + 1.30, 0.055, POST_COL);
        if (c === chunks - 1) addPost('anthraciteMetal', x1, z1, gBase, gTop + 1.30, 0.055, POST_COL);
      }
    }
  }

  const meshes = builder.buildMeshes(mats, false, true);
  group.add(meshes);
  return group;
}
