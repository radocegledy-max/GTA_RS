import {readFileSync as file} from 'node:fs';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';

const get=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const dem=new DemField(get('rimavska-sobota-dem'));
const pair=get('rs-buildings-3d').filter(b=>[2847,3123].includes(b.i));
const atlas=get('rs-scan-facades'),plans=pair.map(b=>structuredClone(b.p));
assert.equal(pair.length,2);
for(let n=0;n<2;n++){
  useMeasuredHeights(pair,get('rs-bu'),atlas.facades,get('rs-height-estimates'));
  assert.deepEqual(pair.map(b=>b.p),plans);
  assert.ok(pair.every(b=>b.rimavaWorks116&&b.c==='industrial'&&b.h>9));
}
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
const grid=new SpatialCollisionGrid(),bucket=new BucketBuilder();
buildLoD3Buildings(pair,dem,mats,bucket,grid,atlas);
const triangles=[];
for(const [k,q] of bucket.buckets){
  assert.ok(q.pos.every(Number.isFinite));
  const point=i=>new THREE.Vector3().fromArray(q.pos,q.idx[i]*3);
  for(let i=0;i<q.idx.length;i+=3)triangles.push([point(i),point(i+1),point(i+2)]);
}
function highest(x,z){
  const origin=new THREE.Vector3(x,50,z),ray=new THREE.Ray(origin,new THREE.Vector3(0,-1,0));
  const hit=new THREE.Vector3();
  let h=-Infinity;
  for(const tri of triangles)if(ray.intersectTriangle(...tri,false,hit))h=Math.max(h,hit.y);
  return h;
}
for(const [x,z,height] of [[2.56,731.97,27.92],[10.78,747,8.11],[43.57,769.4,9.1],
    [36.9,745.3,4.8],[43.6,742,-2],[0,749,2.94]]){
  assert.ok(grid.contains(x,z),[x,z]);
  const top=highest(x,z);
  assert.ok(Math.abs(top-height)<.08,[x,z,height,top]);
}
assert.ok(grid.contains(1.17,731.97));
assert.ok(!grid.contains(1.17,728));
assert.ok(!grid.contains(23,748));
assert.ok(!grid.contains(26,753));
assert.ok(!grid.contains(29,755));
console.log('Rimava: two separate plants, roofs, tank, tapered chimney and clear yard',triangles.length);
