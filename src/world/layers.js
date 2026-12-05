/**
 * Pluggable world layers. The manifest (public/world/world.json) lists what the world is made of;
 * each type below knows how to load one kind of content. This is the extension point for
 * photoreal capture and for anything added later.
 *
 *   base      schematic city compiled from open data                       (baseLayer.js)
 *   tiles3d   OGC 3D Tiles 1.x: photogrammetry meshes from RealityScan, Metashape, DJI Terra...
 *   splat     3D Gaussian splats (.spz .ply .sog .ksplat): photoreal capture of streets/squares
 *   model     a single glTF/GLB placed in the world
 *
 * Common layer fields: id, type, url, enabled, position [x,y,z] or lat/lon, onGround, rotationY (deg), scale,
 * mask [[x,z]...] (polygon where the schematic buildings step aside; applied at build time),
 * collision (url of a low-poly GLB used for physics instead of the visual data).
 * Heavy libraries are imported only when a layer of that type is present.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const gltfLoader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

function place(object, layer, ctx, onGroundDefault = false) {
  if (layer.lat != null && layer.lon != null) {
    const p = ctx.geo.toWorld(layer.lat, layer.lon);
    object.position.set(p.x, layer.position?.[1] ?? 0, p.z);
  } else if (layer.position) {
    object.position.fromArray(layer.position);
  }
  // onGround: the layer's y is measured from the terrain under its anchor instead of from sea level 0.
  if (layer.onGround ?? onGroundDefault) object.position.y += ctx.dem.heightAt(object.position.x, object.position.z);
  if (layer.rotationY) object.rotation.y = THREE.MathUtils.degToRad(layer.rotationY);
  if (layer.scale) object.scale.setScalar(layer.scale);
  object.updateMatrixWorld(true);
}

/** Register every mesh under `object` as static collision. */
export function addCollisionFrom(object, physics, id) {
  const verts = [];
  const indices = [];
  const v = new THREE.Vector3();
  object.updateWorldMatrix(true, true);
  object.traverse((o) => {
    if (!o.isMesh) return;
    const p = o.geometry.attributes.position;
    const base = verts.length / 3;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
      verts.push(v.x, v.y, v.z);
    }
    if (o.geometry.index) for (const i of o.geometry.index.array) indices.push(base + i);
    else for (let i = 0; i < p.count; i++) indices.push(base + i);
  });
  physics.addStaticMesh(id, new Float32Array(verts), new Uint32Array(indices));
}

async function loadCollisionProxy(layer, ctx, anchor) {
  if (!layer.collision) return;
  const gltf = await gltfLoader.loadAsync(layer.collision);
  const holder = new THREE.Group();
  holder.position.copy(anchor.position);
  holder.rotation.copy(anchor.rotation);
  holder.scale.copy(anchor.scale);
  holder.add(gltf.scene);
  addCollisionFrom(holder, ctx.physics, `layer:${layer.id}`);
}

const TYPES = {
  async tiles3d(layer, ctx) {
    const [{ TilesRenderer }, { ReorientationPlugin, TilesFadePlugin }] = await Promise.all([
      import('3d-tiles-renderer'),
      import('3d-tiles-renderer/plugins'),
    ]);
    const tiles = new TilesRenderer(layer.url);
    tiles.registerPlugin(new TilesFadePlugin());
    if (layer.georeferenced) {
      // Tileset in earth-centred coordinates: bring the world origin to (0,0,0), up = +Y.
      tiles.registerPlugin(new ReorientationPlugin({
        lat: THREE.MathUtils.degToRad(ctx.geo.origin.lat),
        lon: THREE.MathUtils.degToRad(ctx.geo.origin.lon),
        height: layer.originHeight ?? 0,
      }));
    } else if (layer.upAxis !== 'y') {
      // Local tileset (east, north, up) as exported by photogrammetry tools: turn Z-up into our Y-up.
      tiles.group.rotation.x = -Math.PI / 2;
    }
    tiles.setCamera(ctx.engine.camera);
    tiles.setResolutionFromRenderer(ctx.engine.camera, ctx.engine.renderer);
    tiles.errorTarget = layer.errorTarget ?? 12;
    const anchor = new THREE.Group();
    anchor.name = `layer:${layer.id}`;
    anchor.add(tiles.group);
    place(anchor, layer, ctx);
    ctx.engine.scene.add(anchor);
    tiles.addEventListener('load-model', ({ scene }) => {
      scene.traverse((o) => {
        if (o.isMesh) o.receiveShadow = true;
      });
    });
    await loadCollisionProxy(layer, ctx, anchor);
    return {
      object: anchor,
      update() {
        ctx.engine.camera.updateMatrixWorld();
        tiles.update();
      },
    };
  },

  async splat(layer, ctx) {
    const { SparkRenderer, SplatMesh } = await import('@sparkjsdev/spark');
    if (!ctx.spark) {
      ctx.spark = new SparkRenderer({ renderer: ctx.engine.renderer });
      ctx.engine.scene.add(ctx.spark);
    }
    const splat = new SplatMesh({ url: layer.url });
    const anchor = new THREE.Group();
    anchor.name = `layer:${layer.id}`;
    // Most capture tools export splats with +Y down; flip unless the layer says otherwise.
    if (layer.flipY !== false) splat.quaternion.set(1, 0, 0, 0);
    anchor.add(splat);
    place(anchor, layer, ctx);
    ctx.engine.scene.add(anchor);
    await loadCollisionProxy(layer, ctx, anchor);
    return { object: anchor };
  },

  async model(layer, ctx) {
    const gltf = await gltfLoader.loadAsync(layer.url);
    const anchor = new THREE.Group();
    anchor.name = `layer:${layer.id}`;
    anchor.add(gltf.scene);
    place(anchor, layer, ctx, true);
    gltf.scene.traverse((o) => {
      if (o.isMesh) o.castShadow = o.receiveShadow = true;
    });
    ctx.engine.scene.add(anchor);
    if (layer.collision) await loadCollisionProxy(layer, ctx, anchor);
    else if (layer.solid !== false) addCollisionFrom(anchor, ctx.physics, `layer:${layer.id}`);
    return { object: anchor };
  },
};

/** Register a new layer type at runtime (future content kinds). */
export function registerLayerType(name, loader) {
  TYPES[name] = loader;
}

/**
 * Load every enabled non-base layer of the manifest. A failing layer is reported and skipped:
 * one broken capture must not take the whole city down.
 */
export async function loadLayers(layers, ctx) {
  const loaded = [];
  for (const layer of layers) {
    if (layer.type === 'base' || layer.enabled === false) continue;
    const type = TYPES[layer.type];
    if (!type) {
      console.warn(`Unknown layer type "${layer.type}" (${layer.id})`);
      continue;
    }
    try {
      loaded.push({ layer, ...(await type(layer, ctx)) });
    } catch (err) {
      console.error(`Layer "${layer.id}" failed to load`, err);
      ctx.onError?.(layer, err);
    }
  }
  return {
    loaded,
    update(dt) {
      for (const l of loaded) l.update?.(dt);
    },
  };
}
