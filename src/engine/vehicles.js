/**
 * Real AAA High-Poly 3D GLB Vehicle Fleet + Rigged Skeletally Animated Human Character + High-Poly AI Traffic!
 * Replaces 1991 box cars and cylinder humans with genuine studio-grade 3D GLB assets:
 *  1. BMW M3 E30 (1988)             -> /models/car_bmw_e30.glb
 *  2. Ferrari 458 Italia Spyder     -> /models/car_ferrari.glb
 *  3. Mercedes-Benz GLE 63 AMG      -> /models/car_mercedes_suv.glb
 *  4. Tesla Model 3                 -> /models/car_sedan.glb
 *  5. Rigged Skeletal Human Player  -> /models/human_player.glb (Idle / Walk / Run AnimationMixer!)
 */
import * as THREE from 'three';
import {world} from './worldBounds.js';
import {canOccupy,vehicleHull} from './drivingCollision.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { buildCatalogCarMesh, pickWeightedCatalogEntry } from './carCatalog50.js';

// The street meshes already contain every raised curb, road camber and
// bridge deck. Index their top faces once without duplicating positions.
// BucketBuilder writes consecutive triangle vertices in world coordinates.
export function createVehicleGround(cityRoot,mats,dem){
  const layers=new Set([mats.roadMarked,mats.roadPlain,mats.cobble,mats.hlavnePlazaGranite,
    mats.hlavneRoadGranite,mats.sidewalk,mats.cycleway,mats.railBallast].filter(Boolean));
  const surfaces=[];
  // Restrict to street batches. Buildings and steps may reuse sidewalk
  // material above ground level, including roofs of covered passages.
  for(const group of cityRoot.children){
    if(!group.children.some(o=>o.isMesh&&(o.material===mats.roadPlain||o.material===mats.roadMarked)))continue;
    for(const o of group.children)if(o.isMesh&&layers.has(o.material))surfaces.push(o.geometry.attributes.position.array);
  }
  const cell=12;
  const cols=Math.ceil((world.east-world.west)/cell),rows=Math.ceil((world.south-world.north)/cell);
  const col=x=>Math.floor((x-world.west)/cell),row=z=>Math.floor((z-world.north)/cell);
  const starts=new Uint32Array(cols*rows+1);
  let faces;
  function index(){
    for(let id=0;id<surfaces.length;id++){
      const p=surfaces[id];
      for(let j=0;j<p.length;j+=9){
        const x=p[j],z=p[j+2],x1=p[j+3],z1=p[j+5],x2=p[j+6],z2=p[j+8];
        if(Math.abs((x1-x)*(z2-z)-(x2-x)*(z1-z))<1e-7)continue;
        const x0=Math.max(0,col(Math.min(x,x1,x2))),xn=Math.min(cols-1,col(Math.max(x,x1,x2)));
        const z0=Math.max(0,row(Math.min(z,z1,z2))),zn=Math.min(rows-1,row(Math.max(z,z1,z2)));
        for(let r=z0;r<=zn;r++)for(let c=x0;c<=xn;c++){
          const k=r*cols+c;
          if(!faces)starts[k]++;
          else faces[--starts[k]]=(id<<24)|j;
        }
      }
    }
  }
  index();
  for(let i=1;i<starts.length;i++)starts[i]+=starts[i-1];
  faces=new Uint32Array(starts[starts.length-1]);
  index();

  // Match the exact diagonal and half-cell spacing of the terrain mesh
  // where tyres run off the asphalt. No universal road-height offset.
  const step=dem.span/(dem.res-1)*.5;
  function ground(x,z){
    const a=step*Math.floor(x/step),b=step*Math.floor(z/step);
    const u=(x-a)/step,v=(z-b)/step;
    const h0=dem.heightAt(a,b),h1=dem.heightAt(a+step,b+step);
    const middle=u>v?dem.heightAt(a+step,b):dem.heightAt(a,b+step);
    return h0*(1-Math.max(u,v))+h1*Math.min(u,v)+middle*Math.abs(u-v);
  }
  function heightAt(x,z){
    const k=row(z)*cols+col(x);
    let y=ground(x,z);
    for(let i=starts[k];i<starts[k+1];i++){
      const ref=faces[i],p=surfaces[ref>>>24],j=ref&0xffffff;
      const dx=x-p[j],dz=z-p[j+2];
      const ax=p[j+3]-p[j],az=p[j+5]-p[j+2],bx=p[j+6]-p[j],bz=p[j+8]-p[j+2];
      const det=ax*bz-az*bx;
      const u=(dx*bz-dz*bx)/det;
      if(u<-.00001||u>1.00001)continue;
      const v=(dz*ax-dx*az)/det;
      if(v<-.00001||u+v>1.00001)continue;
      y=Math.max(y,(1-u-v)*p[j+1]+u*p[j+4]+v*p[j+7]);
    }
    return y;
  }
  function pose({pos,heading,spec}){
    const s=Math.sin(heading),c=Math.cos(heading);
    const span=spec.width*.82,base=spec.wheelbase;
    const dx=s*base*.5,dz=c*base*.5,hx=c*span*.5,hz=-s*span*.5;
    const fl=heightAt(pos.x+dx+hx,pos.z+dz+hz),fr=heightAt(pos.x+dx-hx,pos.z+dz-hz);
    const rl=heightAt(pos.x-dx+hx,pos.z-dz+hz),rr=heightAt(pos.x-dx-hx,pos.z-dz-hz);
    // YXZ rotation: positive X rotation lowers the front (+Z).
    return {y:(fl+fr+rl+rr)*.25,slopePitch:Math.atan2(rl+rr-fl-fr,2*base),
      slopeRoll:Math.atan2(fl+rl-fr-rr,2*span)};
  }
  return {heightAt,pose,indexBytes:starts.byteLength+faces.byteLength};
}

