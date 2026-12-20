import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
const get=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const b=get('rs-buildings-3d').find(q=>q.i===3129);
const atlas=get('rs-scan-facades'),args=[get('rs-bu'),atlas.facades,get('rs-height-estimates')];
const original=structuredClone(b.p);
for(let load=0;load<3;load++){
  useMeasuredHeights([b],...args);
  assert.deepEqual(original,b.p);
  assert.equal(b.estimate.source,'scan');
  assert.equal(b.h,3.92);
  assert.equal(b.surveyRidge,4.24);
}
const dem=new DemField(get('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
const grid=new SpatialCollisionGrid(),bucket=new BucketBuilder();
buildLoD3Buildings([b],dem,mats,bucket,grid,atlas);
const [x,z]=b.p[3],[a,c]=b.p[0],L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L;
const pt=(u,v)=>[x+dx*u-dz*v,z+dz*u+dx*v];
for(const u of [.22,1,3.6,4.24,5.6,7.2,8.5,9.88]){
  assert.ok(!grid.contains(...pt(u,-.4))&&!grid.contains(...pt(u,-1.37)));
  assert.ok(grid.contains(...pt(u,-1.85)));
}
for(const q of bucket.buckets.values()){
  for(let i=0;i<q.pos.length;i+=3){
    const u=(q.pos[i]-x)*dx+(q.pos[i+2]-z)*dz;
    if(u<.25||u>L-.25||q.pos[i+1]-b.yg-.14>3.4)continue;
    const v=(q.pos[i+2]-z)*dx-(q.pos[i]-x)*dz;
    assert.ok(v< -1.35,'unexpected wall in the pedestrian entrance');
  }
}
console.log('3129: return and collider clear the entrance to the courtyard');

const [x0,z0]=b.p[1],[x1,z1]=b.p[2],len=Math.hypot(x1-x0,z1-z0);
const panes=bucket.buckets.get('winGlassModern'),glass=[];
for(let i=0;i<panes.pos.length;i+=3){
  const d=(-(panes.pos[i]-x0)*(z1-z0)+(panes.pos[i+2]-z0)*(x1-x0))/len;
  if(Math.abs(d+.31)<.003)glass.push(panes.pos[i+1]-b.yg-.14);
}
assert.equal(glass.length,8*6);
assert.ok(Math.abs(Math.max(...glass)-3.13)<.002);
