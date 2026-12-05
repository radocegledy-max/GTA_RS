/**
 * Base city layer, compiled by tools/build-world.mjs from open state data:
 * terrain and roof shapes from laser scanning, ground and roof imagery from the orthophoto,
 * footprints and streets from OpenStreetMap.
 *
 * The whole city is always present at low detail (coarse ground with the overview image, simple
 * building blocks). Chunks near the player are swapped for full detail: 4 m terrain with the
 * 25 cm image, scanned roofs, trees, and collision registered with the physics world.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { Dem } from '../core/dem.js';
import { createMaterials } from './materials.js';

const MAX_PARALLEL = 3;
const FAR_STEP = 32; // metres between far-ground vertices

function treeAssets() {
  // Unit shapes, scaled per tree: trunk 1 m tall, crown of radius 1 centred on the origin.
  const trunk = new THREE.CylinderGeometry(0.7, 1, 1, 6);
  trunk.translate(0, 0.5, 0);
  const crown = new THREE.IcosahedronGeometry(1, 1);
  const p = crown.attributes.position;
  const shade = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    // Lumpy rather than spherical, and darker underneath, so crowns read as foliage volumes.
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 0.86 + 0.14 * Math.sin(x * 4.1 + y * 2.3) * Math.cos(z * 3.7 - y * 1.9) + 0.1 * Math.sin(x * 9.3 + z * 7.1 + y * 8.2);
    p.setXYZ(i, x * k, y * k, z * k);
    const light = 0.5 + 0.5 * Math.min(1, Math.max(0, (y + 0.6) / 1.4));
    shade.set([light, light, light], i * 3);
  }
  crown.setAttribute('color', new THREE.BufferAttribute(shade, 3));
  crown.computeVertexNormals();
  return { trunk, crown };
}

export async function createBaseLayer({ url, engine, physics }) {
  const base = url.slice(0, url.lastIndexOf('/') + 1);
  const index = await (await fetch(url)).json();
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const mats = createMaterials();
  const M = mats.byName;
  const root = new THREE.Group();
  root.name = 'base-city';
  engine.scene.add(root);
  const { quality, renderer } = engine;
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const size = index.chunkSize, half = index.span / 2, margin = index.ortho.margin;

  // --- terrain heights -----------------------------------------------------------------------
  const raw = await (await fetch(base + index.terrain.url)).arrayBuffer();
  const dem = new Dem({ size: index.terrain.size, span: index.span, heights: new Int16Array(raw), scale: index.terrain.scale });
  physics.setTerrain(dem);

  async function loadImage(path, maxPx) {
    const blob = await (await fetch(base + path)).blob();
    let bitmap = await createImageBitmap(blob);
    if (maxPx && bitmap.width > maxPx) {
      const small = await createImageBitmap(bitmap, { resizeWidth: maxPx, resizeHeight: maxPx, resizeQuality: 'medium' });
      bitmap.close();
      bitmap = small;
    }
    const tex = new THREE.Texture(bitmap);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.flipY = false; // row 0 of the image is the north edge = v 0
    tex.anisotropy = anisotropy;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.needsUpdate = true;
    return tex;
  }

  /** Ground patch of one chunk as a grid of `step` metres; uv is filled by `uvOf(x, z)`. */
  function patch(x0, z0, step, uvOf, skirt) {
    const n = size / step + 1;
    const pos = [], uv = [], nrm = [], idx = [];
    const normal = [0, 1, 0];
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const x = x0 + c * step, z = z0 + r * step;
        pos.push(x, dem.heightAt(x, z), z);
        dem.normalAt(x, z, normal);
        nrm.push(normal[0], normal[1], normal[2]);
        uv.push(...uvOf(x, z));
      }
    }
    for (let r = 0; r < n - 1; r++) {
      for (let c = 0; c < n - 1; c++) {
        const a = r * n + c, b = a + 1, d = a + n, e = d + 1;
        idx.push(a, d, b, b, d, e);
      }
    }
    if (skirt) {
      // A short apron below the edge hides the seam against coarser neighbours.
      const edge = [];
      for (let c = 0; c < n; c++) edge.push(c);
      for (let r = 1; r < n; r++) edge.push(r * n + n - 1);
      for (let c = n - 2; c >= 0; c--) edge.push((n - 1) * n + c);
      for (let r = n - 2; r >= 1; r--) edge.push(r * n);
      const first = pos.length / 3;
      for (const i of edge) {
        pos.push(pos[i * 3], pos[i * 3 + 1] - skirt, pos[i * 3 + 2]);
        nrm.push(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]);
        uv.push(uv[i * 2], uv[i * 2 + 1]);
      }
      for (let k = 0; k < edge.length; k++) {
        const a = edge[k], b = edge[(k + 1) % edge.length], c = first + k, d = first + ((k + 1) % edge.length);
        idx.push(a, b, c, b, d, c);
      }
    }
    return { pos, uv, nrm, idx };
  }

  // --- far level: coarse ground for the whole city in one mesh, simple building blocks ---------
  const all = new Map(index.chunks.map((c) => [c.id, { ...c, state: 'idle', group: null, farIndex: null }]));
  let farGround;
  {
    const pos = [], uv = [], nrm = [];
    for (const c of all.values()) {
      const p = patch(c.x - size / 2, c.z - size / 2, FAR_STEP, (x, z) => [(x + half) / index.span, (z + half) / index.span], 0);
      const offset = pos.length / 3;
      pos.push(...p.pos); uv.push(...p.uv); nrm.push(...p.nrm);
      c.farIndex = p.idx.map((i) => i + offset);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const total = [...all.values()].reduce((s, c) => s + c.farIndex.length, 0);
    geo.setIndex(new THREE.BufferAttribute(new Uint32Array(total), 1));
    geo.computeBoundingSphere();
    farGround = new THREE.Mesh(geo, mats.ground(await loadImage(index.ortho.overview)));
    farGround.name = 'ground-far';
    farGround.receiveShadow = true;
    farGround.frustumCulled = false;
    root.add(farGround);
  }
  function refreshFarGround() {
    const attr = farGround.geometry.index;
    let n = 0;
    for (const c of all.values()) {
      if (c.state === 'ready') continue;
      attr.array.set(c.farIndex, n);
      n += c.farIndex.length;
    }
    attr.needsUpdate = true;
    farGround.geometry.setDrawRange(0, n);
  }
  refreshFarGround();

  const farBuildings = new Map();
  {
    const gltf = await loader.loadAsync(base + index.far);
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      o.material = M.far;
      farBuildings.set(o.name.slice(2), o);
    });
    root.add(gltf.scene);
  }

  // --- near chunks ---------------------------------------------------------------------------
  const trees = treeAssets();
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  const leaf = new THREE.Color(0.12, 0.22, 0.07);
  const v = new THREE.Vector3();
  let loading = 0;

  function addTrees(chunk, group, t) {
    const stride = 6, every = quality.treeEvery;
    const count = Math.ceil(t.length / stride / every);
    if (!count) return;
    const trunks = new THREE.InstancedMesh(trees.trunk, M.trunk, count);
    const crowns = new THREE.InstancedMesh(trees.crown, M.crown, count);
    for (let i = 0; i < count; i++) {
      const k = i * every * stride;
      const x = chunk.x + t[k], y = t[k + 1], z = chunk.z + t[k + 2], h = t[k + 3], r = t[k + 4], rgb = t[k + 5];
      // Crown: an ellipsoid whose top is the scanned height; never wider than the tree could carry.
      const ry = Math.max(1.1, Math.min(h * 0.36, h / 2 - 0.3));
      const rx = Math.min(r, h * 0.42, ry * 1.3);
      const tw = Math.min(0.4, 0.07 + h * 0.014);
      dummy.rotation.set(0, i * 2.399, 0);
      dummy.position.set(x, y, z);
      dummy.scale.set(tw, h - ry * 1.2, tw);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      dummy.position.set(x, y + h - ry, z);
      dummy.scale.set(rx, ry, rx);
      dummy.updateMatrix();
      crowns.setMatrixAt(i, dummy.matrix);
      // Colour from the photo, pulled a little towards leaf green so shaded crowns do not go black.
      tint.setRGB(((rgb >> 16) & 255) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255, THREE.SRGBColorSpace);
      tint.lerp(leaf, 0.35);
      crowns.setColorAt(i, tint);
    }
    crowns.instanceColor.needsUpdate = true;
    trunks.castShadow = crowns.castShadow = true;
    crowns.receiveShadow = true;
    trunks.userData.instanced = crowns.userData.instanced = true;
    group.add(trunks, crowns);
  }

  function activate(chunk, gltf, texture) {
    const group = gltf ? gltf.scene : new THREE.Group();
    const x0 = chunk.x - size / 2, z0 = chunk.z - size / 2, span = size + 2 * margin;
    const owned = [texture];

    const p = patch(x0, z0, quality.groundStep, (x, z) => [(x - x0 + margin) / span, (z - z0 + margin) / span], 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(p.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(p.nrm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(p.uv, 2));
    geo.setIndex(p.idx);
    const groundMat = mats.ground(texture);
    const ground = new THREE.Mesh(geo, groundMat);
    ground.name = 'ground';
    ground.receiveShadow = true;
    ground.userData.surface = 'ground';
    owned.push(groundMat);

    let roofMat = null;
    const meshes = [];
    group.traverse((o) => o.isMesh && meshes.push(o));
    for (const o of meshes) {
      if (o.name === 'collision') {
        o.updateWorldMatrix(true, false);
        const pos = o.geometry.attributes.position;
        const verts = new Float32Array(pos.count * 3);
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
          verts[i * 3] = v.x; verts[i * 3 + 1] = v.y; verts[i * 3 + 2] = v.z;
        }
        physics.addStaticMesh(`base:${chunk.id}`, verts, new Uint32Array(o.geometry.index.array));
        o.geometry.dispose();
        o.removeFromParent();
        continue;
      }
      if (o.name === 'roof') {
        roofMat = roofMat || mats.roof(texture);
        o.material = roofMat;
      } else {
        o.material = M[o.name] || M.far;
      }
      o.receiveShadow = true;
      o.castShadow = true;
      o.userData.surface = o.name === 'roofPlain' ? 'roof' : o.name;
    }
    if (roofMat) owned.push(roofMat);
    group.add(ground);
    addTrees(chunk, group, group.userData.trees || []);

    chunk.group = group;
    chunk.owned = owned;
    chunk.state = 'ready';
    root.add(group);
    const fb = farBuildings.get(chunk.id);
    if (fb) fb.visible = false;
    refreshFarGround();
  }

  function release(chunk) {
    if (chunk.group) {
      chunk.group.traverse((o) => {
        if (o.isMesh && !o.userData.instanced) o.geometry.dispose();
        if (o.isInstancedMesh) o.dispose();
      });
      chunk.group.removeFromParent();
      chunk.group = null;
    }
    for (const res of chunk.owned || []) {
      if (res.isTexture) res.image?.close?.();
      res.dispose();
    }
    chunk.owned = null;
    physics.removeStatic(`base:${chunk.id}`);
    chunk.state = 'idle';
    const fb = farBuildings.get(chunk.id);
    if (fb) fb.visible = true;
    refreshFarGround();
  }

  async function load(chunk) {
    chunk.state = 'loading';
    loading++;
    try {
      const [gltf, texture] = await Promise.all([
        chunk.near ? loader.loadAsync(`${base}chunks/${chunk.id}.glb`) : null,
        loadImage(`${index.ortho.dir}${chunk.id}.webp`, quality.orthoPx),
      ]);
      if (chunk.state === 'loading') activate(chunk, gltf, texture);
    } catch (err) {
      console.warn('chunk failed', chunk.id, err);
      chunk.state = 'idle';
    } finally {
      loading--;
    }
  }

  const radius = quality.nearRadius;
  const reach = size * 0.75;

  return {
    index,
    dem,
    root,
    materials: mats,
    /** Number of chunks still wanted but not ready (0 = area around the focus is fully loaded). */
    pending: 0,
    update(focus) {
      const wanted = [];
      for (const c of all.values()) {
        const d = Math.hypot(c.x - focus.x, c.z - focus.z);
        if (d < radius + reach) {
          if (c.state === 'idle') wanted.push([d, c]);
        } else if (d > radius + reach + 80 && c.state === 'ready') {
          release(c);
        }
      }
      wanted.sort((a, b) => a[0] - b[0]);
      for (const [, c] of wanted) {
        if (loading >= MAX_PARALLEL) break;
        load(c);
      }
      this.pending = wanted.length + loading;
    },
    /** Building collision is only present for loaded chunks: true when the chunk under (x, z) is ready. */
    readyAt(x, z) {
      const cx = Math.floor((x + half) / size);
      const cz = Math.floor((z + half) / size);
      const c = all.get(`${cx}_${cz}`);
      return !c || c.state === 'ready';
    },
  };
}