function makeContactShadowTexture() {
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 256;
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(64, 128, 12, 64, 128, 60);
  g.addColorStop(0, 'rgba(0,0,0,0.68)');
  g.addColorStop(0.62, 'rgba(0,0,0,0.34)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 256);
  return new THREE.CanvasTexture(cv);
}

let contactShadowTexture;

function createLoader() {
  const draco = new DRACOLoader();
  draco.setDecoderPath('/draco/');
  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);
  loader.setMeshoptDecoder(MeshoptDecoder);
  return loader;
}

export const VEHICLE_SPECS = [
  {
    id: 'bmw_e30',
    file: '/models/car_bmw_e30.glb',
    name: 'BMW M3 E30',
    year: 1988,
    plate: 'RS-030M3',
    targetLen: 4.36,
    rotOffsetY: 0,
    topKmh: 225,
    accel: 16.5,
    baseHz: 54,
    isV8: false,
    wheelbase: 2.56,
    width: 1.72,
    length: 4.36,
  },
  {
    id: 'ferrari',
    file: '/models/car_ferrari.glb',
    name: 'Ferrari 458 Italia',
    year: 2014,
    plate: 'RS-458IT',
    targetLen: 4.52,
    rotOffsetY: Math.PI,
    topKmh: 240,
    accel: 21.0,
    baseHz: 68,
    isV8: true,
    wheelbase: 2.65,
    width: 1.94,
    length: 4.52,
  },
  {
    id: 'mercedes_gle',
    file: '/models/car_mercedes_suv.glb',
    name: 'Mercedes-Benz GLE 63 AMG',
    year: 2016,
    plate: 'RS-063AM',
    targetLen: 4.86,
    rotOffsetY: 0,
    topKmh: 230,
    accel: 17.5,
    baseHz: 42,
    isV8: true,
    wheelbase: 2.91,
    width: 2.00,
    length: 4.86,
  },
  {
    id: 'tesla_m3',
    file: '/models/car_sedan.glb',
    name: 'Tesla Model 3',
    year: 2021,
    plate: 'RS-003EV',
    targetLen: 4.68,
    rotOffsetY: Math.PI,
    topKmh: 220,
    accel: 19.5,
    baseHz: 78,
    isV8: false,
    wheelbase: 2.87,
    width: 1.85,
    length: 4.68,
  },
];

