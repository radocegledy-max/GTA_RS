import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {panels3131} from '../src/engine/panels3131.js';
const get=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const b=get('rs-buildings-3d').find(q=>q.i===3131);
const atlas=get('rs-scan-facades'),args=[get('rs-bu'),atlas.facades,get('rs-height-estimates')];
const original=structuredClone(b.p);
for(let load=0;load<3;load++){
  useMeasuredHeights([b],...args);
  assert.deepEqual(original,b.p);
  assert.equal(b.estimate.source,'scan');
  assert.equal(b.h,6.72);
  assert.equal(b.surveyRidge,6.95);
}
const dem=new DemField(get('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
const grid=new SpatialCollisionGrid(),bucket=new BucketBuilder(),tris=[];
const base=b.yg+.14,V=THREE.Vector3;
const group=buildLoD3Buildings([b],dem,mats,bucket,grid,atlas);
group.traverse(q=>assert.notEqual(q.material?.name,'garageWall'));
for(const [key,q] of bucket.buckets){
  assert.ok(q.pos.every(Number.isFinite));
  assert.ok(!key.toLowerCase().includes('garage'));
  for(let k=0;k<q.idx.length;k+=3)tris.push({key,t:[0,1,2].map(j=>new V().fromArray(q.pos,3*q.idx[k+j]))});
}
const hit=(i,u,y,d)=>{
  const [x,z]=b.p[i],[a,c]=b.p[(i+1)%6],tx=new V(a-x,0,c-z).normalize();
  const n=new V(-tx.z,0,tx.x);
  const ray=new THREE.Ray(new V(x,base+y,z).addScaledVector(tx,u).add(n),n.negate());
  let best=Infinity;
  for(const candidate of tris){
    const p=ray.intersectTriangle(...candidate.t,false,new V());
    if(p)best=Math.min(best,p.distanceTo(ray.origin));
  }
  assert.ok(Math.abs(best-1+d)<.003,[i,u,y,d,best]);
};
for(const x of [21.61,26.61,31.58])hit(1,x,5.39,-.128);
hit(2,4.14,1.22,-.148);
hit(3,1.63,2.92,-.148);
hit(3,11.12,1.17,-.518);
for(const [x,depth] of [[6.39,.16],[11.12,.16],[15.87,.16],[20.45,.16]]){
  hit(3,x,5.25,.012-depth);
  hit(3,x-.38,4.25,.012-depth);
  if(x!==11.12)hit(3,x-.38,.8,-.268);
}
for(const x of [1.53,4.52,7.44,10.36]){
  hit(4,x,3.63,-.328);
  hit(4,x+.73,3.72,0);
  hit(4,x,.98,x===7.44?-.538:-.328);
}
for(const x of [2.34,8.91]){
  hit(5,x,.39,-.158);
  hit(5,x,2.7,-.158);
}
assert.ok(!grid.contains(166,408));
assert.ok(grid.contains(179.4,411.7));
for(const [j,s] of panels3131.entries()){
  const y=j?4.19:5.43,x=[4.39,1.53,4.52,7.44,10.36][j],wall=j?4:2;
  const [a,c]=b.p[wall],[d,e]=b.p[wall+1];
  const L=Math.hypot(d-a,e-c),u=(d-a)/L,v=(e-c)/L;
  assert.ok(Math.abs((s.x-a)*u+(s.z-c)*v-x)<.001);
  assert.ok(Math.abs((s.z-c)*u-(s.x-a)*v-(j?.085:.197))<.001);
  assert.ok(Math.abs(dem.heightAt(s.x,s.z)+s.yOff-base-y)<.001);
  for(const du of [0,-.5,.5])for(const dy of [0,-.5,.5])
    hit(wall,x+du*s.w,y+dy*s.h,j?.073:.185);
}
const roof=tris.filter(t=>t.key==='rs_roofFlatWhite');
assert.equal(roof.length,8);
const levels=new Set(roof.flatMap(t=>t.t.map(p=>Math.round((p.y-base)*100))));
assert.deepEqual(levels,new Set([482,539,672,695]));
assert.ok(Math.abs(Math.max(...tris.flatMap(t=>t.t.map(p=>p.y)))-base-8.94)<1e-5);
console.log('3131: dual gables, three thresholds, arches, opposite tall glazing and five board mounts.');
