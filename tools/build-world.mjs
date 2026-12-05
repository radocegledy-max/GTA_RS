#!/usr/bin/env node
/**
 * World compiler: open data -> streamable base city.
 *
 * Inputs (data/source/, all committed; see tools/geodata/ for how they are produced):
 *   osm.json                 OpenStreetMap extract: footprints, streets, places (ODbL)
 *   terrain.bin/.json        bare-earth heights, 4 m grid        (DMR 5.0, ÚGKK SR, CC BY 4.0)
 *   roofs.bin.gz/.json       per-building roof height rasters    (DMP 1.0 - DMR 5.0, ÚGKK SR)
 *   trees.json               tree positions, heights, crowns     (same scan + orthophoto colour)
 *   ortho/*.webp             ground and roof imagery per chunk   (Ortofotomozaika SR, GKÚ/NLC)
 *   public/world/world.json  manifest; capture layers listed there mask the base city
 *
 * Output (generated, not committed): public/world/base/
 *   index.json        chunk table + stats
 *   terrain.bin       Int16 heights, centimetres relative to the origin
 *   ortho/            imagery, copied
 *   chunks/x_z.glb    near detail: walls, roofs, collision, trees
 *   far.glb           low detail buildings for the whole city (one mesh per chunk)
 *   nav.json          street centrelines, names, points of interest
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { Dem } from '../src/core/dem.js';
import { pointInRing } from '../src/core/geo.js';
import { MeshoptSimplifier } from 'meshoptimizer';
import { MeshBuilder, writeGlb } from './lib/mesh.mjs';
import { cleanRing, classify, emitBuilding, emitMeasured, ringArea } from './lib/buildings.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SRC = path.join(ROOT, 'data/source');
const OUT = path.join(ROOT, 'public/world/base');
const CHUNK = 256;
const TREES_PER_CHUNK = 700;

/** Carriageway width (m) by OSM highway class; only used for the map and for placing things. */
const ROAD_WIDTH = { primary: 9, secondary: 8, secondary_link: 6, tertiary: 7, residential: 6, unclassified: 5.5, living_street: 5, pedestrian: 5, service: 3.6 };

await MeshoptSimplifier.ready;

/** Collapse near-planar parts of a scanned roof mesh; outlines stay put. Error bound in metres. */
function simplifyRoof(mb, maxError) {
  if (mb.idx.length < 300) return;
  const [idx] = MeshoptSimplifier.simplify(new Uint32Array(mb.idx), new Float32Array(mb.pos), 3, Math.floor(mb.idx.length / 3 / 12) * 3, maxError, ['LockBorder', 'ErrorAbsolute']);
  // Drop the vertices no triangle uses any more.
  const remap = new Int32Array(mb.count).fill(-1);
  const pos = [], nrm = [], uv = [], out = [];
  for (const i of idx) {
    if (remap[i] < 0) {
      remap[i] = pos.length / 3;
      pos.push(mb.pos[i * 3], mb.pos[i * 3 + 1], mb.pos[i * 3 + 2]);
      nrm.push(mb.nrm[i * 3], mb.nrm[i * 3 + 1], mb.nrm[i * 3 + 2]);
      uv.push(mb.uv[i * 2], mb.uv[i * 2 + 1]);
    }
    out.push(remap[i]);
  }
  mb.pos = pos; mb.nrm = nrm; mb.uv = uv; mb.idx = out; mb.count = pos.length / 3;
}

const t0 = Date.now();
const log = (...a) => console.log(`[world ${((Date.now() - t0) / 1000).toFixed(1)}s]`, ...a);
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));

const osm = readJson(path.join(SRC, 'osm.json'));
const manifest = readJson(path.join(ROOT, 'public/world/world.json'));
const terrainMeta = readJson(path.join(SRC, 'terrain.json'));
const roofMeta = readJson(path.join(SRC, 'roofs.json'));
const treeSrc = readJson(path.join(SRC, 'trees.json')).trees;
const orthoMeta = readJson(path.join(SRC, 'ortho/index.json'));

