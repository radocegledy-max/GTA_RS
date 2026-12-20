import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {blockInfo,apartmentLayout} from '../src/engine/blockLayout.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {paintEstateFacades50} from '../src/engine/estateFacades50.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
const read=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const b=read('rs-buildings-3d').find(q=>q.i===2629),atlas=read('rs-scan-facades');
const args=[read('rs-bu'),atlas.facades,read('rs-height-estimates')];
useMeasuredHeights([b],...args);
const once=structuredClone(b);
for(let i=0;i<2;i++){
  useMeasuredHeights([b],...args);
  assert.deepEqual(b,once);
}
const dem=new DemField(read('rimavska-sobota-dem'));
const info=blockInfo(b),base=b.yg+.14;
for(const i of [14,15]){
  const {tx,tz}=info.edges[i],[x,z]=b.p[i];
  const source=apartmentLayout(b,i,u=>dem.surfaceAt(x+tx*u,z+tz*u)-base);
  const bays=paintEstateFacades50({addQuad(){}},b,info,i,[x,z],[tx,tz],[-tz,0,tx],base,.36,source,[1,1,1]);
  assert.equal(bays.filter(q=>q.cellar).length,i===14?3:7);
  assert.equal(bays.filter(q=>q.landing).length,i===14?0:6);
  const cols=[0,1,2].map(row=>bays.filter(q=>q.row===row&&!q.landing).map(q=>(q.l+q.r)/2));
  assert.equal(cols[0].length,i===14?2:7);
  assert.deepEqual(cols[1],cols[0]);
  assert.deepEqual(cols[2],cols[0]);
  if(i===15)assert.equal(bays.some(q=>q.cellar&&q.l<15.52&&q.r>14.27),false);
}
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
const grid=new SpatialCollisionGrid(),bucket=new BucketBuilder();
const group=buildLoD3Buildings([b],dem,mats,bucket,grid,atlas);
const {tx,tz}=info.edges[15],at=(u,d)=>[343.5+tx*u-tz*d,425.8+tz*u+tx*d];
const doors=group.children.find(o=>o.material?.name==='shopDoorArch');
assert.equal(doors.count,2);
const triangles=[],V=THREE.Vector3;
for(const [key,q] of bucket.buckets){
  assert.ok(q.pos.every(Number.isFinite));
  for(let k=0;k<q.idx.length;k+=3){
    const tri=[0,1,2].map(j=>new V().fromArray(q.pos,3*q.idx[k+j]));
    triangles.push({tri,key});
  }
}
function nearest(u,d,h,dir){
  const [x,z]=at(u,d),ray=new THREE.Ray(new V(x,base+h,z),new V(...dir));
  let best=Infinity;
  for(const {tri} of triangles){
    const p=ray.intersectTriangle(...tri,false,new V());
    if(p)best=Math.min(best,ray.origin.distanceTo(p));
  }
  return best;
}
for(const [j,x] of [2.07,21.34].entries()){
  assert.equal(grid.contains(...at(x,-.15)),false);
  assert.equal(grid.contains(...at(x,-.37)),true);
  assert.equal(grid.contains(...at(x+.8,.08)),true);
  const [X,Z]=at(x-.225,-.36),mat=new THREE.Matrix4();
  doors.getMatrixAt(j,mat);
  assert.ok(Math.hypot(X-mat.elements[12],Z-mat.elements[14])<.001);
  // Recessed back and mail column, unbroken low plinth outside the door.
  const view=[tz,0,-tx];
  assert.ok(Math.abs(nearest(x-.2,1,1.3,view)-1.44)<.005);
  assert.ok(Math.abs(nearest(x+.6,1,1.3,view)-1.292)<.01);
  assert.ok(nearest(x,1,.21,view)>1.24);
  assert.ok(Math.abs(nearest(x-1.6,1,.21,view)-1)<.01);
  // Canopy overhead and toe of threshold below.
  assert.ok(Math.abs(nearest(x,.57,1.86,[0,1,0])-.82)<.01);
  assert.ok(Math.abs(nearest(x,.57,.45,[0,-1,0])-.372)<.04);
}
assert.ok(grid.contains(...at(14.86,.24)));
assert.ok(!grid.contains(...at(14.86,.60)));
console.log('878 · 27 residential windows, 6 stair lights, 10 basement lights, two recessed doors, canopies and a seat');
