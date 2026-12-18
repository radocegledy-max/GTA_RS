import * as THREE from 'three';
import {scanOffsets} from './scanRegistration.js';
import {fetchAerialIndex, fetchAerialScan, intersectsAerialRegion} from './aerialScan.js';

const MAGIC = 0x31465253; // SRF1
const MARGIN = 0.85; // metres of registration tolerance outside the measured footprint
const linear = Float32Array.from({ length: 256 }, (_, i) => THREE.ColorManagement.toWorkingColorSpace(
  new THREE.Color(i / 255, 0, 0), THREE.SRGBColorSpace
).r);

function footprint(b, airborne = false) {
  const x = b.p.map(p => p[0]), z = b.p.map(p => p[1]);
  const minX = Math.min(...x) - MARGIN, maxX = Math.max(...x) + MARGIN;
  const minZ = Math.min(...z) - MARGIN, maxZ = Math.max(...z) + MARGIN;
  const base = b.yg ?? b.y0;
  // Do not infer the roof shape from the model. Leave headroom for ridges and chimneys.
  const floor = base + 0.48, top = base + Math.max(5, b.h + 5, b.scanHeight || 0);
  const edges = [];
  let perimeter = 0;
  for (const ring of [b.p, ...(b.ho || [])]) {
    ring.forEach(([a, c], i) => {
      const [u, v] = ring[(i + 1) % ring.length];
      const dx = u - a, dz = v - c, length2 = dx * dx + dz * dz;
      if (!length2) return;
      edges.push({ a, c, dx, dz, v, length2 });
      perimeter += Math.sqrt(length2);
    });
  }
  return {
    perimeter,
    overlaps(tile, half) {
      return tile.cx + half >= minX && tile.cx - half <= maxX &&
        tile.cz + half >= minZ && tile.cz - half <= maxZ &&
        tile.maxY >= floor && tile.minY <= top;
    },
    accepts(px, py, pz) {
      if (px < minX || px > maxX || pz < minZ || pz > maxZ) return false;
      // Preserve aerial ground samples and even peaks above an edited roof.
      if (!airborne && (py < floor || py > top)) return false;
      // Even-odd winding also excludes courtyards. Permit small survey offsets only
      // along actual edges, including corners, rather than around the bounding box.
      let inside = false;
      for (const { a, c, dx, dz, v, length2 } of edges) {
        const rx = px - a, rz = pz - c;
        if ((c > pz) !== (v > pz) && rx < rz * dx / dz) inside = !inside;
        const t = Math.min(1, Math.max(0, (rx * dx + rz * dz) / length2));
        if ((rx - t * dx) ** 2 + (rz - t * dz) ** 2 <= MARGIN ** 2) return true;
      }
      return inside;
    },
  };
}

async function readTile(tile, clip, signal) {
  if (!/^t_-?\d+_-?\d+\.srf\.gz$/.test(tile.file)) throw Error('Invalid tile path');
  const response = await fetch('/scan-tiles/' + tile.file + '?v=32', { signal });
  if (!response.ok) throw Error('Unavailable scan tile');
  let buffer = await response.arrayBuffer();
  // Some static servers already decode the Content-Encoding header.
  if (new DataView(buffer).getUint16(0) === 0x1f8b) {
    const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'));
    buffer = await new Response(stream).arrayBuffer();
  }
  signal.throwIfAborted();
  const view = new DataView(buffer);
  const n = view.getUint32(4, true);
  if (view.getUint32(0, true) !== MAGIC || n !== tile.n || buffer.byteLength !== 36 + 10 * n) {
    throw Error('Invalid SRF1 payload');
  }
  const [x0, y0, z0, sx, sy, sz, voxel] = Array.from({length: 7}, (_, i) => view.getFloat32(8 + i * 4, true));
  const offsets = await scanOffsets(tile.file, buffer, signal);
  const rgb = new Uint8Array(buffer, 36 + 6 * n, 3 * n);
  const positions = [], colors = [];
  let x = 0, y = 0, z = 0;
  for (let i = 0; i < n; i++) {
    const offset = 36 + 2 * i;
    x = (x + view.getUint16(offset, true)) & 65535;
    y = (y + view.getUint16(offset + 2 * n, true)) & 65535;
    z = (z + view.getUint16(offset + 4 * n, true)) & 65535;
    // Remove the common SRF1 horizontal bias measured on the 64 control footprints.
    const px=x0+x*sx/65535+.428, py=y0+y*sy/65535-(offsets ? offsets[i]/100 : 0), pz=z0+z*sz/65535+.236;
    if (!clip.accepts(px, py, pz)) continue;
    positions.push(px, py, pz);
    // Keep the original measured colours. Ignore the synthetic ambient occlusion channel.
    colors.push(linear[rgb[i]], linear[rgb[n + i]], linear[rgb[2 * n + i]]);
  }
  return { positions, colors, voxel };
}

