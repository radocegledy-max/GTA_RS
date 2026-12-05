#!/usr/bin/env node
/**
 * World compiler: open source data -> streamable base city.
 *
 *   data/source/osm.json   OpenStreetMap extract (ODbL)
 *   data/source/dem.json   terrain grid (tools/fetch-dem.py)
 *   public/world/world.json  manifest; capture layers listed there mask the base city
 *
 * Output (generated, not committed): public/world/base/
 *   index.json        chunk table + stats
 *   terrain.bin       Int16 heights, centimetres relative to the origin
 *   chunks/x_z.glb    near detail: roads, pavements, kerbs, markings, water, lawns, buildings, collision
 *   far.glb           low detail for the whole city (one ground mesh + one building mesh per chunk)
 *   nav.json          street centrelines, names, points of interest
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Dem } from '../src/core/dem.js';
import { pointInRing } from '../src/core/geo.js';
import { MeshBuilder, drape, skirt, writeGlb } from './lib/mesh.mjs';
import * as clip from './lib/clip.mjs';
import { cleanRing, classify, emitBuilding, ringArea } from './lib/buildings.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const OUT = path.join(ROOT, 'public/world/base');
const CHUNK = 256;
const MAX_EDGE = 20;

/** Carriageway width (m) by OSM highway class. Pavement widths are assumptions, not surveyed. */
const ROAD = {
  primary: { width: 9, pavement: 2.0, centre: true },
  secondary: { width: 8, pavement: 2.0, centre: true },
  secondary_link: { width: 6, pavement: 0, centre: false },
  tertiary: { width: 7, pavement: 1.8, centre: true },
  residential: { width: 6, pavement: 1.6, centre: false },
  unclassified: { width: 5.5, pavement: 0, centre: false },
  living_street: { width: 5, pavement: 0, centre: false, paved: true },
  pedestrian: { width: 5, pavement: 0, centre: false, paved: true },
  service: { width: 3.6, pavement: 0, centre: false },
};

const COLOR = {
  road: [0.20, 0.21, 0.22, 1],
  paved: [0.62, 0.60, 0.56, 1],
  pavement: [0.66, 0.65, 0.63, 1],
  cycle: [0.52, 0.30, 0.26, 1],
  water: [0.22, 0.38, 0.46, 1],
  lawn: [0.36, 0.50, 0.26, 1],
  pitch: [0.30, 0.54, 0.28, 1],
  rail: [0.40, 0.38, 0.36, 1],
};

const t0 = Date.now();
const log = (...a) => console.log(`[world ${((Date.now() - t0) / 1000).toFixed(1)}s]`, ...a);

const osm = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/source/osm.json'), 'utf8'));
const demSrc = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/source/dem.json'), 'utf8'));
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/world/world.json'), 'utf8'));

// ---------------------------------------------------------------------------------------------
// Terrain
// ---------------------------------------------------------------------------------------------
const n = demSrc.size;
const centre = demSrc.h[Math.floor(n / 2) * n + Math.floor(n / 2)] / 10;
const dem = new Dem({ size: n, span: demSrc.span, heights: demSrc.h.map((v) => v / 10 - centre) });
const HALF = demSrc.span / 2;
const GRID = Math.round(demSrc.span / CHUNK);

// ---------------------------------------------------------------------------------------------
// Capture masks: where a photoreal layer exists, the schematic buildings/trees step aside
// (their collision stays, so the player still cannot walk through walls).
// ---------------------------------------------------------------------------------------------
const masks = (manifest.layers || []).filter((l) => l.enabled !== false && Array.isArray(l.mask) && l.mask.length >= 3).map((l) => l.mask);
const masked = (x, z) => masks.some((m) => pointInRing(x, z, m));
const maskPaths = masks.map((m) => clip.toPath(m));

