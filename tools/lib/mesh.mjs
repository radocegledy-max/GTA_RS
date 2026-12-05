/**
 * Mesh assembly helpers for the world compiler: growable vertex buffers, terrain-following
 * triangulation, and GLB output (quantized + meshopt-compressed).
 */
import earcut from 'earcut';
import { Document, Logger, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { quantize, reorder } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';

/** Accumulates triangles. Attributes are plain arrays; `weld` merges identical positions. */
export class MeshBuilder {
  constructor({ uv = false, color = false, wall = false, weld = false } = {}) {
    this.pos = [];
    this.nrm = [];
    this.uv = uv ? [] : null;
    this.col = color ? [] : null;
    this.wall = wall ? [] : null;
    this.idx = [];
    this.weld = weld ? new Map() : null;
    this.count = 0;
  }

  get empty() {
    return this.idx.length === 0;
  }

  /** Add one vertex, return its index. `extra` = { uv:[u,v], color:[r,g,b,a] 0..1, wall:[eave,len] }. */
  vertex(x, y, z, nx, ny, nz, extra) {
    let key;
    if (this.weld) {
      key = `${Math.round(x * 100)},${Math.round(y * 100)},${Math.round(z * 100)}`;
      const hit = this.weld.get(key);
      if (hit !== undefined) return hit;
    }
    this.pos.push(x, y, z);
    this.nrm.push(nx, ny, nz);
    if (this.uv) this.uv.push(extra.uv[0], extra.uv[1]);
    if (this.col) this.col.push(extra.color[0], extra.color[1], extra.color[2], extra.color[3] ?? 1);
    if (this.wall) this.wall.push(extra.wall[0], extra.wall[1]);
    const i = this.count++;
    if (this.weld) this.weld.set(key, i);
    return i;
  }

  tri(a, b, c) {
    if (a === b || b === c || a === c) return;
    this.idx.push(a, b, c);
  }
}

/** Triangulate a polygon with holes; returns flat [x0,z0,x1,z1,...] triangle soup coordinates. */
export function triangulate(poly) {
  const flat = [];
  const holeIdx = [];
  for (const p of poly.outer) flat.push(p[0], p[1]);
  for (const h of poly.holes || []) {
    holeIdx.push(flat.length / 2);
    for (const p of h) flat.push(p[0], p[1]);
  }
  const ids = earcut(flat, holeIdx, 2);
  const out = new Array(ids.length * 2);
  for (let i = 0; i < ids.length; i++) {
    out[i * 2] = flat[ids[i] * 2];
    out[i * 2 + 1] = flat[ids[i] * 2 + 1];
  }
  return out;
}

/**
 * Split triangles until no edge is longer than `maxEdge`. Always bisects the longest edge at its
 * midpoint, so a shared edge is split identically on both sides (no cracks).
 * Input/output: flat [x,z, x,z, x,z, ...] triangle soup.
 */
export function subdivide(soup, maxEdge) {
  const max2 = maxEdge * maxEdge;
  const out = [];
  const stack = [];
  for (let i = 0; i < soup.length; i += 6) stack.push(soup.slice(i, i + 6));
  while (stack.length) {
    const t = stack.pop();
    const d0 = (t[2] - t[0]) ** 2 + (t[3] - t[1]) ** 2;
    const d1 = (t[4] - t[2]) ** 2 + (t[5] - t[3]) ** 2;
    const d2 = (t[0] - t[4]) ** 2 + (t[1] - t[5]) ** 2;
    const m = Math.max(d0, d1, d2);
    if (m <= max2) {
      out.push(t[0], t[1], t[2], t[3], t[4], t[5]);
      continue;
    }
    // Rotate so the longest edge is a -> b, then split at its midpoint.
    let a, b, c;
    if (m === d0) { a = 0; b = 2; c = 4; } else if (m === d1) { a = 2; b = 4; c = 0; } else { a = 4; b = 0; c = 2; }
    const mx = (t[a] + t[b]) / 2;
    const mz = (t[a + 1] + t[b + 1]) / 2;
    stack.push([t[a], t[a + 1], mx, mz, t[c], t[c + 1]]);
    stack.push([mx, mz, t[b], t[b + 1], t[c], t[c + 1]]);
  }
  return out;
}

/**
 * Drape polygons on the terrain as an upward-facing surface.
 * @param {MeshBuilder} mb     welded builder
 * @param {Array} polys        [{outer, holes}]
 * @param {Dem} dem
 * @param {{lift:number, maxEdge:number, ox:number, oz:number, color?:number[]}} o  chunk origin + options
 */
export function drape(mb, polys, dem, { lift, maxEdge, ox, oz, color }) {
  const n = [0, 1, 0];
  const extra = color ? { color } : undefined;
  for (const poly of polys) {
    const soup = subdivide(triangulate(poly), maxEdge);
    for (let i = 0; i < soup.length; i += 6) {
      const v = [0, 0, 0];
      for (let k = 0; k < 3; k++) {
        const x = soup[i + k * 2];
        const z = soup[i + k * 2 + 1];
        dem.normalAt(x, z, n);
        v[k] = mb.vertex(x - ox, dem.heightAt(x, z) + lift, z - oz, n[0], n[1], n[2], extra);
      }
      // Face up: the (x, z) cross product must be negative for a +y normal.
      const cross =
        (soup[i + 2] - soup[i]) * (soup[i + 5] - soup[i + 1]) - (soup[i + 3] - soup[i + 1]) * (soup[i + 4] - soup[i]);
      if (cross < 0) mb.tri(v[0], v[1], v[2]);
      else mb.tri(v[0], v[2], v[1]);
    }
  }
}

/** Vertical skirt (kerb face) under polygon rings, skipping edges that lie on the chunk border. */
export function skirt(mb, polys, dem, { lift, drop, maxEdge, ox, oz, border, color }) {
  const eps = 0.02;
  const onBorder = (a, b) =>
    border &&
    ((Math.abs(a[0] - border.minX) < eps && Math.abs(b[0] - border.minX) < eps) ||
      (Math.abs(a[0] - border.maxX) < eps && Math.abs(b[0] - border.maxX) < eps) ||
      (Math.abs(a[1] - border.minZ) < eps && Math.abs(b[1] - border.minZ) < eps) ||
      (Math.abs(a[1] - border.maxZ) < eps && Math.abs(b[1] - border.maxZ) < eps));
  const extra = color ? { color } : undefined;
  for (const poly of polys) {
    for (const ring of [poly.outer, ...(poly.holes || [])]) {
      // Signed area decides which side is outside for this ring as stored.
      let area = 0;
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i], b = ring[(i + 1) % ring.length];
        area += a[0] * b[1] - b[0] * a[1];
      }
      const sign = area > 0 ? 1 : -1;
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i], b = ring[(i + 1) % ring.length];
        if (onBorder(a, b)) continue;
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (len < 0.01) continue;
        const steps = Math.max(1, Math.ceil(len / maxEdge));
        const nx = (sign * (b[1] - a[1])) / len;
        const nz = (-sign * (b[0] - a[0])) / len;
        for (let s = 0; s < steps; s++) {
          const x0 = a[0] + ((b[0] - a[0]) * s) / steps, z0 = a[1] + ((b[1] - a[1]) * s) / steps;
          const x1 = a[0] + ((b[0] - a[0]) * (s + 1)) / steps, z1 = a[1] + ((b[1] - a[1]) * (s + 1)) / steps;
          const y0 = dem.heightAt(x0, z0), y1 = dem.heightAt(x1, z1);
          const t0 = mb.vertex(x0 - ox, y0 + lift, z0 - oz, nx, 0, nz, extra);
          const t1 = mb.vertex(x1 - ox, y1 + lift, z1 - oz, nx, 0, nz, extra);
          const b0 = mb.vertex(x0 - ox, y0 + lift - drop, z0 - oz, nx, 0, nz, extra);
          const b1 = mb.vertex(x1 - ox, y1 + lift - drop, z1 - oz, nx, 0, nz, extra);
          if (sign > 0) { mb.tri(b0, t1, b1); mb.tri(b0, t0, t1); } else { mb.tri(b0, b1, t1); mb.tri(b0, t1, t0); }
        }
      }
    }
  }
}

