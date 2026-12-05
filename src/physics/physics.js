/**
 * Physics world (Rapier). Owns the terrain height field and the static collision of whatever
 * world layers are streamed in. Actors create their own bodies through `world` / `RAPIER`.
 */
import RAPIER from '@dimforge/rapier3d-compat';

export const STEP = 1 / 60;

export async function createPhysics() {
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = STEP;
  const statics = new Map();
  const ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
  let acc = 0;

  return {
    RAPIER,
    world,

    /** Terrain as a height field. `dem` heights are row-major (row = z); Rapier wants column-major. */
    setTerrain(dem) {
      const n = dem.size;
      const heights = new Float32Array(n * n);
      for (let col = 0; col < n; col++) {
        for (let row = 0; row < n; row++) heights[col * n + row] = dem.h[row * n + col];
      }
      const desc = RAPIER.ColliderDesc.heightfield(n - 1, n - 1, heights, { x: dem.span, y: 1, z: dem.span }).setFriction(1.0);
      statics.set('terrain', world.createCollider(desc));
    },

    /** Static triangle mesh in world space (buildings of one chunk, a captured collision proxy...). */
    addStaticMesh(id, vertices, indices) {
      this.removeStatic(id);
      if (!indices.length) return;
      const desc = RAPIER.ColliderDesc.trimesh(vertices, indices).setFriction(0.6);
      statics.set(id, world.createCollider(desc));
    },

    removeStatic(id) {
      const c = statics.get(id);
      if (c) {
        world.removeCollider(c, false);
        statics.delete(id);
      }
    },

    /**
     * Cast a ray. Returns { distance, normal: {x,y,z} } or null.
     * @param {{x,y,z}} origin @param {{x,y,z}} dir unit vector @param {number} max
     * @param {object} [excludeBody] rigid body to ignore
     */
    raycast(origin, dir, max, excludeBody) {
      ray.origin.x = origin.x; ray.origin.y = origin.y; ray.origin.z = origin.z;
      ray.dir.x = dir.x; ray.dir.y = dir.y; ray.dir.z = dir.z;
      const hit = world.castRayAndGetNormal(ray, max, true, undefined, undefined, undefined, excludeBody);
      return hit ? { distance: hit.timeOfImpact, normal: hit.normal } : null;
    },

    /** Ground height below a point (falls back to null when nothing is hit). */
    groundBelow(x, y, z) {
      // A vertical ray lying exactly on a height-field cell edge can slip through; retry nudged.
      const hit =
        this.raycast({ x, y, z }, { x: 0, y: -1, z: 0 }, 1000) ||
        this.raycast({ x: x + 0.013, y, z: z + 0.017 }, { x: 0, y: -1, z: 0 }, 1000);
      return hit ? y - hit.distance : null;
    },

    /** Advance by frame time using fixed steps. `beforeStep(dt)` runs before each fixed step. */
    update(dt, beforeStep) {
      acc = Math.min(acc + dt, STEP * 5);
      let steps = 0;
      while (acc >= STEP) {
        if (beforeStep) beforeStep(STEP);
        world.step();
        acc -= STEP;
        steps++;
      }
      return steps;
    },
  };
}