// ---------------------------------------------------------------------------------------------
// Bucket every feature into the chunks it touches
// ---------------------------------------------------------------------------------------------
const chunkOf = (v) => Math.max(0, Math.min(GRID - 1, Math.floor((v + HALF) / CHUNK)));
const buckets = new Map();
function bucket(cx, cz) {
  const key = cx * 1000 + cz;
  let b = buckets.get(key);
  if (!b) {
    b = { cx, cz, road: [], paved: [], pavement: [], cycle: [], water: [], lawn: [], pitch: [], rail: [], railMetal: [], blocks: [], buildings: [], marks: [], trees: [] };
    buckets.set(key, b);
  }
  return b;
}
function addPaths(layer, paths, margin = 0) {
  if (!paths.length) return;
  const bb = clip.pathBounds(paths);
  if (bb.maxX < -HALF || bb.minX > HALF || bb.maxZ < -HALF || bb.minZ > HALF) return;
  for (let cx = chunkOf(bb.minX - margin); cx <= chunkOf(bb.maxX + margin); cx++) {
    for (let cz = chunkOf(bb.minZ - margin); cz <= chunkOf(bb.maxZ + margin); cz++) bucket(cx, cz)[layer].push(...paths);
  }
}

const stats = { buildings: 0, roads: 0, roadKm: 0, pavementKm: 0, trees: 0, heightsMeasured: 0, heightsAssumed: 0 };
const DEFAULT_HEIGHTS = new Set([7.2, 3.4]);

for (const r of osm.roads) {
  const spec = ROAD[r.t];
  if (!spec || r.p.length < 2) continue;
  const width = r.lanes > 0 ? Math.max(spec.width, r.lanes * 3.3 + 0.6) : spec.width;
  r._width = width;
  addPaths(spec.paved ? 'paved' : 'road', clip.bufferLine(r.p, width / 2));
  if (spec.pavement) addPaths('pavement', clip.bufferLine(r.p, width / 2 + spec.pavement));
  let len = 0;
  for (let i = 1; i < r.p.length; i++) len += Math.hypot(r.p[i][0] - r.p[i - 1][0], r.p[i][1] - r.p[i - 1][1]);
  stats.roads++;
  stats.roadKm += len / 1000;
  if (spec.pavement) stats.pavementKm += (len * 2) / 1000;

  // Dashed centre line, kept clear of the ends where junctions are.
  if (spec.centre && !r.oneway && !r.roundabout && len > 30) {
    let dist = 0;
    for (let i = 1; i < r.p.length; i++) {
      const a = r.p[i - 1], b = r.p[i];
      const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (seg < 0.01) continue;
      const ux = (b[0] - a[0]) / seg, uz = (b[1] - a[1]) / seg;
      let s = Math.ceil(dist / 9) * 9 - dist;
      for (; s + 3 <= seg; s += 9) {
        const d = dist + s;
        if (d < 12 || d > len - 15) continue;
        const x0 = a[0] + ux * s, z0 = a[1] + uz * s;
        bucket(chunkOf(x0), chunkOf(z0)).marks.push([x0, z0, x0 + ux * 3, z0 + uz * 3, 0.14]);
      }
      dist += seg;
    }
  }
}
for (const c of osm.cycleways) addPaths('cycle', clip.bufferLine(c.p, 1.25));
for (const w of osm.waterways) addPaths('water', clip.bufferLine(w.p, w.t === 'river' ? 7 : 1.3));
for (const w of osm.waterAreas) addPaths('water', [clip.toPath(w.p)]);
for (const p of osm.parks) addPaths(p.t === 'pitch' || p.t === 'stadium' ? 'pitch' : 'lawn', [clip.toPath(p.p)]);
for (const r of osm.railways) {
  addPaths('rail', clip.bufferLine(r.p, 1.7, { round: false }));
  for (const side of [-1, 1]) {
    const off = [];
    for (let i = 0; i < r.p.length; i++) {
      const a = r.p[Math.max(0, i - 1)], b = r.p[Math.min(r.p.length - 1, i + 1)];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      off.push([r.p[i][0] - ((b[1] - a[1]) / l) * 0.72 * side, r.p[i][1] + ((b[0] - a[0]) / l) * 0.72 * side]);
    }
    addPaths('railMetal', clip.bufferLine(off, 0.05, { round: false }));
  }
}