let ioPromise = null;
async function getIO() {
  if (!ioPromise) {
    ioPromise = (async () => {
      await MeshoptEncoder.ready;
      return new NodeIO()
        .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
        .registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
    })();
  }
  return ioPromise;
}

/**
 * Write a GLB with one mesh per named builder.
 * @param {Record<string, MeshBuilder>} meshes  name -> builder (empty builders are skipped)
 * @param {{translation?:number[], extras?:object}} opts
 * @returns {Promise<Uint8Array|null>} null when there is nothing to write
 */
export async function writeGlb(meshes, { translation = [0, 0, 0], extras = null } = {}) {
  const doc = new Document();
  doc.setLogger(new Logger(Logger.Verbosity.SILENT));
  const buffer = doc.createBuffer();
  const scene = doc.createScene('chunk');
  if (extras) scene.setExtras(extras);
  let any = false;
  for (const [name, mb] of Object.entries(meshes)) {
    if (!mb || mb.empty) continue;
    any = true;
    const prim = doc.createPrimitive();
    prim.setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(mb.pos)).setBuffer(buffer));
    if (name !== 'collision') {
      prim.setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(new Float32Array(mb.nrm)).setBuffer(buffer));
    }
    if (mb.uv) prim.setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(new Float32Array(mb.uv)).setBuffer(buffer));
    if (mb.col) {
      const c = new Uint8Array(mb.col.length);
      for (let i = 0; i < c.length; i++) c[i] = Math.max(0, Math.min(255, Math.round(mb.col[i] * 255)));
      prim.setAttribute('COLOR_0', doc.createAccessor().setType('VEC4').setArray(c).setNormalized(true).setBuffer(buffer));
    }
    if (mb.wall) prim.setAttribute('_WALL', doc.createAccessor().setType('VEC2').setArray(new Float32Array(mb.wall)).setBuffer(buffer));
    const IndexArray = mb.count > 65535 ? Uint32Array : Uint16Array;
    prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(new IndexArray(mb.idx)).setBuffer(buffer));
    const mesh = doc.createMesh(name).addPrimitive(prim);
    scene.addChild(doc.createNode(name).setMesh(mesh).setTranslation(translation));
  }
  if (!any && !extras) return null;
  if (any) {
    await doc.transform(
      reorder({ encoder: MeshoptEncoder }),
      quantize({ pattern: /^(POSITION|NORMAL)$/, quantizePosition: 14, quantizeNormal: 8 })
    );
    doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  }
  return (await getIO()).writeBinary(doc);
}
