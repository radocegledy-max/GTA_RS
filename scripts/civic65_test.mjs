import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {prepareManor65} from '../src/engine/manor65.js';

const asset=k=>file(new URL('../public/'+k,import.meta.url));
const read=k=>JSON.parse(asset('data/'+k+'.json'));
const models=read('rs-buildings-3d'),bu=read('rs-bu'),survey=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
const [bx,bz]=read('rs-wall-alignment').registration.bias;
const b=models.find(q=>q.i===1664),ring=structuredClone(b.p);
useMeasuredHeights(models,bu,survey.facades,read('rs-height-estimates'));
assert.equal(models.filter(m=>m.manor65).length,1);
assert.deepEqual(b.p,ring);
assert.equal(b.h,9.64);
assert.equal(b.surveyRidge,22.84);
const before=structuredClone(b),base=b.yg+.14;
prepareManor65(models);
const grid=new SpatialCollisionGrid(),bucket=new BucketBuilder();
buildLoD3Buildings([b],dem,mats,bucket,grid,survey);
assert.deepEqual(b,before);
const tris=[],V=THREE.Vector3;
for(const [key,q] of bucket.buckets){
  assert.ok(q.pos.every(Number.isFinite));
  for(let k=0;k<q.idx.length;k+=3)
    tris.push([key,...[0,1,2].map(j=>new V().fromArray(q.pos,3*q.idx[k+j]))]);
}
const data=gunzipSync(asset('scan-tiles/t_-16_10.srf.gz'));
assert.equal(data.toString('ascii',0,4),'SRF1');
const size=data.readUInt32LE(4);
const [X,Y,Z]=[0,1,2].map(j=>{
  const lo=data.readFloatLE(8+j*4),step=data.readFloatLE(20+j*4)/65535;
  let val=0;
  return k=>lo+((val=(val+data.readUInt16LE(36+2*(j*size+k)))&65535)*step);
});
const [x,z]=b.p[15],[a,c]=b.p[0],L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L;
const uv=(u,v)=>[x+dx*u-dz*v,z+dz*u+dx*v];
const pts=[];
for(let k=0;k<size;k++){
  const sx=X(k)-bx-x,sz=Z(k)-bz-z,y=Y(k)-base;
  const u=sx*dx+sz*dz,v=sz*dx-sx*dz;
  if(u> -13&&u<17&&v> -13&&v<6)pts.push([u,v,y]);
}
const cloud=([u0,u1],[v0,v1],[h0,h1])=>pts.filter(([u,v,y])=>u>=u0&&u<=u1&&v>=v0&&v<=v1&&y>=h0&&y<=h1);
function cast(u,v,y,direction,material){
  const [x,z]=uv(u,v);
  const ray=new THREE.Ray(new V(x,base+y,z),new V(...direction));
  let distance=Infinity,name;
  for(const [key,P,Q,R] of tris){
    const t=ray.intersectTriangle(P,Q,R,true,new V());
    if(t&&ray.origin.distanceTo(t)<distance){distance=ray.origin.distanceTo(t);name=key;}
  }
  assert.equal(name,material,[u,v,y,distance,name].join(' '));
  return distance;
}
const downward=(u,v,k)=>30-cast(u,v,30,[0,-1,0],k);
const inward=(u,y,k)=>6-cast(u,6,y,[dz,0,-dx],k);
assert.ok(cloud([-11,-7],[-8,-4],[17.7,23]).length>140);
assert.ok(cloud([-10,-8.9],[-6.95,-5.5],[21.5,23]).length>=8);
assert.ok(downward(-9.45,-6.1,'roofSlate')>22.76);
assert.ok(cloud([2.7,5.1],[4.3,5.6],[11.03,11.8]).length>=8);
assert.ok(Math.abs(downward(L/2,3.8,'roofChurchTerra')-11.62)<.055);
for(const [u,t] of [[9.72,16.35],[-2.24,16.24]]){
  assert.ok(cloud([u-1,u+1],[-6.7,-5.1],[16,16.55]).length>=3);
  assert.ok(Math.abs(downward(u,-5.8,'plasterClean')-t)<.003);
}
assert.ok(Math.abs(downward(4,-5.7,'roofChurchTerra')-15.58)<.18);
assert.equal(grid.ceilings.length,1);
assert.ok(Math.abs(grid.ceilings[0].y-base-4.64)<.02);
for(const u of [.3,2.97,5.17,L-.3]){
  assert.ok(grid.contains(...uv(u,4.51)));
  assert.ok(inward(u,2.74,'plasterClean')>4.7);
  assert.ok(inward(u,7.44,'plasterClean')>4.6);
}
for(const u of [1.9,4.3,6.45]){
  assert.ok(!grid.contains(...uv(u,4.5)));
  assert.ok(grid.contains(...uv(u,-.28)));
  assert.ok(inward(u,7.42,'plasterClean')<.15);
}
assert.ok(inward(4.36,2.43,'sashPane')<0);
console.log('1664',pts.length,'SRF1 samples, hip, octagonal tower, stacks, open two-storey portico');
