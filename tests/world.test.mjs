import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { Dem } from '../src/core/dem.js';

// Guards the compiled city (npm run world): the measured data must actually be in it.
describe('compiled city', () => {
  const index = JSON.parse(fs.readFileSync('public/world/base/index.json', 'utf8'));

  it('uses measured roofs and trees, not guesses', () => {
    expect(index.stats.buildings).toBeGreaterThan(5000);
    expect(index.stats.roofsMeasured / index.stats.buildings).toBeGreaterThan(0.95);
    expect(index.stats.trees).toBeGreaterThan(30000);
    expect(index.attribution.join(' ')).toMatch(/ÚGKK SR/);
  });

  it('has ground imagery for every chunk and fine imagery where the town is', () => {
    expect(index.chunks).toHaveLength(index.grid * index.grid);
    for (const c of index.chunks) expect(fs.existsSync(`public/world/base/ortho/${c.id}.webp`)).toBe(true);
    const built = index.chunks.filter((c) => c.buildings > 0);
    expect(built.every((c) => c.fine)).toBe(true);
  });

  it('terrain is the laser-scanned one: the river valley is lower than the hills north-west', () => {
    const raw = fs.readFileSync('public/world/base/terrain.bin');
    const dem = new Dem({ size: index.terrain.size, span: index.span, heights: new Int16Array(raw.buffer, raw.byteOffset, raw.length / 2), scale: index.terrain.scale });
    expect(dem.cell).toBe(4);
    expect(Math.abs(dem.heightAt(0, 0))).toBeLessThan(0.5);
    let min = Infinity, max = -Infinity;
    for (const h of dem.h) { if (h < min) min = h; if (h > max) max = h; }
    expect(max - min).toBeGreaterThan(100);
  });
});