osm.buildings.forEach((b, index) => {
  if (b.t === 'bridge') return;
  const ring = cleanRing(b.p);
  if (!ring || ringArea(ring) < 6) return;
  let sx = 0, sz = 0;
  for (const p of ring) { sx += p[0]; sz += p[1]; }
  const cx = sx / ring.length, cz = sz / ring.length;
  if (Math.abs(cx) > HALF || Math.abs(cz) > HALF) return;
  const cls = classify(b, ring, index);
  bucket(chunkOf(cx), chunkOf(cz)).buildings.push({ ring, cls, visual: !masked(cx, cz), name: b.n });
  if (!cls.canopy) addPaths('blocks', [clip.toPath(ring)], 4);
  stats.buildings++;
  if (DEFAULT_HEIGHTS.has(b.h)) stats.heightsAssumed++;
  else stats.heightsMeasured++;
});

// Trees: the source has almost none mapped. Scatter indicative trees in parks/cemeteries only,
// deterministic, marked as "indicative" in the stats. Real positions come from LiDAR later.
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
osm.parks.forEach((p, i) => {
  if (!['park', 'cemetery', 'garden', 'playground'].includes(p.t)) return;
  const ring = cleanRing(p.p);
  if (!ring) return;
  const area = ringArea(ring);
  const count = Math.min(60, Math.floor(area / (p.t === 'garden' ? 260 : 140)));
  if (count < 1) return;
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (const q of ring) {
    minX = Math.min(minX, q[0]); maxX = Math.max(maxX, q[0]);
    minZ = Math.min(minZ, q[1]); maxZ = Math.max(maxZ, q[1]);
  }
  const rand = rng(i * 7919 + 13);
  for (let k = 0, placed = 0; k < count * 6 && placed < count; k++) {
    const x = minX + rand() * (maxX - minX), z = minZ + rand() * (maxZ - minZ);
    if (!pointInRing(x, z, ring) || Math.abs(x) > HALF || Math.abs(z) > HALF || masked(x, z)) continue;
    bucket(chunkOf(x), chunkOf(z)).trees.push([x, z, 0.75 + rand() * 0.6]);
    placed++;
  }
});
for (const t of osm.trees || []) {
  const [x, z] = Array.isArray(t) ? t : [t.x, t.z];
  if (Math.abs(x) < HALF && Math.abs(z) < HALF && !masked(x, z)) bucket(chunkOf(x), chunkOf(z)).trees.push([x, z, 1]);
}

log(`bucketed ${stats.roads} roads, ${stats.buildings} buildings into ${buckets.size} chunks`);

// ---------------------------------------------------------------------------------------------
// Build chunks
// ---------------------------------------------------------------------------------------------
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'chunks'), { recursive: true });

const chunks = [];
const farMeshes = {};
let bytes = 0;

