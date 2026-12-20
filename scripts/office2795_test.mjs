import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {fitFronts} from '../src/engine/photoGeometry.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
const read=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const b=read('rs-buildings-3d').find(q=>q.i===2795);
const args=[read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates')];
useMeasuredHeights([b],...args);
const atlas=fitFronts([b],{facades:args[1]},k=>assert.equal(k,'photo_2795_3'));
const once=structuredClone(b);
assert.equal(b.p.length,15);
assert.equal(b.h,12.56);
assert.equal(b.surveyRidge,17.4);
for(let load=0;load<2;load++){
  useMeasuredHeights([b],...args);
  fitFronts([b],atlas,()=>assert.fail('duplicate front'));
  assert.deepEqual(b,once);
}
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
const grid=new SpatialCollisionGrid(),bucket=new BucketBuilder(),tris=[];
const base=b.yg+.14,L=Math.hypot(92.3,51.7),a=-92.3/L,c=-51.7/L;
const at=(u,v)=>[92.1+a*u+c*v,330.2+c*u-a*v];
buildLoD3Buildings([b],dem,mats,bucket,grid,atlas);
const V=THREE.Vector3;
for(const [key,q] of bucket.buckets){
  assert.ok(q.pos.every(Number.isFinite));
  for(let k=0;k<q.idx.length;k+=3)tris.push({key,t:[0,1,2].map(j=>new V().fromArray(q.pos,3*q.idx[k+j]))});
}
const hit=(u,v,y,dir,mat,d)=>{
  const [x,z]=at(u,v);
  const ray=new THREE.Ray(new V(x,base+y,z),new V(...dir));
  let best=Infinity,key='';
  for(const candidate of tris){
    const p=ray.intersectTriangle(...candidate.t,false,new V());
    if(p&&p.distanceTo(ray.origin)<best){best=p.distanceTo(ray.origin);key=candidate.key;}
  }
  assert.equal(key,mat);
  assert.ok(Math.abs(best-d)<.02,[u,v,y,d,best]);
};
const photo='scanAtlas_photo_2795_3';
const mapped=bucket.buckets.get(photo);
assert.ok(mapped.uv.every(q=>q>0&&q<1.00001));
for(const [h,d] of [[2.9,.10],[6.5,.17],[8.49,0],[9.8,.17]]){
  hit(19,-1,h,[c,0,-a],photo,1+.566+d);
}
for(const u of [11,38,62,94]){
  for(const v of [3.8,8.65]){
    hit(u,v,23,[0,-1,0],'plasterClean',23-12.1-(v+.55)*5.3/9.2);
  }
}
for(const u of [29.06,37.03])hit(u,8.65,23,[0,-1,0],'plasterClean',4.32);
hit(43,15,23,[0,-1,0],'plasterClean',4.8);
assert.ok(grid.contains(...at(19,.7)));
assert.ok(!grid.contains(...at(19,.1)));
console.log('2795: texture UV, facade returns, fitted collision, hip pitches and three loads.');
