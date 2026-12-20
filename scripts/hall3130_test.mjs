import {readFileSync as file} from 'node:fs';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
const get=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const b=get('rs-buildings-3d').find(q=>q.i===3130);
const atlas=get('rs-scan-facades'),args=[get('rs-bu'),atlas.facades,get('rs-height-estimates')];
const original=structuredClone(b.p);
for(let load=0;load<3;load++){
  useMeasuredHeights([b],...args);
  assert.deepEqual(original,b.p);
  assert.equal(b.estimate.source,'scan');
  assert.equal(b.h,4.16);
  assert.equal(b.surveyRidge,5.18);
}
const dem=new DemField(get('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
const grid=new SpatialCollisionGrid(),bucket=new BucketBuilder();
buildLoD3Buildings([b],dem,mats,bucket,grid,atlas);
const roof=bucket.buckets.get('rs_roofFlatWhite');
assert.equal(roof.idx.length,6);
const base=b.yg+.14,x=181.4,z=421.2,L=Math.hypot(8.6,4.9),a=8.6/L,c=4.9/L;
const pt=(u,d)=>[x+a*u-c*d,z+c*u+a*d];
for(let i=0;i<roof.pos.length;i+=3){
  const u=(roof.pos[i]-x)*a+(roof.pos[i+2]-z)*c;
  assert.ok(Math.abs(roof.pos[i+1]-base-5.18+.102*u)<1e-4);
}
for(const [key,q] of bucket.buckets){
  assert.ok(q.pos.every(Number.isFinite));
  assert.ok(!/sash|winGlass|roofSlate|door/i.test(key));
}
for(const u of [.22,3,5,8,9.7]){
  assert.ok(grid.contains(...pt(u,-.2)));
  assert.ok(!grid.contains(...pt(u,.2)));
}
assert.ok(!grid.contains(...pt(10.3,-1)));
console.log('3130: solid grey parking front, downhill metal edge, unchanged alley collider');