for (const b of [...buckets.values()].sort((p, q) => p.cx - q.cx || p.cz - q.cz)) {
  const minX = -HALF + b.cx * CHUNK, minZ = -HALF + b.cz * CHUNK;
  const border = { minX, minZ, maxX: minX + CHUNK, maxZ: minZ + CHUNK };
  const rect = [clip.rectPath(border.minX, border.minZ, border.maxX, border.maxZ)];
  const ox = minX + CHUNK / 2, oz = minZ + CHUNK / 2;
  const inChunk = (paths) => clip.intersection(paths, rect);

  // Resolve overlaps once so no two ground layers ever share a pixel (no z-fighting, clean junctions).
  const road = clip.union(b.road);
  const paved = clip.difference(clip.union(b.paved), road);
  const carriage = clip.union([...road, ...paved]);
  const water = clip.difference(clip.union(b.water), carriage);
  const rail = clip.difference(clip.union(b.rail), carriage);
  const railMetal = clip.difference(clip.union(b.railMetal), carriage);
  const cycle = clip.difference(clip.union(b.cycle), [...carriage, ...rail]);
  const pavement = clip.difference(clip.union(b.pavement), [...carriage, ...b.blocks, ...water, ...rail]);
  const hard = [...carriage, ...pavement, ...water, ...rail, ...cycle];
  const pitch = clip.difference(clip.union(b.pitch), hard);
  const lawn = clip.difference(clip.union(b.lawn), [...hard, ...pitch]);
  const unmask = (paths) => clip.difference(paths, maskPaths);

  const layers = {
    road: clip.toPolygons(unmask(inChunk(road))),
    paved: clip.toPolygons(unmask(inChunk(paved))),
    pavement: clip.toPolygons(unmask(inChunk(pavement))),
    cycle: clip.toPolygons(unmask(inChunk(cycle))),
    water: clip.toPolygons(unmask(inChunk(water))),
    rail: clip.toPolygons(unmask(inChunk(rail))),
    railMetal: clip.toPolygons(unmask(inChunk(railMetal)), 0.005),
    lawn: clip.toPolygons(unmask(inChunk(lawn))),
    pitch: clip.toPolygons(unmask(inChunk(pitch))),
  };

  const o = { ox, oz, maxEdge: MAX_EDGE };
  const near = {
    road: new MeshBuilder({ weld: true }),
    paved: new MeshBuilder({ weld: true }),
    pavement: new MeshBuilder({ weld: true }),
    kerb: new MeshBuilder(),
    marking: new MeshBuilder(),
    cycle: new MeshBuilder({ weld: true }),
    water: new MeshBuilder({ weld: true }),
    rail: new MeshBuilder({ weld: true }),
    railMetal: new MeshBuilder({ weld: true }),
    lawn: new MeshBuilder({ weld: true }),
    pitch: new MeshBuilder({ weld: true }),
    wall: new MeshBuilder({ uv: true, color: true, wall: true }),
    roof: new MeshBuilder({ color: true }),
    collision: new MeshBuilder({ weld: true }),
  };
  drape(near.road, layers.road, dem, { ...o, lift: 0.03 });
  drape(near.paved, layers.paved, dem, { ...o, lift: 0.03 });
  drape(near.cycle, layers.cycle, dem, { ...o, lift: 0.03 });
  drape(near.water, layers.water, dem, { ...o, lift: -0.12 });
  drape(near.rail, layers.rail, dem, { ...o, lift: 0.05 });
  drape(near.railMetal, layers.railMetal, dem, { ...o, lift: 0.16 });
  drape(near.lawn, layers.lawn, dem, { ...o, lift: 0.02 });
  drape(near.pitch, layers.pitch, dem, { ...o, lift: 0.02 });
  drape(near.pavement, layers.pavement, dem, { ...o, lift: 0.15 });
  skirt(near.kerb, layers.pavement, dem, { ...o, lift: 0.15, drop: 0.2, border });

  for (const [x0, z0, x1, z1, w] of b.marks) {
    if (masked(x0, z0)) continue;
    const len = Math.hypot(x1 - x0, z1 - z0);
    const px = (-(z1 - z0) / len) * (w / 2), pz = ((x1 - x0) / len) * (w / 2);
    const quad = [[x0 - px, z0 - pz], [x1 - px, z1 - pz], [x1 + px, z1 + pz], [x0 + px, z0 + pz]];
    drape(near.marking, [{ outer: quad, holes: [] }], dem, { ...o, lift: 0.045 });
  }

  // Far level: everything flat in one vertex-coloured mesh, buildings in another.
  const farGround = new MeshBuilder({ color: true, weld: true });
  for (const [name, lift] of [['road', 0.03], ['paved', 0.03], ['pavement', 0.04], ['cycle', 0.03], ['water', -0.12], ['rail', 0.05], ['lawn', 0.02], ['pitch', 0.02]]) {
    drape(farGround, layers[name], dem, { ox: 0, oz: 0, maxEdge: 40, lift, color: COLOR[name] });
  }
  const farBuildings = new MeshBuilder({ color: true });

  for (const bd of b.buildings) {
    emitBuilding(near, bd.ring, bd.cls, dem, { ox, oz, visual: bd.visual });
    if (bd.visual) emitBuilding({ wall: farBuildings, roof: farBuildings, collision: null }, bd.ring, bd.cls, dem, { ox: 0, oz: 0 });
  }

  const trees = [];
  for (const [x, z, s] of b.trees) {
    trees.push(+(x - ox).toFixed(2), +dem.heightAt(x, z).toFixed(2), +(z - oz).toFixed(2), +s.toFixed(2));
    stats.trees++;
  }

  const id = `${b.cx}_${b.cz}`;
  const glb = await writeGlb(near, { translation: [ox, 0, oz], extras: { trees } });
  const hasFar = !farGround.empty || !farBuildings.empty;
  if (!glb && !hasFar) continue;
  if (glb) {
    fs.writeFileSync(path.join(OUT, 'chunks', `${id}.glb`), glb);
    bytes += glb.length;
  }
  if (!farGround.empty) farMeshes[`g_${id}`] = farGround;
  if (!farBuildings.empty) farMeshes[`b_${id}`] = farBuildings;
  chunks.push({ id, cx: b.cx, cz: b.cz, x: ox, z: oz, near: !!glb, bytes: glb ? glb.length : 0, buildings: b.buildings.length });
}
log(`wrote ${chunks.length} chunks, ${(bytes / 1e6).toFixed(1)} MB`);

