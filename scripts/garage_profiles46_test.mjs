import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareGarageProfiles46} from '../src/engine/garageProfiles46.js';

import {addOutbuildings} from '../src/engine/outbuildings.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import * as THREE from 'three';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const dem=new DemField(read('rimavska-sobota-dem'));
const models=read('rs-buildings-3d'),raw=read('rimavska-sobota-osm').buildings;
addOutbuildings(models,raw,dem);

const before=new Map(models.map(b=>[b.i,structuredClone(b)]));
prepareGarageProfiles46(models);
const revised=models.filter(b=>JSON.stringify(before.get(b.i))!==JSON.stringify(b));
const generated=JSON.stringify(revised);
prepareGarageProfiles46(models);
assert.equal(JSON.stringify(revised),generated);
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k,map:new THREE.Texture()})});
const grid={addPolygon(){},addOrientedBox(){}};
const changed=[];
const area=(a,b,c)=>Math.abs((b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]))*.5;
function render(b){
 let high=-Infinity,total=0;
 const collect=(...vertices)=>{assert(vertices.flat().every(Number.isFinite)); high=Math.max(high,...vertices.map(p=>p[1]));};
 const builder={antennaPass(){},addTri(k,a,c,d){collect(a,c,d);if(k.startsWith('roof')||k.startsWith('rs_roof')){total+=area(a,c,d)}},addQuad(k,a,c,d,e){collect(a,c,d,e)},addPanel(k,vs){collect(...vs)}};
 const root=buildLoD3Buildings([{...b,s:null}],dem,mats,builder,grid,null);
 let gates=0;
 for(const mesh of root.children) if(mesh.isInstancedMesh) {
   mesh.computeBoundingBox();high=Math.max(high,mesh.boundingBox.max.y);
   if(/gate|garage/i.test(mesh.material.name))gates+=mesh.count;
 }
 return {high,total,gates};
}
for(const b of revised){
 const o=before.get(b.i);assert.equal(b.c,'garage');assert.equal(b.estimate.h,b.h);
 for(const key of ['p','f','zbgis','photoGates','photoGateSpans','garageEntry','y0','yg'])assert.deepEqual(o[key],b[key]);
 const base=b.yg+.14;
 const {high,total,gates}=render(b),prev=render(o);
 const polygon=Math.abs(b.p.reduce((s,[x,z],i)=>{const [u,v]=b.p[(i+1)%b.p.length];return s+(x*v-u*z)*.5},0));
 assert.ok(Math.abs(high-base-b.surveyRidge)<1e-5,'crest '+b.i);
 assert.ok(Math.abs(polygon-total)<1e-5,'projected roof area '+b.i);
 assert.ok(b.h>=1.8,'wall clearance '+b.i);
 if(o.h>=1.8)assert.equal(gates,prev.gates,'gate count '+b.i);
 changed.push({i:b.i,top:high-base,h:b.h,gates});
}
assert.equal(changed.length,110);
assert.equal(revised.filter(b=>b.garageSlope).length,103);
const byId=i=>models.find(b=>b.i===i);
for(const i of [5713,1914,1924,1932,5057,1653,2649,5977]) assert.deepEqual(byId(i),before.get(i));
for(const i of [1742,1865]) {
 const b=byId(i), [x,z]=b.p[b.garageGable.edge];
 const [a,c]=b.p[(b.garageGable.edge+1)%b.p.length];
 assert.ok(Math.hypot(x-a,z-c)<4.6,'eave along short face '+i);
}
const shared=new Map();
for(const i of [2012,2102,2110,2123]) {
 const b=byId(i);
 b.p.forEach(([x,z],k)=>{
  const y=b.yg+.14+b.h+b.garageSlope[k];
  const key=x+','+z;
  if(shared.has(key))assert.ok(Math.abs(y-shared.get(key))<1e-6);
  shared.set(key,y);
 });
}
assert.ok(shared.size<16);
console.log({garages:changed.length,minimumWall:Math.min(...changed.map(b=>b.h)),gates:changed.reduce((a,b)=>a+b.gates,0)});
