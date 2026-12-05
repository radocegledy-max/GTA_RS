/**
 * Base city layer: the schematic city compiled by tools/build-world.mjs.
 * Whole city is always present at low detail (far.glb); chunks near the player are swapped for
 * full detail and get their collision registered with the physics world.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { Dem } from '../core/dem.js';
import { createMaterials } from './materials.js';

const MAX_PARALLEL = 3;

function treeAssets() {
  const trunk = new THREE.CylinderGeometry(0.14, 0.22, 2.6, 6);
  trunk.translate(0, 1.3, 0);
  const crown = new THREE.IcosahedronGeometry(2.3, 1);
  // Break the perfect sphere so the crowns read as foliage volumes, not balls.
  const p = crown.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 0.82 + 0.36 * Math.abs(Math.sin(p.getX(i) * 3.1 + p.getY(i) * 5.3 + p.getZ(i) * 4.7));
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.92, p.getZ(i) * k);
  }
  crown.translate(0, 4.4, 0);
  crown.computeVertexNormals();
  return {
    trunk,
    crown,
    trunkMat: new THREE.MeshStandardMaterial({ color: 0x4d3b2c, roughness: 0.95 }),
    crownMat: new THREE.MeshStandardMaterial({ color: 0x4f7a37, roughness: 0.9, flatShading: true }),
  };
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

  // --- terrain -------------------------------------------------------------------------------
  const raw = await (await fetch(base + index.terrain.url)).arrayBuffer();
  const dem = new Dem({ size: index.terrain.size, span: index.span, heights: new Int16Array(raw), scale: index.terrain.scale });
  physics.setTerrain(dem);
  if (index.terrain.urban) {
    const mask = new Uint8Array(await (await fetch(base + index.terrain.urban)).arrayBuffer());
    mats.setUrbanMask(mask, index.terrain.size, index.span);
  }
  {
    const n = dem.size;
    const geo = new THREE.PlaneGeometry(dem.span, dem.span, n - 1, n - 1);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setY(i, dem.h[i]);
    geo.computeVertexNormals();
    const terrain = new THREE.Mesh(geo, M.terrain);
    terrain.receiveShadow = true;
    terrain.name = 'terrain';
    root.add(terrain);
  }

  // --- far level -----------------------------------------------------------------------------
  const far = new Map();
  {
    const gltf = await loader.loadAsync(base + index.far);
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      const kind = o.name[0];
      const id = o.name.slice(2);
      o.material = kind === 'g' ? M.farGround : M.far;
      o.receiveShadow = kind === 'g';
      if (!far.has(id)) far.set(id, []);
      far.get(id).push(o);
    });
    root.add(gltf.scene);
  }

  // --- near chunks ---------------------------------------------------------------------------
  const trees = treeAssets();
  const chunks = new Map(index.chunks.filter((c) => c.near).map((c) => [c.id, { ...c, state: 'idle', group: null }]));
  const dummy = new THREE.Object3D();
  const v = new THREE.Vector3();
  let loading = 0;

  function setFarVisible(id, visible) {
    for (const o of far.get(id) || []) o.visible = visible;
  }

  function activate(chunk, gltf) {
    const group = gltf.scene;
    const meshes = [];
    group.traverse((o) => o.isMesh && meshes.push(o));
    for (const o of meshes) {
      if (o.name === 'collision') {
        o.updateWorldMatrix(true, false);
        const p = o.geometry.attributes.position;
        const verts = new Float32Array(p.count * 3);
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
          verts[i * 3] = v.x; verts[i * 3 + 1] = v.y; verts[i * 3 + 2] = v.z;
        }
        physics.addStaticMesh(`base:${chunk.id}`, verts, new Uint32Array(o.geometry.index.array));
        o.geometry.dispose();
        o.removeFromParent();
        continue;
      }
      o.material = M[o.name] || M.far;
      o.receiveShadow = true;
      o.castShadow = o.name === 'wall' || o.name === 'roof';
      o.userData.surface = o.name;
    }
    const t = group.userData.trees || [];
    if (t.length) {
      const count = t.length / 4;
      const trunks = new THREE.InstancedMesh(trees.trunk, trees.trunkMat, count);
      const crowns = new THREE.InstancedMesh(trees.crown, trees.crownMat, count);
      for (let i = 0; i < count; i++) {
        dummy.position.set(chunk.x + t[i * 4], t[i * 4 + 1], chunk.z + t[i * 4 + 2]);
        dummy.rotation.y = i * 2.399;
        dummy.scale.setScalar(t[i * 4 + 3]);
        dummy.updateMatrix();
        trunks.setMatrixAt(i, dummy.matrix);
        crowns.setMatrixAt(i, dummy.matrix);
      }
      trunks.castShadow = crowns.castShadow = true;
      crowns.receiveShadow = true;
      trunks.userData.instanced = crowns.userData.instanced = true;
      group.add(trunks, crowns);
    }
    chunk.group = group;
    chunk.state = 'ready';
    root.add(group);
    setFarVisible(chunk.id, false);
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
    physics.removeStatic(`base:${chunk.id}`);
    chunk.state = 'idle';
    setFarVisible(chunk.id, true);
  }

  async function load(chunk) {
    chunk.state = 'loading';
    loading++;
    try {
      const gltf = await loader.loadAsync(`${base}chunks/${chunk.id}.glb`);
      if (chunk.state === 'loading') activate(chunk, gltf);
    } catch (err) {
      console.warn('chunk failed', chunk.id, err);
      chunk.state = 'idle';
    } finally {
      loading--;
    }
  }

  const radius = engine.quality.nearRadius;
  const reach = index.chunkSize * 0.75;

  return {
    index,
    dem,
    root,
    materials: mats,
    /** Number of chunks still wanted but not ready (0 = area around the focus is fully loaded). */
    pending: 0,
    update(focus) {
      const wanted = [];
      for (const c of chunks.values()) {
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
    /** Collision is only present for loaded chunks: true when the chunk under (x, z) is ready. */
    readyAt(x, z) {
      const cx = Math.floor((x + index.span / 2) / index.chunkSize);
      const cz = Math.floor((z + index.span / 2) / index.chunkSize);
      const c = chunks.get(`${cx}_${cz}`);
      return !c || c.state === 'ready';
    },
  };
}