function normalizeCarRoot(rawScene, spec, isTraffic = false) {
  const wrapper = new THREE.Group();
  const inner = rawScene.clone(true);

  const box0 = new THREE.Box3().setFromObject(inner);
  const sz0 = box0.getSize(new THREE.Vector3());
  const maxHoriz = Math.max(sz0.x, sz0.z);
  const scale = spec.targetLen / Math.max(0.001, maxHoriz);
  inner.scale.setScalar(scale);
  inner.rotation.y = spec.rotOffsetY;
  inner.updateMatrixWorld(true);

  const box1 = new THREE.Box3().setFromObject(inner);
  const ctr1 = box1.getCenter(new THREE.Vector3());
  inner.position.set(-ctr1.x, -box1.min.y, -ctr1.z);

  const wheelNodes = [];
  inner.traverse((o) => {
    if (o.isMesh) {
      // Cars use our crisp radial ground contact shadow right under the tires;
      // avoiding 800k-tri shadow-map re-rasterization keeps FPS locked at 60 on all devices!
      o.castShadow = false;
      o.receiveShadow = !isTraffic;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!m) continue;
        // CRITICAL: Never allow transmission > 0 in WebGL2 (forces expensive full-scene double render pass!)
        if (m.transmission && m.transmission > 0) {
          m.transmission = 0;
          m.transparent = true;
          m.opacity = Math.min(m.opacity ?? 1, 0.36);
          m.roughness = 0.08;
          m.metalness = 0.28;
        }
        if (m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) {
          m.envMapIntensity = Math.max(m.envMapIntensity ?? 1.0, isTraffic ? 1.15 : 1.45);
        }
      }
    }
    const nm = (o.name || '').toLowerCase();
    if (/wheel_fl|wheel_fr|wheel_rl|wheel_rr|wheel\.fl|wheel\.fr|wheel\.rl|wheel\.rr/.test(nm)) {
      wheelNodes.push(o);
    }
  });

  wrapper.add(inner);
  return { wrapper, wheelNodes };
}

// The two cars in the measured bays use the same assets as traffic. A
// tour of this shop only needs these two, and can fall back to instances.
const bayCars=VEHICLE_SPECS.filter(s=>s.id==='bmw_e30'||s.id==='tesla_m3');
export async function loadBayCars(){
  const loader=createLoader();
  return Object.fromEntries(await Promise.all(bayCars.map(async spec=>
    [spec.id,await loader.loadAsync(spec.file)])));
}

export function parkedCar(assets,index){
  // Use our 50-car realistic European GLB catalog whenever full assets are loaded!
  const entry = pickWeightedCatalogEntry(index);
  if (assets?.[entry.base]) {
    const built = buildCatalogCarMesh(assets, entry, { isParked: true });
    if (built) return built.root;
  }
  const spec=bayCars[index % bayCars.length];
  if(!assets?.[spec.id])return null;
  const {root}=createVehicleInstance(spec,assets[spec.id],{isTraffic:true});
  root.scale.setScalar(4.36/spec.targetLen);
  return root;
}

export async function loadAllAAAModels(onProgress) {
  const loader = createLoader();
  const loadOne = async (url) => {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        return await new Promise((res, rej) => loader.load(url, res, undefined, rej));
      } catch (err) {
        if (attempt === 1) throw err;
        await new Promise((r) => setTimeout(r, 250));
      }
    }
  };

  const results = {};
  const jobs = [
    ...VEHICLE_SPECS.map((s) => ({ key: s.id, url: s.file })),
    { key: 'human', url: '/models/human_player.glb' },
    { key: 'anim_idle', url: '/models/anim_idle.glb' },
    { key: 'anim_walk', url: '/models/anim_walk.glb' },
    { key: 'anim_run', url: '/models/anim_run.glb' },
  ];

  let done = 0;
  // Load in clean batches of 4 to avoid saturating HTTP/1.1 connection limits
  for (let i = 0; i < jobs.length; i += 4) {
    const batch = jobs.slice(i, i + 4);
    await Promise.all(
      batch.map(async (j) => {
        results[j.key] = await loadOne(j.url);
        done++;
        if (onProgress) onProgress(done, jobs.length);
      })
    );
  }
  return results;
}