// ---------------------------------------------------------------------------------------------
// Terrain
// ---------------------------------------------------------------------------------------------
const terrainRaw = fs.readFileSync(path.join(SRC, 'terrain.bin'));
const dem = new Dem({
  size: terrainMeta.size,
  span: terrainMeta.span,
  heights: new Int16Array(terrainRaw.buffer, terrainRaw.byteOffset, terrainRaw.length / 2),
  scale: terrainMeta.scale,
});
const HALF = terrainMeta.span / 2;
const GRID = Math.round(terrainMeta.span / CHUNK);

// ---------------------------------------------------------------------------------------------
// Measured roofs: one small height raster per building (metres above ground, 1 m cells)
// ---------------------------------------------------------------------------------------------
const roofRaw = zlib.gunzipSync(fs.readFileSync(path.join(SRC, 'roofs.bin.gz')));
const roofCells = new Uint16Array(roofRaw.buffer, roofRaw.byteOffset, roofRaw.length / 2);
function roofSampler(rec) {
  const [offset, col0, row0, w, h] = rec;
  const unit = roofMeta.unit;
  return (x, z) => {
    let fx = x + HALF - 0.5 - col0, fz = z + HALF - 0.5 - row0;
    fx = Math.max(0, Math.min(w - 1.001, fx));
    fz = Math.max(0, Math.min(h - 1.001, fz));
    const c = Math.floor(fx), r = Math.floor(fz), dx = fx - c, dz = fz - r;
    const i = offset + r * w + c;
    return ((roofCells[i] * (1 - dx) + roofCells[i + 1] * dx) * (1 - dz) + (roofCells[i + w] * (1 - dx) + roofCells[i + w + 1] * dx) * dz) * unit;
  };
}

// ---------------------------------------------------------------------------------------------
// Capture masks: where a photoreal layer exists, the base buildings/trees step aside
// (their collision stays, so the player still cannot walk through walls).
// ---------------------------------------------------------------------------------------------
const masks = (manifest.layers || []).filter((l) => l.enabled !== false && Array.isArray(l.mask) && l.mask.length >= 3).map((l) => l.mask);
const masked = (x, z) => masks.some((m) => pointInRing(x, z, m));

// ---------------------------------------------------------------------------------------------
// Bucket buildings and trees into chunks
// ---------------------------------------------------------------------------------------------
const chunkOf = (v) => Math.max(0, Math.min(GRID - 1, Math.floor((v + HALF) / CHUNK)));
const buckets = new Map();
for (let cx = 0; cx < GRID; cx++) for (let cz = 0; cz < GRID; cz++) buckets.set(cx * 1000 + cz, { cx, cz, buildings: [], trees: [] });
const bucket = (cx, cz) => buckets.get(cx * 1000 + cz);

const stats = { buildings: 0, roofsMeasured: 0, roofsAssumed: 0, roads: 0, roadKm: 0, trees: 0, treesTotal: treeSrc.length / 5 };
const linear = (v) => Math.pow(v / 255, 2.2);

osm.buildings.forEach((b, index) => {
  if (b.t === 'bridge') return;
  const ring = cleanRing(b.p);
  if (!ring || ringArea(ring) < 6) return;
  let sx = 0, sz = 0;
  for (const p of ring) { sx += p[0]; sz += p[1]; }
  const cx = sx / ring.length, cz = sz / ring.length;
  if (Math.abs(cx) > HALF || Math.abs(cz) > HALF) return;
  const cls = classify(b, ring, index);
  const rec = roofMeta.buildings[index];
  bucket(chunkOf(cx), chunkOf(cz)).buildings.push({ ring, cls, rec, visual: !masked(cx, cz), name: b.n });
  stats.buildings++;
  if (rec) stats.roofsMeasured++;
  else stats.roofsAssumed++;
});

