import {readFileSync as file} from 'node:fs';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
const get=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const b=get('rs-buildings-3d').find(q=>q.i===2775);
const atlas=get('rs-scan-facades'),args=[get('rs-bu'),atlas.facades,get('rs-height-estimates')];
const original=structuredClone(b.p);
for(let load=0;load<3;load++){
  useMeasuredHeights([b],...args);
  assert.deepEqual(original,b.p);
  assert.equal(b.estimate.source,'scan');
  assert.equal(b.h,2.81);
  assert.equal(b.surveyRidge,4.57);
}
const dem=new DemField(get('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
const grid=new SpatialCollisionGrid(),bucket=new BucketBuilder();
buildLoD3Buildings([b],dem,mats,bucket,grid,atlas);
const roof=bucket.buckets.get('rs_roofFlatWhite');
assert.equal(roof.idx.length,6);
const base=b.yg+.14,x=217.9,z=447.4,L=Math.hypot(5.9,3.2),a=-5.9/L,c=-3.2/L;
const pt=(u,d)=>[x+a*u-c*d,z+c*u+a*d];
for(let i=0;i<roof.pos.length;i+=3){
  const d=(roof.pos[i+2]-z)*a-(roof.pos[i]-x)*c;
  assert.ok(Math.abs(roof.pos[i+1]-base-4.57-.271*d)<1e-4);
}
for(const [key,q] of bucket.buckets){
  assert.ok(q.pos.every(Number.isFinite));
  assert.ok(!/sash|winGlass/i.test(key));
}
for(const u of [-6.6,-5.64,-2,3,6.84]){
  assert.ok(grid.contains(...pt(u,-19.92)));
  for(const d of [-20.25,-20.7,-19.54])assert.ok(!grid.contains(...pt(u,d)));
}
assert.ok(grid.contains(...pt(3,-2)));
assert.ok(!grid.contains(...pt(3,-9)));
console.log('2775: measured red lean-to, fence and wicket. Sidewalk stays clear.');
