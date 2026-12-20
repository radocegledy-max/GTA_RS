import {readFileSync as file} from 'node:fs';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
const get=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const b=get('rs-buildings-3d').find(q=>q.i===2781);
const atlas=get('rs-scan-facades'),args=[get('rs-bu'),atlas.facades,get('rs-height-estimates')];
const original=structuredClone(b.p);
for(let load=0;load<3;load++){
  useMeasuredHeights([b],...args);
  assert.deepEqual(original,b.p);
  assert.equal(b.estimate.source,'scan');
  assert.equal(b.h,8.27);
  assert.equal(b.surveyRidge,11.50);
}
const dem=new DemField(get('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
const grid=new SpatialCollisionGrid(),bucket=new BucketBuilder();
buildLoD3Buildings([b],dem,mats,bucket,grid,atlas);
const roof=bucket.buckets.get('rs_roofTerra');
assert.equal(b.c,'retail');
const base=b.yg+.14,x=228.7,z=349.3,L=Math.hypot(12.5,9.1),a=-12.5/L,c=-9.1/L;
const pt=(u,d)=>[x+a*u-c*d,z+c*u+a*d];
assert.equal(Math.max(...roof.pos.filter((_,k)=>k%3===1)).toFixed(2),(base+11.50).toFixed(2));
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
function above(u,v){
  const [x,z]=pt(u,v),ray=new THREE.Ray(new THREE.Vector3(x,base+16,z),new THREE.Vector3(0,-1,0));
  let value=-Infinity;
  for(const tri of tris){
    const p=ray.intersectTriangle(...tri,false,new THREE.Vector3());
    if(p)value=Math.max(value,p.y-base);
  }
  return value;
}
for(const [u,h,d] of [[1.55,6.6,.23],[3.91,6.6,.22],[5.98,6.6,.23],[9.55,6.6,.21],[13.74,6.6,.21],
    [1.32,1.53,.16],[4.92,1.55,.19],[8.49,1.66,.23],[13.96,2.38,.17]])
  assert.ok(Math.abs(depth(u,h)+d)<.005,u+' recessed glass');
for(const u of [.55,2.8,4.7,7.77,11.38,15.10])assert.ok(Math.abs(depth(u,6.54))<.005);
for(const u of [.55,2.8,3.8,7.52,11.18,15.10])assert.ok(Math.abs(depth(u,1.75))<.005);
for(let u=4.8;u<15.2;u+=.22){
  assert.ok(Math.abs(above(u,-2.16)-9.94)<.073);
  assert.ok(grid.contains(...pt(u,-.19)));
  assert.ok(!grid.contains(...pt(u,.19)));
}
for(let u=.27;u<15.2;u+=.24)for(let v=-7.02;v<-.03;v+=.23)
  assert.ok(above(u,v)>8.2,'continuous roof '+u+' '+v);
assert.ok(Math.abs(above(3.38,-3.15)-12.25)<.004);
assert.ok(Math.abs(above(1.84,-4.75)-9.66)<.025);
assert.ok(Math.abs(above(12.39,-9.6)-4.32)<.005);
assert.ok(grid.contains(...pt(12.39,-9.6)));
console.log('2781: two entrances, shop glazing, five upper windows, hipped end, stepped yard');
