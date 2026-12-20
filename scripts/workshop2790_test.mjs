import {readFileSync as file} from 'node:fs';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
const get=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const b=get('rs-buildings-3d').find(q=>q.i===2790);
const atlas=get('rs-scan-facades'),args=[get('rs-bu'),atlas.facades,get('rs-height-estimates')];
const original=structuredClone(b.p);
for(let load=0;load<3;load++){
  useMeasuredHeights([b],...args);
  assert.deepEqual(original,b.p);
  assert.equal(b.estimate.source,'scan');
  assert.equal(b.h,3.54);
  assert.equal(b.surveyRidge,4.52);
}
const dem=new DemField(get('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
const grid=new SpatialCollisionGrid(),bucket=new BucketBuilder();
buildLoD3Buildings([b],dem,mats,bucket,grid,atlas);
const roof=bucket.buckets.get('rs_roofFlatWhite');
assert.equal(b.c,'garage');
assert.equal(roof.idx.length,9);
const base=b.yg+.14,x=221.2,z=377.9,L=Math.hypot(9.3,16.5),a=9.3/L,c=-16.5/L;
const pt=(u,d)=>[x+a*u-c*d,z+c*u+a*d];
for(let i=0;i<roof.pos.length;i+=3){
  const v=(roof.pos[i+2]-z)*a-(roof.pos[i]-x)*c;
  assert.ok(Math.abs(roof.pos[i+1]-base-3.54-(1.46-v)*.98/7.18)<1e-4);
}
const tris=[];
for(const [key,q] of bucket.buckets){
  assert.ok(q.pos.every(Number.isFinite));
  assert.ok(!/sash|balcony|roofSlate|door/i.test(key));
  const point=i=>new THREE.Vector3().fromArray(q.pos,q.idx[i]*3);
  for(let i=0;i<q.idx.length;i+=3)tris.push([point(i),point(i+1),point(i+2)]);
}
function depth(u,h){
  const [x,z]=pt(u,4);
  const ray=new THREE.Ray(new THREE.Vector3(x,base+h,z),new THREE.Vector3(c,0,-a));
  let d=99;
  for(const tri of tris){
    const p=ray.intersectTriangle(...tri,false,new THREE.Vector3());
    if(p)d=Math.min(d,p.distanceTo(ray.origin));
  }
  return 4-d;
}
for(const u of [2.77,6.70,10.64,14.57])assert.ok(Math.abs(depth(u,1.44)-.58)<.001);
for(const u of [.52,4.75,8.48,12.58,16.20])assert.ok(Math.abs(depth(u,1.44)-1.04)<.001);
for(const u of [16.87,18.05])assert.ok(Math.abs(depth(u,1.88)-.84)<.001);
for(let u=.18;u<18.7;u+=.12){
  assert.ok(grid.contains(...pt(u,.95)));
  assert.ok(!grid.contains(...pt(u,1.12)));
  assert.ok(grid.contains(...pt(u,-4.95)));
}
console.log('2790: four recesses, two side openings, measured piers, aligned collision and monopitch');