export function createVehicleInstance(spec, gltfAsset, { isTraffic = false } = {}) {
  const root = new THREE.Group();
  const { wrapper, wheelNodes } = normalizeCarRoot(gltfAsset.scene, spec, isTraffic);
  root.add(wrapper);

  // Preserve the GLB wheel bind pose. Only individually rigged axles
  // have a steering pivot; leave single combined wheel meshes alone.
  const wheels = wheelNodes.map(node => {
    const center = node.getWorldPosition(new THREE.Vector3());
    node.rotation.reorder('YXZ');
    return {node, x:center.x, radius:THREE.MathUtils.clamp(center.y,.27,.43),
      front:/wheel[._]f[lr]/i.test(node.name), yaw:node.rotation.y};
  });

  // Soft dark ground contact shadow right under tires
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(spec.width * 1.45, spec.length * 1.15),
    new THREE.MeshBasicMaterial({ map: contactShadowTexture ??= makeContactShadowTexture(), transparent: true, depthWrite: false })
  );
  shadowPlane.rotation.x = -Math.PI * 0.5;
  shadowPlane.position.y = 0.03;
  root.add(shadowPlane);

  return {
    spec,
    root,
    body: wrapper,
    wheelNodes,
    pos: new THREE.Vector3(),
    heading: 0,
    speed: 0,
    steerAngle: 0,
    wheelSpin: 0,
    headlightsOn: false,
    pitch: 0,
    roll: 0,
    setHeadlights(on) {
      this.headlightsOn = !!on;
    },
    updateWheels(dt) {
      if (!this.wheelNodes.length) return;
      const spinDir = this.spec.rotOffsetY === Math.PI ? -1 : 1;
      const curvature = Math.tan(this.steerAngle) / this.spec.wheelbase;
      for (const w of wheels) {
        // Inside tyres follow a shorter path than the outside pair.
        const along = 1 - curvature * w.x;
        const across = w.front ? curvature * this.spec.wheelbase : 0;
        w.node.rotation.y = w.yaw + Math.atan2(across,along);
        w.node.rotation.x += spinDir * this.speed * Math.hypot(along,across) * dt / w.radius;
      }
    },
  };
}

/**
 * Photorealistic Rigged Civilian Human Character (/models/human_player.glb)
 * Driven by studio motion-capture Idle, Walk, and Run clips via THREE.AnimationMixer!
 */
