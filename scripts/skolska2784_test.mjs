import {readFileSync as file} from 'node:fs';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
const get=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const b=get('rs-buildings-3d').find(q=>q.i===2784);
const atlas=get('rs-scan-facades'),args=[get('rs-bu'),atlas.facades,get('rs-height-estimates')];
const original=structuredClone(b.p);
for(let load=0;load<3;load++){
  useMeasuredHeights([b],...args);
  assert.deepEqual(original,b.p);
  assert.equal(b.estimate.source,'scan');
  assert.equal(b.h,7.95);
  assert.equal(b.surveyRidge,11.56);
}
const dem=new DemField(get('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
const grid=new SpatialCollisionGrid(),bucket=new BucketBuilder();
buildLoD3Buildings([b],dem,mats,bucket,grid,atlas);
const roof=bucket.buckets.get('rs_roofFlatWhite');
assert.equal(b.c,'cinziak');
const base=b.yg+.14,x=217.1,z=373.9,L=Math.hypot(9.8,17.7),a=9.8/L,c=-17.7/L;
const pt=(u,d)=>[x+a*u-c*d,z+c*u+a*d];
assert.equal(Math.max(...roof.pos.filter((_,k)=>k%3===1)).toFixed(2),(base+11.56).toFixed(2));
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
for(const [u,h] of [[7.57,6.5],[9.63,6.66],[11.27,6.89],[12.45,6.89],[13.50,6.89]])
  assert.ok(Math.abs(depth(u,h)+1.27)<.005,u+' recessed glass');
for(const u of [2.77,6.70,14.57,16.8])assert.ok(Math.abs(depth(u,6.68)+.46)<.005);
for(const u of [8.44,10.60,11.88])assert.ok(Math.abs(depth(u,6.68)+1.08)<.005);
function above(u,v){
  const [x,z]=pt(u,v),ray=new THREE.Ray(new THREE.Vector3(x,base+16,z),new THREE.Vector3(0,-1,0));
  let value=-Infinity;
  for(const tri of tris){
    const p=ray.intersectTriangle(...tri,false,new THREE.Vector3());
    if(p)value=Math.max(value,p.y-base);
  }
  return value;
}
for(const [u,v,h] of [[5.59,-4.12,12.40],[10.53,-4.03,12.12],[15.24,-3.93,12.12],
  [9.05,-6.11,11.88],[11.86,-6.13,11.88]])assert.ok(Math.abs(above(u,v)-h)<.005);
for(let u=2.2;u<15.9;u+=.33){
  assert.ok(Math.abs(above(u,-8.6)-8.98)<.045);
  assert.ok(Math.abs(above(u,-2.05)-9.48)<.045);
  assert.ok(grid.contains(...pt(u,-.27)));
}
for(let u=2;u<18.6;u+=.38)for(let v=-9.56;v<-.03;v+=.38)
  assert.ok(above(u,v)>7.63,'continuous roof '+u+' '+v);
console.log('2784: two roof slopes, five stacks, setback with five measured openings');
