import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {yardRing2789} from '../src/engine/yard2789.js';
const get=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const models=get('rs-buildings-3d').filter(b=>[2789,3129,3130,3131].includes(b.i));
const b=models.find(q=>q.i===2789);
const atlas=get('rs-scan-facades'),args=[get('rs-bu'),atlas.facades,get('rs-height-estimates')];
const original=structuredClone(b.p);
for(let load=0;load<3;load++){
  useMeasuredHeights(models,...args);
  assert.deepEqual(original,b.p);
  assert.equal(b.estimate.source,'scan');
  assert.equal(b.h,3.4);
  assert.equal(b.surveyRidge,5.62);
}
const dem=new DemField(get('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
const grid=new SpatialCollisionGrid(),bucket=new BucketBuilder();
buildLoD3Buildings([b],dem,mats,bucket,grid,atlas);
const ring=yardRing2789(b),area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
const report=bucket.buckets.get('rs_roofFlatWhite');
assert.equal(report.idx.length,27);
let areaRoof=0,peak=-Infinity;
for(let i=0;i<report.idx.length;i+=3){
  const tri=[];
  for(let j=0;j<3;j++){
    const offset=report.idx[i+j]*3;
    tri.push([report.pos[offset],report.pos[offset+2]]);
    peak=Math.max(peak,report.pos[offset+1]);
  }
  assert.ok(area(tri)>.02);
  areaRoof+=area(tri);
}
assert.ok(Math.abs(areaRoof-area(ring))<.003);
assert.ok(Math.abs(peak-b.yg-.14-b.surveyRidge)<1e-4);
assert.ok(area(b.p)-area(ring)>187.8&&area(b.p)-area(ring)<188.3);
let top=-Infinity;
for(const [key,q] of bucket.buckets){
  assert.ok(q.pos.every(Number.isFinite));
  assert.ok(!/sash|winGlass|balcony|door/i.test(key));
  for(let k=1;k<q.pos.length;k+=3)top=Math.max(top,q.pos[k]);
}
assert.ok(Math.abs(top-b.yg-.14-7.37)<1e-4);
const [x,z]=b.p[1],[a,c]=b.p[2],L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L;
const pt=(u,v)=>[x+dx*u-dz*v,z+dz*u+dx*v];
buildLoD3Buildings(models.filter(q=>q!==b),dem,mats,new BucketBuilder(),grid,atlas);
for(let u=-9.5;u<33.2;u+=.25)assert.ok(!grid.contains(...pt(u,-.87)),'access at '+u);
for(let u=.25;u<33.4;u+=.25){
  assert.ok(!grid.contains(...pt(u,-5.43)));
  assert.ok(grid.contains(...pt(u,-5.82)));
  assert.ok(grid.contains(...pt(u,.27)));
}
assert.ok(grid.contains(...pt(33.81,-2.62)));
console.log('2789 courtyard: original, sleeve and open m²',area(b.p),area(ring),area(b.p)-area(ring));