export function createRiggedPedestrian(gltfAssets) {
  const root = new THREE.Group();
  const model = gltfAssets.human.scene;

  const box0 = new THREE.Box3().setFromObject(model);
  const sz0 = box0.getSize(new THREE.Vector3());
  const scale = 1.78 / Math.max(0.1, sz0.y);
  model.scale.setScalar(scale);
  model.rotation.y = 0; // Photorealistic civilian faces +Z natively!
  model.updateMatrixWorld(true);

  const box1 = new THREE.Box3().setFromObject(model);
  const ctr1 = box1.getCenter(new THREE.Vector3());
  model.position.set(-ctr1.x, -box1.min.y, -ctr1.z);

  model.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (m && m.transmission && m.transmission > 0) m.transmission = 0;
      }
    }
  });
  root.add(model);

  const sh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.95),
    new THREE.MeshBasicMaterial({ map: contactShadowTexture ??= makeContactShadowTexture(), transparent: true, depthWrite: false })
  );
  sh.rotation.x = -Math.PI * 0.5;
  sh.position.y = 0.03;
  root.add(sh);

  const mixer = new THREE.AnimationMixer(model);
  const prepareClip = (asset) => {
    const raw = asset?.animations?.[0];
    if (!raw) return null;
    const clip = raw.clone();
    // Strip Hips translation tracks so mocap stays cleanly in-place over ground!
    clip.tracks = clip.tracks.filter((t) => !t.name.endsWith('.position'));
    return mixer.clipAction(clip);
  };

  const idleAct = prepareClip(gltfAssets.anim_idle);
  const walkAct = prepareClip(gltfAssets.anim_walk) || idleAct;
  const runAct = prepareClip(gltfAssets.anim_run) || walkAct;

  let currentAct = idleAct;
  if (currentAct) {
    currentAct.reset().play();
    mixer.update(0.15); // Start directly in natural relaxed standing pose!
  }

  function switchAction(nextAct) {
    if (!nextAct || nextAct === currentAct) return;
    nextAct.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play();
    if (currentAct) currentAct.crossFadeTo(nextAct, 0.22, false);
    currentAct = nextAct;
  }

  return {
    root,
    pos: new THREE.Vector3(),
    heading: 0,
    vy: 0,
    jumpOffset: 0,
    animate(speed, dt) {
      if (speed > 4.8) switchAction(runAct);
      else if (speed > 0.35) switchAction(walkAct);
      else switchAction(idleAct);
      mixer.update(dt);
    },
  };
}

/**
 * Ambient AI traffic using our REAL high-poly GLB cars cruising through Rimavská Sobota's main avenues!
 */
