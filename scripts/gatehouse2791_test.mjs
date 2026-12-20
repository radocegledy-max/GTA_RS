import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {panels2791} from '../src/engine/panel2791.js';
const get=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const b=get('rs-buildings-3d').find(q=>q.i===2791);
const atlas=get('rs-scan-facades'),args=[get('rs-bu'),atlas.facades,get('rs-height-estimates')];
const original=structuredClone(b.p);
for(let load=0;load<3;load++){
  useMeasuredHeights([b],...args);
  assert.deepEqual(original,b.p);
  assert.equal(b.estimate.source,'scan');
  assert.equal(b.h,2.3);
  assert.equal(b.surveyRidge,3.10);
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
  const [x,z]=b.p[i],[a,c]=b.p[(i+1)%4],tx=new V(a-x,0,c-z).normalize();
  const n=new V(-tx.z,0,tx.x);
  const ray=new THREE.Ray(new V(x,base+y,z).addScaledVector(tx,u).add(n),n.negate());
  let best=Infinity;
  for(const candidate of tris){
    const p=ray.intersectTriangle(...candidate.t,false,new V());
    if(p)best=Math.min(best,p.distanceTo(ray.origin));
  }
  assert.ok(Math.abs(best-1+d)<.003,[i,u,y,d,best]);
};
hit(2,.88,1.3,-.20);
hit(2,1.78,1.3,0);
hit(2,.9,2.14,.076);
hit(3,2.38,1.90,.363);
hit(3,2.38,.67,.098);
assert.ok(grid.contains(149.8,393.6));
for(const [j,s] of panels2791.entries()){
  assert.ok(Math.abs(dem.heightAt(s.x,s.z)+s.yOff-base-(j?1.40:1.385))<.001);
  for(const du of [0,-.5,.5])for(const dy of [0,-.5,.5]){
    hit(j,(j?2.05:2.73)+du*s.w,(j?1.4:1.385)+dy*s.h,0);
  }
}
assert.ok(Math.abs(Math.max(...tris.flatMap(t=>t.t.map(p=>p.y)))-base-3.10)<1e-5);
console.log('2791: no vehicle gate, recessed door, control box and both panels.');
