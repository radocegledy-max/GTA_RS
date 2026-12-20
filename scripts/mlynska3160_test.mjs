import {readFileSync as file} from 'node:fs';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
const get=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const b=get('rs-buildings-3d').find(q=>q.i===3160);
const atlas=get('rs-scan-facades'),args=[get('rs-bu'),atlas.facades,get('rs-height-estimates')];
const original=structuredClone(b.p);
for(let load=0;load<3;load++){
  useMeasuredHeights([b],...args);
  assert.deepEqual(original,b.p);
  assert.equal(b.estimate.source,'scan');
  assert.equal(b.h,9.74);
  assert.equal(b.surveyRidge,12.88);
}
const dem=new DemField(get('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
const grid=new SpatialCollisionGrid(),bucket=new BucketBuilder();
buildLoD3Buildings([b],dem,mats,bucket,grid,atlas);
const roof=bucket.buckets.get('rs_roofTerra');
assert.equal(b.c,'house');
const base=b.yg+.14,x=200.024015,z=350.206934,a=-.84811228,c=-.52981654;
const pt=(u,d)=>[x+a*u-c*d,z+c*u+a*d];
assert.equal(Math.max(...roof.pos.filter((_,k)=>k%3===1)).toFixed(2),(base+12.88).toFixed(2));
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
for(const h of [1.71,4.45,7.53]){
  assert.ok(Math.abs(depth(2.35,h)+.25)<.005);
  assert.ok(Math.abs(depth(14.25,h)+.27)<.005);
  assert.ok(Math.abs(depth(11.5,h))<.005);
}
assert.ok(Math.abs(depth(7.78,1.56)+.48)<.005);
assert.ok(!grid.contains(...pt(7.78,-.31)));
assert.ok(grid.contains(...pt(7.78,-.58)));
for(const x of [1.08,4.43,6.83,10.36,12.16,15.78]){
  assert.ok(grid.contains(...pt(x,-.11)));
  assert.ok(!grid.contains(...pt(x,.11)));
  assert.ok(grid.contains(...pt(x,-6.98)));
  assert.ok(!grid.contains(...pt(x,-7.21)));
}
function west(d,h){
  const [x,z]=pt(22,-d);
  const ray=new THREE.Ray(new THREE.Vector3(x,base+h,z),new THREE.Vector3(-a,0,-c));
  let dist=99;
  for(const tri of tris){
    const p=ray.intersectTriangle(...tri,false,new THREE.Vector3());
    if(p)dist=Math.min(dist,p.distanceTo(ray.origin));
  }
  return 22-dist;
}
assert.ok(Math.abs(west(3.55,10.56)-14.75)<.005);
assert.ok(Math.abs(west(4.72,7.14)-16.67)<.005);
assert.ok(Math.abs(west(4.72,4.25)-16.68)<.005);
assert.ok(Math.abs(west(2.54,4.25)-16.96)<.005);
for(const x of [1.99,5.53,8.29,11.15,13.15])for(const d of [-.96,-6.16]){
  assert.ok(Math.abs(above(x,d)-12.943+2.60*3.14/4.08)<.005,'skylight '+x);
}
for(let u=-.36;u<17.5;u+=.34)for(let v=-7.55;v<.5;v+=.21)
  assert.ok(above(u,v)>9.7,u+' '+v+' roof');
console.log('3160: open gable, window pair, rooflights, recessed entrance, registered collision');