const far = await writeGlb(farMeshes);
fs.writeFileSync(path.join(OUT, 'far.glb'), far);
log(`wrote far.glb ${(far.length / 1e6).toFixed(1)} MB`);

// ---------------------------------------------------------------------------------------------
// Terrain + navigation data + index
// ---------------------------------------------------------------------------------------------
// Built-up mask: share of each terrain cell covered by buildings and carriageways, blurred.
// The runtime uses it to show bare urban ground instead of meadow where the town is dense
// (squares, yards and car parks are mostly unmapped). A real orthophoto replaces this guess.
const cover = new Float32Array(n * n);
const cellArea = dem.cell * dem.cell;
const addCover = (x, z, area) => {
  const c = Math.round((x + HALF) / dem.cell), r = Math.round((z + HALF) / dem.cell);
  if (c >= 0 && c < n && r >= 0 && r < n) cover[r * n + c] += area / cellArea;
};
for (const b of osm.buildings) {
  const ring = cleanRing(b.p);
  if (!ring) continue;
  const area = ringArea(ring);
  for (const p of ring) addCover(p[0], p[1], area / ring.length);
}
for (const r of osm.roads) {
  if (!ROAD[r.t]) continue;
  for (let i = 1; i < r.p.length; i++) {
    const a = r.p[i - 1], b = r.p[i];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const steps = Math.max(1, Math.ceil(len / 8));
    for (let k = 0; k < steps; k++) addCover(a[0] + ((b[0] - a[0]) * (k + 0.5)) / steps, a[1] + ((b[1] - a[1]) * (k + 0.5)) / steps, (len / steps) * (r._width || 5));
  }
}
let blurred = cover;
for (let pass = 0; pass < 3; pass++) {
  const next = new Float32Array(n * n);
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      let sum = 0, cnt = 0;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const rr = r + dr, cc = c + dc;
          if (rr >= 0 && rr < n && cc >= 0 && cc < n) { sum += blurred[rr * n + cc]; cnt++; }
        }
      }
      next[r * n + c] = sum / cnt;
    }
  }
  blurred = next;
}
const urban = new Uint8Array(n * n);
for (let i = 0; i < urban.length; i++) urban[i] = Math.max(0, Math.min(255, Math.round(blurred[i] * 255)));
fs.writeFileSync(path.join(OUT, 'urban.bin'), Buffer.from(urban.buffer));

const terrain = new Int16Array(n * n);
for (let i = 0; i < terrain.length; i++) terrain[i] = Math.round(dem.h[i] * 100);
fs.writeFileSync(path.join(OUT, 'terrain.bin'), Buffer.from(terrain.buffer));

const round1 = (v) => Math.round(v * 10) / 10;
const nav = {
  roads: osm.roads.filter((r) => ROAD[r.t] && r.p.length >= 2).map((r) => ({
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
  version: 1,
  generated: new Date().toISOString(),
  chunkSize: CHUNK,
  grid: GRID,
  span: demSrc.span,
  terrain: { url: 'terrain.bin', urban: 'urban.bin', size: n, scale: 0.01, originElevation: centre },
  far: 'far.glb',
  nav: 'nav.json',
  chunks,
  stats: {
    ...stats,
    roadKm: Math.round(stats.roadKm * 10) / 10,
    pavementKm: Math.round(stats.pavementKm * 10) / 10,
    memorials: nav.pois.filter((p) => p.kind === 'memorial').length,
  },
  attribution: [
    'Map data © OpenStreetMap contributors (ODbL)',
    'Terrain: Mapzen Terrarium tiles (SRTM / EU-DEM), AWS Open Data',
  ],
};
fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(index));
log('stats', JSON.stringify(index.stats));
