/**
 * Writes three tiny synthetic layers and a staging manifest that uses them, to prove that the
 * `model`, `tiles3d` and `splat` layer types load, sit where the manifest says and collide.
 *
 *   node tools/make-sample-layers.mjs   then open  /?world=sample
 *
 * They are stand-ins for real capture (a statue scan, a photogrammetry tileset, a gaussian splat).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Document, NodeIO } from '@gltf-transform/core';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'world');
const OUT = path.join(ROOT, 'sample');
fs.mkdirSync(OUT, { recursive: true });

/** Axis-aligned box, base centred on the origin, Y up (glTF convention). */
async function boxGlb(file, [w, h, d], color) {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const x = w / 2, z = d / 2;
  const faces = [
    [[-x, 0, z], [x, 0, z], [x, h, z], [-x, h, z], [0, 0, 1]],
    [[x, 0, -z], [-x, 0, -z], [-x, h, -z], [x, h, -z], [0, 0, -1]],
    [[x, 0, z], [x, 0, -z], [x, h, -z], [x, h, z], [1, 0, 0]],
    [[-x, 0, -z], [-x, 0, z], [-x, h, z], [-x, h, -z], [-1, 0, 0]],
    [[-x, h, z], [x, h, z], [x, h, -z], [-x, h, -z], [0, 1, 0]],
  ];
  const pos = [], nor = [], idx = [];
  for (const [a, b, c, e, n] of faces) {
    const base = pos.length / 3;
    pos.push(...a, ...b, ...c, ...e);
    nor.push(...n, ...n, ...n, ...n);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const prim = doc.createPrimitive()
    .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(pos)).setBuffer(buffer))
    .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(new Float32Array(nor)).setBuffer(buffer))
    .setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint16Array(idx)).setBuffer(buffer))
    .setMaterial(doc.createMaterial().setBaseColorFactor([...color, 1]).setRoughnessFactor(0.8).setMetallicFactor(0));
  doc.createScene().addChild(doc.createNode().setMesh(doc.createMesh().addPrimitive(prim)));
  fs.writeFileSync(path.join(OUT, file), await new NodeIO().writeBinary(doc));
}

/** Gaussian splat in the common 3DGS .ply layout: a ball of coloured blobs, +Y down like capture tools export. */
function splatPly(file, count, radius) {
  const props = ['x', 'y', 'z', 'nx', 'ny', 'nz', 'f_dc_0', 'f_dc_1', 'f_dc_2', 'opacity', 'scale_0', 'scale_1', 'scale_2', 'rot_0', 'rot_1', 'rot_2', 'rot_3'];
  const header = `ply\nformat binary_little_endian 1.0\nelement vertex ${count}\n${props.map((p) => `property float ${p}`).join('\n')}\nend_header\n`;
  const body = Buffer.alloc(count * props.length * 4);
  const SH0 = 0.28209479177387814;
  for (let i = 0; i < count; i++) {
    const t = Math.acos(1 - (2 * (i + 0.5)) / count);
    const p = Math.PI * (1 + Math.sqrt(5)) * i;
    const dir = [Math.sin(t) * Math.cos(p), Math.cos(t), Math.sin(t) * Math.sin(p)];
    const rgb = [0.5 + 0.5 * dir[0], 0.35, 0.5 - 0.5 * dir[0]];
    const row = [
      dir[0] * radius, -(dir[1] * radius + radius), dir[2] * radius, 0, 0, 0,
      ...rgb.map((c) => (c - 0.5) / SH0),
      4, // opacity (logit)
      ...[0, 0, 0].map(() => Math.log(radius * 0.06)),
      1, 0, 0, 0,
    ];
    row.forEach((v, k) => body.writeFloatLE(v, (i * props.length + k) * 4));
  }
  fs.writeFileSync(path.join(OUT, file), Buffer.concat([Buffer.from(header, 'ascii'), body]));
}

await boxGlb('statue.glb', [1.2, 3.2, 1.2], [0.55, 0.5, 0.42]);
await boxGlb('tile.glb', [8, 5, 14], [0.75, 0.3, 0.25]);
// 3D Tiles are Z-up; the box below is centre + three half-axes (x, y, z) in that frame.
fs.writeFileSync(path.join(OUT, 'tileset.json'), JSON.stringify({
  asset: { version: '1.1' },
  geometricError: 40,
  root: { boundingVolume: { box: [0, 0, 2.5, 4, 0, 0, 0, 7, 0, 0, 0, 2.5] }, geometricError: 0, refine: 'ADD', content: { uri: 'tile.glb' } },
}));
splatPly('ball.ply', 6000, 2.2);

const live = JSON.parse(fs.readFileSync(path.join(ROOT, 'world.json'), 'utf8'));
const { x, z } = live.spawn;
fs.writeFileSync(path.join(ROOT, 'sample.json'), JSON.stringify({
  ...live,
  name: `${live.name} (ukážka vrstiev)`,
  layers: [
    ...live.layers,
    { id: 'sample-model', type: 'model', url: '/world/sample/statue.glb', position: [x + 6, 0, z + 10] },
    { id: 'sample-tiles', type: 'tiles3d', url: '/world/sample/tileset.json', position: [x - 14, 0, z + 12], onGround: true, rotationY: 20, collision: '/world/sample/tile.glb' },
    { id: 'sample-splat', type: 'splat', url: '/world/sample/ball.ply', position: [x + 16, 0, z + 4], onGround: true },
  ],
}, null, 2));
console.log('sample layers written; open /?world=sample');