for (let i = 0; i < treeSrc.length; i += 5) {
  const x = treeSrc[i] / 10, z = treeSrc[i + 1] / 10;
  if (Math.abs(x) >= HALF || Math.abs(z) >= HALF || masked(x, z)) continue;
  bucket(chunkOf(x), chunkOf(z)).trees.push([x, z, treeSrc[i + 2] / 10, treeSrc[i + 3] / 10, treeSrc[i + 4]]);
}

for (const r of osm.roads) {
  if (!ROAD_WIDTH[r.t] || r.p.length < 2) continue;
  r._width = r.lanes > 0 ? Math.max(ROAD_WIDTH[r.t], r.lanes * 3.3 + 0.6) : ROAD_WIDTH[r.t];
  stats.roads++;
  for (let i = 1; i < r.p.length; i++) stats.roadKm += Math.hypot(r.p[i][0] - r.p[i - 1][0], r.p[i][1] - r.p[i - 1][1]) / 1000;
}
log(`${stats.buildings} buildings (${stats.roofsMeasured} with measured roofs), ${stats.treesTotal} trees`);

// ---------------------------------------------------------------------------------------------
// Build chunks
// ---------------------------------------------------------------------------------------------
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'chunks'), { recursive: true });
fs.cpSync(path.join(SRC, 'ortho'), path.join(OUT, 'ortho'), { recursive: true });
const detailed = new Set(orthoMeta.detailed);
const MARGIN = orthoMeta.margin;

const chunks = [];
const farMeshes = {};
let bytes = 0, roofTris = 0, roofTrisRaw = 0;

for (const b of [...buckets.values()].sort((p, q) => p.cx - q.cx || p.cz - q.cz)) {
  const minX = -HALF + b.cx * CHUNK, minZ = -HALF + b.cz * CHUNK;
  const ox = minX + CHUNK / 2, oz = minZ + CHUNK / 2;
  const uvSpan = CHUNK + 2 * MARGIN;
  const uvOf = (x, z) => [(x - minX + MARGIN) / uvSpan, (z - minZ + MARGIN) / uvSpan];

  const near = {
    wall: new MeshBuilder({ uv: true, color: true, wall: true }),
    roof: new MeshBuilder({ uv: true, weld: true }),
    roofPlain: new MeshBuilder({ color: true }),
    collision: new MeshBuilder({ weld: true }),
  };
  const farBuildings = new MeshBuilder({ color: true });

  for (const bd of b.buildings) {
    if (bd.rec) {
      const [, , , , , p15, p50, p90, cr, cg, cb] = bd.rec;
      emitMeasured(near, bd.ring, bd.cls, dem, roofSampler(bd.rec), { ox, oz, visual: bd.visual, eave: Math.max(2.2, p15), top: p90, uvOf });
      if (bd.visual) {
        const cls = { ...bd.cls, eave: Math.max(2.2, p50), ridge: 0, box: null, roofColor: [linear(cr), linear(cg), linear(cb)] };
        emitBuilding({ wall: farBuildings, roof: farBuildings, collision: null }, bd.ring, cls, dem, { ox: 0, oz: 0 });
      }
    } else {
      emitBuilding({ wall: near.wall, roof: near.roofPlain, collision: near.collision }, bd.ring, bd.cls, dem, { ox, oz, visual: bd.visual });
      if (bd.visual) emitBuilding({ wall: farBuildings, roof: farBuildings, collision: null }, bd.ring, bd.cls, dem, { ox: 0, oz: 0 });
    }
  }
  roofTrisRaw += near.roof.idx.length / 3;
  simplifyRoof(near.roof, 0.12);
  roofTris += near.roof.idx.length / 3;

  // Trees: x, ground y, z (chunk-local), height, crown radius, colour. Tallest first when a chunk is forest.
  const picked = b.trees.sort((p, q) => q[2] - p[2]).slice(0, TREES_PER_CHUNK);
  const trees = [];
  for (const [x, z, h, r, rgb] of picked) {
    trees.push(+(x - ox).toFixed(1), +dem.heightAt(x, z).toFixed(2), +(z - oz).toFixed(1), h, r, rgb);
    stats.trees++;
  }

  const id = `${b.cx}_${b.cz}`;
  const hasContent = b.buildings.length > 0 || trees.length > 0;
  const glb = hasContent ? await writeGlb(near, { translation: [ox, 0, oz], extras: { trees } }) : null;
  if (glb) {
    fs.writeFileSync(path.join(OUT, 'chunks', `${id}.glb`), glb);
    bytes += glb.length;
  }
  if (!farBuildings.empty) farMeshes[`b_${id}`] = farBuildings;
  chunks.push({ id, cx: b.cx, cz: b.cz, x: ox, z: oz, near: !!glb, bytes: glb ? glb.length : 0, buildings: b.buildings.length, fine: detailed.has(id) });
}
log(`wrote ${chunks.filter((c) => c.near).length} chunk files, ${(bytes / 1e6).toFixed(1)} MB, ${Math.round(roofTris / 1000)}k roof triangles (${Math.round(roofTrisRaw / 1000)}k before simplification)`);