export function createAmbientTraffic(scene, dem, trafficPaths, gltfAssets, ground, grid) {
  const group = new THREE.Group();
  const agents = [];
  const usable = trafficPaths.filter((p) => p.length >= 6);
  const count = Math.min(10, usable.length);
  const specByBase = Object.fromEntries(VEHICLE_SPECS.map((s) => [s.id, s]));

  for (let i = 0; i < count; i++) {
    const path = usable[(i * 7 + 2) % usable.length];
    const entry = pickWeightedCatalogEntry(100 + i * 3);
    const spec = specByBase[entry.base] || VEHICLE_SPECS[2];
    const built = buildCatalogCarMesh(gltfAssets, entry, { isTraffic: true });
    let car;
    if (built) {
      let wheelSpin = 0;
      const wheelRadius = 0.34;
      car = {
        spec,
        entry,
        root: built.root,
        pos: new THREE.Vector3(),
        heading: 0,
        speed: 0,
        updateWheels(dt) {
          wheelSpin += (this.speed / wheelRadius) * dt;
          for (const w of built.wheelNodes) w.rotation.x = wheelSpin;
        },
      };
    } else {
      car = createVehicleInstance(spec, gltfAssets[spec.id], { isTraffic: true });
    }
    car.hull=vehicleHull(spec);
    // Offset shared vertices once. A new perpendicular on every segment
    // would move the car laterally at each bend in the mapped centreline.
    const lanes=[1,-1].map(dir=>path.map(([x,z],k)=>{
      const a=path[Math.max(0,k-1)],b=path[Math.min(path.length-1,k+1)];
      const dx=b[0]-a[0],dz=b[1]-a[1],t=dir*1.78/(Math.hypot(dx,dz)||1);
      return [x-dz*t,z+dx*t];
    }));
    const dir = i % 2 === 0 ? 1 : -1;
    const lane = lanes[dir === 1 ? 0 : 1];
    const minIdx = dir === 1 ? 0 : 1;
    const maxIdx = dir === 1 ? lane.length - 2 : lane.length - 1;
    let segIdx = Math.max(minIdx, Math.min(maxIdx, Math.floor((i / Math.max(1, count)) * (lane.length - 2))));
    let spawnOk = false;
    for (let attempt = 0; attempt < lane.length - 1; attempt++) {
      const idx = minIdx + ((segIdx - minIdx + attempt) % Math.max(1, maxIdx - minIdx + 1));
      const [sx, sz] = lane[idx], [nx, nz] = lane[idx + dir];
      const sh = Math.atan2(nx - sx, nz - sz);
      if (!grid || canOccupy(grid, sx, sz, sh, car.hull)) {
        segIdx = idx;
        car.pos.set(sx, dem.surfaceAt(sx, sz), sz);
        car.heading = sh;
        car.root.position.copy(car.pos);
        car.root.rotation.set(0, sh, 0, 'YXZ');
        spawnOk = true;
        break;
      }
    }
    if (!spawnOk) continue;
    group.add(car.root);
    agents.push({
      car, lanes,
      segIdx,
      t: 0,
      dir,
      speed: 7.5 + (i % 4) * 1.5,
      stuckTime: 0,
      hiddenTurn: false,
    });
  }
  scene.add(group);

  function flipToOppositeEnd(a) {
    a.dir = -a.dir;
    const nextLane = a.lanes[a.dir === 1 ? 0 : 1];
    a.segIdx = a.dir === 1 ? 0 : nextLane.length - 1;
    a.t = 0;
    a.stuckTime = 0;
    const [sx, sz] = nextLane[a.segIdx];
    const [nx, nz] = nextLane[a.segIdx + a.dir];
    a.car.pos.x = sx;
    a.car.pos.z = sz;
    a.car.heading = Math.atan2(nx - sx, nz - sz);
  }

  function update(dt, playerPos) {
    for (const a of agents) {
      const car = a.car;
      if (a.hiddenTurn) {
        const lane = a.lanes[a.dir === 1 ? 0 : 1];
        const [sx, sz] = lane[a.segIdx];
        if (Math.hypot(sx - playerPos.x, sz - playerPos.z) > 75) {
          a.hiddenTurn = false;
          car.root.visible = true;
        }
        continue;
      }
      const path = a.lanes[a.dir === 1 ? 0 : 1];
      const nextIdx = a.segIdx + a.dir;
      if (nextIdx < 0 || nextIdx >= path.length) {
        car.speed = 0;
        const playerDist = Math.hypot(car.pos.x - playerPos.x, car.pos.z - playerPos.z);
        flipToOppositeEnd(a);
        if (playerDist <= 75) {
          a.hiddenTurn = true;
          car.root.visible = false;
        }
        continue;
      }
      const [x, z] = path[a.segIdx], [x1, z1] = path[nextIdx];
      const dx = x1 - x, dz = z1 - z, len = Math.hypot(dx, dz);
      if (len < 0.01) { a.segIdx = nextIdx; continue; }
      const px = x + dx * a.t, pz = z + dz * a.t;
      const heading = Math.atan2(dx, dz);
      if (grid && !canOccupy(grid, px, pz, heading, car.hull)) {
        car.speed = 0;
        a.stuckTime += dt;
        if (a.stuckTime > 2.5 || Math.hypot(px - playerPos.x, pz - playerPos.z) > 75) {
          const nearPlayer = Math.hypot(px - playerPos.x, pz - playerPos.z) <= 75;
          flipToOppositeEnd(a);
          if (nearPlayer) {
            a.hiddenTurn = true;
            car.root.visible = false;
          }
        }
        continue;
      }
      a.stuckTime = 0;
      car.pos.x = px; car.pos.z = pz; car.heading = heading;
      const pose = ground?.pose(car);
      car.pos.y = pose?.y ?? dem.surfaceAt(px, pz);
      car.root.position.copy(car.pos);
      car.root.rotation.set(pose?.slopePitch ?? 0, heading, pose?.slopeRoll ?? 0, 'YXZ');
      const distance = Math.hypot(px - playerPos.x, pz - playerPos.z);
      const target = Math.min(a.speed, Math.max(0, distance - 9));
      car.speed = THREE.MathUtils.clamp(target, car.speed - 10 * dt, car.speed + 3 * dt);
      if (distance < 7) car.speed = 0;
      car.updateWheels(dt);
      a.t += car.speed * dt / len;
      if (a.t >= 1) { a.t = 0; a.segIdx = nextIdx; }
    }
  }

  return { group, agents, update };
}