function addPoints(group, { positions, colors, voxel }) {
  if (!positions.length) return;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const material = new THREE.PointsMaterial({ vertexColors: true, toneMapped: false, size: voxel * 1.5 });
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <logdepthbuf_vertex>',
      'gl_PointSize = clamp(gl_PointSize * projectionMatrix[1][1], 1.4, 17.0);\n#include <logdepthbuf_vertex>');
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>',
      'if (distance(gl_PointCoord, vec2(0.5)) > 0.5) discard;\n#include <color_fragment>');
  };
  group.add(new THREE.Points(geometry, material));
}

function dispose(group) {
  if (!group) return;
  group.removeFromParent();
  for (const child of group.children) {
    child.geometry.dispose();
    child.material.dispose();
  }
}

const number = new Intl.NumberFormat('sk-SK');
const ground = new THREE.Color('#717680');
const ramp = ['#184c94','#00867b','#eb8527'].map(color=>new THREE.Color(color));

// The cadastral nave polygon can omit the projecting bell tower. Use
// the landmark's world transform and the dimensions of its actual plinth.
// Keep the two outlines separate, leaving the neighbouring courtyard out.
function aerialPlans(building,root) {
  const plans=[building,...(building.scanParts || [])];
  if (root?.name==='Landmark_ReformedChurch' || root?.name==='Landmark_CatholicChurch') {
    const [center,half]=root.name==='Landmark_ReformedChurch'?[-18,3.9]:[15,3.8];
    const p=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>{
      const {x,z}=root.localToWorld(new THREE.Vector3(u*half,0,center+v*half));
      return [x,z];
    });
    plans.push({p});
  }
  return plans;
}

export function aerialPoints(building, survey, root) {
  const [shape,...others] = aerialPlans(building,root).map(plan=>footprint(plan,true));
  const positions=[], colors=[], kinds=[];
  let min=Infinity, max=-Infinity;
  for (let i=0; i<survey.classes.length; i++) {
    const x=survey.positions[3*i], y=survey.positions[3*i+1], z=survey.positions[3*i+2];
    if (!shape.accepts(x,y,z) && !others.some(p=>p.accepts(x,y,z))) continue;
    positions.push(x,y,z);
    kinds.push(survey.classes[i]);
    min=Math.min(min,y);
    max=Math.max(max,y);
  }
  const shade=new THREE.Color();
  for (let i=0; i<kinds.length; i++) {
    const h=(positions[3*i+1]-min)/(max-min||1);
    const color=kinds[i]===2 ? ground : h<.5 ?
      shade.lerpColors(ramp[0],ramp[1],2*h) : shade.lerpColors(ramp[1],ramp[2],2*h-1);
    colors.push(color.r,color.g,color.b);
  }
  return {positions,colors,voxel:.19};
}

