import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { Dem } from '../src/core/dem.js';
import { createPhysics } from '../src/physics/physics.js';

describe('terrain collision', () => {
  it('matches the rendered height field everywhere', async () => {
    const index = JSON.parse(fs.readFileSync('public/world/base/index.json', 'utf8'));
    const raw = fs.readFileSync('public/world/base/terrain.bin');
    const heights = new Int16Array(raw.buffer, raw.byteOffset, raw.length / 2);
    const dem = new Dem({ size: index.terrain.size, span: index.span, heights, scale: index.terrain.scale });
    const physics = await createPhysics();
    physics.setTerrain(dem);
    physics.world.step();
    let worst = 0;
    for (const [x, z] of [[0, 0], [-352, -78], [1500, -900], [-2100, 1800], [777.7, 2222.2], [-2900, -2900], [3000, 10]]) {
      const y = physics.groundBelow(x, 400, z);
      expect(y).not.toBeNull();
      worst = Math.max(worst, Math.abs(y - dem.heightAt(x, z)));
    }
    expect(worst).toBeLessThan(0.25);
  });
});
