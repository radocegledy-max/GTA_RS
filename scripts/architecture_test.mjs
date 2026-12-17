// Run with node scripts/architecture_test.mjs. No GPU or generated files required.
// Compare raw and adjusted heights using the same current geometry compiler.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { buildLoD3Buildings } from '../src/engine/buildings3d.js';
import { DemField } from '../src/engine/dem.js';
import { fitFronts } from '../src/engine/photoGeometry.js';
import { useMeasuredHeights } from '../src/engine/surveyHeights.js';

const read = name => JSON.parse(fs.readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const dem = new DemField(read('rimavska-sobota-dem'));
const survey = read('rs-bu');
const models = read('rs-buildings-3d');
const source = read('rs-scan-facades');
const estimates = read('rs-height-estimates');
assert.equal(models.length,5921);
assert.equal(new Set(models.map(b=>b.i)).size,models.length,'duplicate building ID');
const before = structuredClone(models);
useMeasuredHeights(models,survey,source.facades,estimates);
const scans = fitFronts(models,source,()=>{});
fitFronts(before,source,()=>{});

// Use real material objects for clones and vertex colours, avoiding canvas/texture I/O.
const library = Object.create(null);
for (const b of models) if (b.r) library[b.r] ??= new THREE.MeshStandardMaterial({name:b.r});
const mats = new Proxy(library,{
  get(t,key) {
    if (typeof key!=='string' || key.startsWith('rs_')) return t[key];
    return t[key] ??= new THREE.MeshStandardMaterial({name:key});
  }
});
const grid = {addPolygon(){},addOrientedBox(){}};
const round = value=>Math.round(value*1000)/1000;
const bySource = {};
const totals = {triangles:0, instanceTriangles:0, instances:0, windowInstances:0, windowPaneQuads:0,
  shopWindowInstances:0, garageGates:0, apertures:0, lights:0, texturedPanels:0, uvPairs:0};
const deltaEaves=[], deltaTops=[], referenceBefore=[], referenceAfter=[];
const existingBefore=[], existingAfter=[], residuals=[];
let calibrated=0, measuredAdditions=0, riseAdjusted=0, house;
const local = new THREE.Box3();
const mat4 = new THREE.Matrix4();

function compile(b, count) {
  const box = new THREE.Box3();
  const stats = Object.fromEntries(Object.keys(totals).map(k=>[k,0]));
  const fail = field=>{ throw Error('Building '+b.i+' has invalid '+field); };
  if (!Number.isFinite(b.h) || b.h<=0) fail('height');
  function vector(v) {
    if (!v || !Number.isFinite(v[0]) || !Number.isFinite(v[1]) || !Number.isFinite(v[2])) fail('position / normal / colour');
  }
  function face(key,vertices,uv,n,tint,triangles) {
    if (n!=null) vector(n);
    if (tint!=null) vector(tint);
    if (uv.length!==vertices.length) fail('UV count');
    for (let i=0;i<vertices.length;i++) {
      const p=vertices[i], t=uv[i];
      vector(p);
      if (!t || !Number.isFinite(t[0]) || !Number.isFinite(t[1])) fail('UV');
      box.min.x=Math.min(box.min.x,p[0]); box.max.x=Math.max(box.max.x,p[0]);
      box.min.y=Math.min(box.min.y,p[1]); box.max.y=Math.max(box.max.y,p[1]);
      box.min.z=Math.min(box.min.z,p[2]); box.max.z=Math.max(box.max.z,p[2]);
    }
    stats.triangles+=triangles;
    stats.uvPairs+=uv.length;
    if (key.startsWith('scanAtlas_')) stats.texturedPanels++;
    if (key.startsWith('winGlass') && vertices.length===4) stats.windowPaneQuads++;
  }
  const builder = {
    addTri(k,a,b,c,u,v,w,n,t) {face(k,[a,b,c],[u,v,w],n,t,1);},
    addQuad(k,a,b,c,d,u,v,w,q,n,t) {face(k,[a,b,c,d],[u,v,w,q],n,t,2);},
    addPanel(k,p,uv,indices,n,t) {
      if (!indices.length || indices.length%3) fail('panel triangles');
      for (const j of indices) if (!Number.isInteger(j)||j<0||j>=p.length) fail('panel index');
      face(k,p,uv,n,t,indices.length/3);
      // The rectangular outer loop and each rectangular hole have four corners.
      if (p.length>=4 && p.length%4===0) stats.apertures+=p.length/4-1;
    }
  };
  const group = buildLoD3Buildings([{...b,s:null}],dem,mats,builder,grid,scans);
  group.updateMatrixWorld(true);
  group.traverse(mesh=>{
    if (mesh.isLight) {
      if (![mesh.intensity,...mesh.color.toArray(),...mesh.matrixWorld.elements].every(Number.isFinite)) fail('light');
      stats.lights++;
    }
    if (!mesh.isMesh) return;
    const g=mesh.geometry, pos=g.attributes.position, uv=g.attributes.uv;
    if (!pos.array.every(Number.isFinite) || !uv || !uv.array.every(Number.isFinite) || pos.count!==uv.count) fail('mesh geometry / UV');
    if (!mesh.matrixWorld.elements.every(Number.isFinite)) fail('matrix');
    const copies=mesh.isInstancedMesh ? mesh.count : 1;
    const tris=copies*(g.index?.count??pos.count)/3;
    if (!Number.isInteger(tris)) fail('mesh triangle count');
    stats.triangles+=tris;
    stats.uvPairs+=uv.count*copies;
    if (!g.boundingBox) g.computeBoundingBox();
    if (!mesh.isInstancedMesh) {
      box.union(local.copy(g.boundingBox).applyMatrix4(mesh.matrixWorld));
      return;
    }
    stats.instances+=copies;
    stats.instanceTriangles+=tris;
    const key=mesh.material.name;
    if (key.startsWith('winGlass')) stats.windowInstances+=copies;
    if (key.startsWith('shopGlass')) stats.shopWindowInstances+=copies;
    if (key==='garageWall'||key.startsWith('gateSteel')) stats.garageGates+=copies;
    if (!mesh.instanceMatrix.array.every(Number.isFinite)) fail('instance matrix');
    for (let j=0;j<copies;j++) {
      mesh.getMatrixAt(j,mat4);
      mat4.premultiply(mesh.matrixWorld);
      box.union(local.copy(g.boundingBox).applyMatrix4(mat4));
    }
  });
  const min=box.min.toArray(),max=box.max.toArray();
  vector(min); vector(max);
  if (!stats.triangles || box.isEmpty() || min.some((v,i)=>v>=max[i])) fail('empty geometry');
  if (count) for (const k in totals) totals[k]+=stats[k];
  // ZBGIS vertical reference is the lowest terrain point, excluding underground skirts.
  const height = box.max.y-(b.y0+.14);
  if (!(height>0 && Number.isFinite(height))) fail('top height');
  return {height,min:min.map(round),max:max.map(round),...stats};
}

for (const [j,b] of models.entries()) {
  const old=before[j], ref=survey[b.i];
  if (b.estimate) bySource[b.estimate.source]=(bySource[b.estimate.source]||0)+1;
  if (b.calibrated) calibrated++;
  if (b.zbgis) measuredAdditions++;
  if (Number.isFinite(b.rise)) riseAdjusted++;
  const current=compile(b,true);
  const original=old.h===b.h && old.rise===b.rise ? current : compile(old,false);
  const delta=b.h-old.h;
  deltaEaves.push(delta);
  deltaTops.push(current.height-original.height);
  if (ref?.iou>=.8 && Number.isFinite(ref.h) && b.c!=='canopy') {
    referenceBefore.push(original.height-ref.h);
    referenceAfter.push(current.height-ref.h);
    if (!b.zbgis) {
      existingBefore.push(original.height-ref.h);
      existingAfter.push(current.height-ref.h);
    }
    residuals.push({id:b.i,type:b.c,iou:ref.iou,zbgis:ref.h,original:round(original.height),
      adjusted:round(current.height),difference:round(current.height-ref.h),source:b.estimate?.source??
        (b.zbgis?'newBU':b.calibrated?'calibrated':'original')});
  }
  if (b.i===2972) house={...current,height:round(current.height),originalEave:old.h,eave:b.h,source:b.estimate?.source};
}
function summary(values) {
  if (!values.length) return {n:0};
  const sorted=values.map(Math.abs).sort((a,b)=>a-b);
  const mean=arr=>arr.reduce((a,b)=>a+b,0)/arr.length;
  const mid=Math.floor(values.length/2);
  return {n:values.length,nonZero:sorted.filter(v=>v>1e-5).length,meanSigned:round(mean(values)),
    meanAbs:round(mean(sorted)),medianAbs:round((sorted[mid]+sorted[values.length-1-mid])/2),
    p90Abs:round(sorted[Math.ceil(values.length*.9)-1]),maxAbs:round(sorted.at(-1))};
}
assert.ok(house && totals.triangles && totals.windowInstances);
console.log(JSON.stringify({models:models.length,surveyRidges:models.filter(b=>b.surveyRidge).length,calibrated,measuredAdditions,estimates:bySource,riseAdjusted,
  geometry:totals,house2972:house,metres:{eaveChange:summary(deltaEaves),topChange:summary(deltaTops),
    zbgisIoU80:{originalMinusMeasured:summary(referenceBefore),adjustedMinusMeasured:summary(referenceAfter),
      originalExcludingNewBU:summary(existingBefore),adjustedExcludingNewBU:summary(existingAfter),
      largestResiduals:residuals.sort((a,b)=>Math.abs(b.difference)-Math.abs(a.difference)).slice(0,10)}}},null,2));