// Orbit from the same side as the model, raised enough to see the roof.
// Fit the measured cloud itself: the model may have a much lower ridge.
function frameAerial(camera,controls,group) {
  const target=new THREE.Box3().setFromObject(group).getCenter(new THREE.Vector3());
  const direction=camera.position.clone().sub(controls.target).normalize();
  direction.y=Math.max(direction.y,Math.hypot(direction.x,direction.z)*1.12);
  direction.normalize();
  const right=new THREE.Vector3().crossVectors(camera.up,direction).normalize();
  const up=new THREE.Vector3().crossVectors(direction,right);
  const point=new THREE.Vector3();
  const slope=Math.tan(THREE.MathUtils.degToRad(camera.getEffectiveFOV())/2);
  let distance=2;
  for (const child of group.children) {
    const attr=child.geometry.getAttribute('position');
    for (let i=0; i<attr.count; i++) {
      point.fromBufferAttribute(attr,i).sub(target);
      const extent=Math.max(Math.abs(point.dot(right))/camera.aspect,Math.abs(point.dot(up)));
      distance=Math.max(distance,point.dot(direction)+1.15*extent/slope+.5);
    }
  }
  controls.target.copy(target);
  camera.position.copy(target).addScaledVector(direction,distance);
  controls.update();
}