const far = await writeGlb(farMeshes);
fs.writeFileSync(path.join(OUT, 'far.glb'), far);
log(`wrote far.glb ${(far.length / 1e6).toFixed(1)} MB`);

// ---------------------------------------------------------------------------------------------
// Terrain + navigation data + index
// ---------------------------------------------------------------------------------------------
fs.copyFileSync(path.join(SRC, 'terrain.bin'), path.join(OUT, 'terrain.bin'));

const round1 = (v) => Math.round(v * 10) / 10;
const nav = {
  roads: osm.roads.filter((r) => r._width).map((r) => ({
    n: r.n || '',
    t: r.t,
    w: r._width,
    o: r.oneway ? 1 : 0,
    p: r.p.flatMap((p) => [round1(p[0]), round1(p[1])]),
  })),
  water: osm.waterways.filter((w) => w.t === 'river').map((w) => w.p.flatMap((p) => [round1(p[0]), round1(p[1])])),
  rail: osm.railways.map((r) => r.p.flatMap((p) => [round1(p[0]), round1(p[1])])),
  pois: osm.pois.filter((p) => p.name && Math.abs(p.x) < HALF && Math.abs(p.z) < HALF).map((p) => ({ x: round1(p.x), z: round1(p.z), name: p.name, kind: p.kind })),
  places: osm.buildings.filter((b) => b.n).map((b) => {
    const c = b.p.reduce((a, p) => [a[0] + p[0] / b.p.length, a[1] + p[1] / b.p.length], [0, 0]);
    return { x: round1(c[0]), z: round1(c[1]), name: b.n };
  }),
};
fs.writeFileSync(path.join(OUT, 'nav.json'), JSON.stringify(nav));

const index = {
  version: 2,
  generated: new Date().toISOString(),
  chunkSize: CHUNK,
  grid: GRID,
  span: terrainMeta.span,
  terrain: { url: 'terrain.bin', size: terrainMeta.size, scale: terrainMeta.scale, originElevation: terrainMeta.base },
  ortho: { dir: 'ortho/', margin: MARGIN, overview: 'ortho/overview.webp', finePx: orthoMeta.detailedPx, coarsePx: orthoMeta.coarsePx },
  far: 'far.glb',
  nav: 'nav.json',
  chunks,
  stats: {
    ...stats,
    roadKm: Math.round(stats.roadKm * 10) / 10,
    memorials: nav.pois.filter((p) => p.kind === 'memorial').length,
  },
  attribution: [
    'Mapové dáta © prispievatelia OpenStreetMap (ODbL)',
    'Ortofotomozaika SR © GKÚ Bratislava, NLC (CC BY 4.0)',
    'DMR 5.0, DMP 1.0 © ÚGKK SR (CC BY 4.0)',
  ],
};
fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(index));
log('stats', JSON.stringify(index.stats));
