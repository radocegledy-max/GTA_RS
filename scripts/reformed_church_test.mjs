// node scripts/reformed_church_test.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {churchTips,createReformedChurch} from '../src/engine/landmarks.js';
import {reformedPlan,reformedColliders} from '../src/engine/reformedChurch.js';

const read=file=>readFileSync(new URL('../public/'+file,import.meta.url));
const dem=new DemField(JSON.parse(read('data/rimavska-sobota-dem.json')));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
const church=createReformedChurch(dem,mats);
const roof=church.getObjectByName('ReformedRoof');
assert(roof && roof.material===mats.roofChurchTerra);
assert(church.children.length<=13);
for(const mesh of church.children) {
  for(const a of Object.values(mesh.geometry.attributes)) assert(a.array.every(Number.isFinite));
}
const base=church.position.y;
const top=g=>new THREE.Box3().setFromObject(g,true).max.y-base;
assert(Math.abs(top(church)-churchTips[2099])<.001);
assert(Math.abs(top(createReformedChurch(dem,{},54))-54)<.001);
const area=THREE.ShapeUtils.area(reformedPlan.map(q=>new THREE.Vector2(...q)));
assert(area < -765 && area > -775);
const contact=(u,v)=>reformedColliders.some(([x,z,w,d])=>Math.abs(u-x)<=w && Math.abs(v-18-z)<=d);
for(const pos of [[0,-4],[0,20],[8,40],[6,1],[9,3]]) assert(contact(...pos));
for(const pos of [[5,-3],[10,17],[-8,2],[-4,-3],[0,-4.5]]) assert(!contact(...pos));

// Compare actual rendered roof triangles to the registered centimetre cloud.
// Sample both pitches, flared eaves and hip. Exclude the vertical walls
// and returns from tower and gutters rather than filtering on model residual.
const {origin,step,stride,file}=JSON.parse(read('airborne/index.json'));
const buf=gunzipSync(read('airborne/'+file));
const ray=new THREE.Raycaster(),p=new THREE.Vector3(),down=new THREE.Vector3(0,-1,0);
const inverse=church.matrixWorld.clone().invert();
const diff=[],hip=[];
let peak=-Infinity;
for(let i=0;i<buf.length;i+=stride) {
  const x=origin[0]+step*buf.readUInt16LE(i), z=origin[2]+step*buf.readUInt16LE(i+4);
  if(x < -392 || x > -340 || z < -34 || z > 10) continue;
  const y=origin[1]+step*buf.readUInt16LE(i+2);
  p.set(x,y,z).applyMatrix4(inverse);
  const u=Math.abs(p.x),v=p.z+18;
  if(u<1 && Math.abs(v)<1) peak=Math.max(peak,y-base);
  if(u>9.14 || v<5 || v>40.25 || y-base<13 || y-base>26) continue;
  ray.set(p.set(x,base+32,z),down);
  const hit=ray.intersectObject(roof,false)[0];
  assert(hit,'Hole in the roof');
  const error=Math.abs(hit.point.y-y);
  diff.push(error);
  if(v>34) hip.push(error);
}
function report(a) {
  a.sort((a,b)=>a-b);
  return {n:a.length,median:a[a.length>>1],p95:a[Math.floor(.95*a.length)]};
}
const nave=report(diff),back=report(hip);
console.log({base,peak,nave,back});
assert(nave.n>12000 && nave.median<.13 && nave.p95<.32);
assert(back.n>1700 && back.median<.17 && back.p95<.42);
assert(Math.abs(peak-top(church))<.01);