export function installScanInspector({scene, draw, host, camera, controls, renderer}) {
  host.style.flexWrap = 'wrap';
  host.setAttribute('role','group');
  host.setAttribute('aria-label','Porovnanie s laserovým skenom');
  const model=document.createElement('button'), scan=document.createElement('button');
  const aerial=document.createElement('button'), note=document.createElement('small');
  const legend=document.createElement('span');
  legend.className='air-legend';
  legend.innerHTML='<span>Terén</span>Nižšie<i aria-hidden="true"></i>Vyššie';
  note.setAttribute('aria-live','polite');
  note.style.cssText='flex-basis:100%;color:#486071';
  const labels=new Map([[model,'Model'],[scan,'Sken LiDAR'],[aerial,'Letecký sken']]);
  for (const [button,label] of labels) {
    button.type='button';
    button.style.cssText='flex:1 1 0;padding:7px 4px;font-size:14px';
    button.textContent=label;
    button.onclick=()=>select(button);
  }
  aerial.style.flexBasis='100%';
  aerial.hidden=legend.hidden=true;
  host.replaceChildren(model,scan,aerial,legend,note);

  let manifest, state, pending, survey, index, checking;
  function explain() {
    note.textContent=state.current===model ?
      (aerial.hidden ? 'Porovnaj model s farebnými bodmi zo skenu.' :
        'Porovnaj model s pozemným alebo leteckým skenom.') :
      state.clouds.get(state.current).info;
  }

  // The small coverage polygon is shared across building changes. Only an
  // explicit click downloads the survey. A missing index leaves SRF1 usable.
  async function checkCoverage() {
    if (checking) return;
    if (!index) {
      checking=true;
      const task=new AbortController();
      const timer=setTimeout(()=>task.abort(),10000);
      try {
        index=await fetchAerialIndex(task.signal);
      } catch {
        return;
      } finally {
        clearTimeout(timer);
        checking=false;
      }
    }
    aerial.hidden=!aerialPlans(state.b,state.root).some(plan=>intersectsAerialRegion(plan,index.region));
    if (!pending && state.current===model) explain();
  }

  function restoreView() {
    if (!state.previous) return;
    // A building change may have installed a new clipping plane already.
    if (renderer && renderer.clippingPlanes===state.previous.unclipped) {
      renderer.clippingPlanes=state.previous.planes;
    }
    camera.position.copy(state.previous.position);
    controls.target.copy(state.previous.target);
    state.previous=null;
    controls.update();
  }
  function show(button) {
    state.current=button;
    state.root.visible=button===model;
    for (const [key,label] of labels) {
      const active=key===button;
      const cloud=state.clouds.get(key);
      if (cloud) cloud.group.visible=active;
      key.setAttribute('aria-pressed',String(active));
      key.style.background=active?'#125549':'#fff';
      key.style.color=active?'#fff':'#125549';
      key.textContent=label;
    }
    legend.hidden=button!==aerial;
    explain();
    if (button!==aerial) restoreView();
    else if (camera && controls && !state.previous) {
      state.previous={position:camera.position.clone(),target:controls.target.clone()};
      if (renderer) {
        state.previous.planes=renderer.clippingPlanes;
        state.previous.unclipped=[];
        renderer.clippingPlanes=state.previous.unclipped;
      }
      frameAerial(camera,controls,state.clouds.get(aerial).group);
    }
  }

  async function streetCloud(b,group,signal) {
    if (!manifest) {
      const res=await fetch('/scan-tiles/index.json?v=32',{signal});
      if (!res.ok) throw Error('Unavailable scan index');
      const index=await res.json();
      signal.throwIfAborted();
      if (!Array.isArray(index.tiles) || !(index.tileSize>0)) throw Error('Invalid scan index');
      manifest=index;
    }
    const plans=[b,...(b.scanParts || [])].map(part=>footprint(part));
    const clip=plans.length===1 ? plans[0] : {
      perimeter:plans.reduce((sum,p)=>sum+p.perimeter,0),
      overlaps:(tile,half)=>plans.some(p=>p.overlaps(tile,half)),
      accepts:(x,y,z)=>plans.some(p=>p.accepts(x,y,z))
    };
    const tiles=manifest.tiles.filter(t=>clip.overlaps(t,manifest.tileSize/2));
    let count=0;
    for (const [i,tile] of tiles.entries()) {
      note.textContent='Načítavam sken · '+(i+1)+' / '+tiles.length;
      const data=await readTile(tile,clip,signal);
      signal.throwIfAborted();
      count+=data.positions.length/3;
      addPoints(group,data);
    }
    if (!count) return;
    const sparse=count<Math.max(100,clip.perimeter*8);
    return number.format(count)+' bodov pri pôdoryse. '+
      (sparse?'Riedky sken. ':'')+'Miesta bez merania zostávajú prázdne.';
  }
  async function aerialCloud(b,group,signal) {
    if (!survey) {
      const data=await fetchAerialScan(index,signal);
      signal.throwIfAborted();
      survey=data;
    }
    const points=aerialPoints(b,survey,state.root);
    if (!points.positions.length) return;
    addPoints(group,points);
    return number.format(points.positions.length/3)+' bodov pri pôdoryse. '+
      'Farby označujú výšku bodov. Skener farbu nemeral.';
  }

  function cancel() {
    if (!pending) return;
    pending.job.abort();
    pending.button.disabled=false;
    pending=null;
  }
  async function select(button) {
    if (!state || button.hidden || button.disabled) return;
    cancel();
    if (button===model || state.clouds.has(button)) {
      show(button);
      draw();
      return;
    }
    const job=new AbortController(), {signal}=job;
    pending={job,button};
    const group=new THREE.Group(), {b}=state;
    group.name=(button===aerial?'Airborne RS_':'LiDAR RS_')+b.i;
    button.disabled=true;
    note.textContent=button===aerial?'Načítavam letecký sken…':'Hľadám sken tejto budovy…';
    const timeout=setTimeout(()=>job.abort(),45000);
    try {
      const info=await (button===aerial?aerialCloud:streetCloud)(b,group,signal);
      signal.throwIfAborted();
      if (!info) {
        note.textContent=button===aerial?'Pri tomto pôdoryse chýbajú body z lietadla.' :
          'Pri tomto pôdoryse nie sú dostupné body nad terénom.';
        return;
      }
      state.clouds.set(button,{group,info});
      scene.add(group);
      show(button);
      draw();
    } catch {
      if (pending?.job===job) {
        if (button===scan) manifest=null;
        note.textContent='Sken sa nepodarilo načítať. Skús znova.';
      }
    } finally {
      clearTimeout(timeout);
      if (!group.parent) dispose(group);
      if (pending?.job===job) {
        pending=null;
        button.disabled=false;
      }
    }
  }

  return (b,root)=>{
    cancel();
    if (state) {
      state.root.visible=true;
      restoreView();
      for (const {group} of state.clouds.values()) dispose(group);
    }
    state={b,root,clouds:new Map()};
    aerial.hidden=true;
    show(model);
    checkCoverage();
  };
}
