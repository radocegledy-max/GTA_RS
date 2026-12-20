import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const asset=k=>file(new URL('../public/'+k,import.meta.url));
const read=k=>JSON.parse(asset('data/'+k+'.json'));
const models=read('rs-buildings-3d'),bu=read('rs-bu'),survey=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
const [bx,bz]=read('rs-wall-alignment').registration.bias;
useMeasuredHeights(models,bu,survey.facades,read('rs-height-estimates'));
const V=THREE.Vector3;
const b=models.find(q=>q.i===2596),base=b.yg+.14;
const [[x,z],[a,c]]=b.p.slice(1,3),length=Math.hypot(a-x,c-z);
const dx=(a-x)/length,dz=(c-z)/length;
const builder=new BucketBuilder(),grid=new SpatialCollisionGrid(),tris=[],cloud=[];
buildLoD3Buildings([b],dem,mats,builder,grid,survey);
for(const [key,q] of builder.buckets){
  assert.ok(q.pos.every(Number.isFinite));
  for(let k=0;k<q.idx.length;k+=3)
    tris.push([0,1,2].map(j=>new V().fromArray(q.pos,3*q.idx[k+j])));
}
for(const name of ['6_1','6_2']){
  const data=gunzipSync(asset('scan-tiles/t_'+name+'.srf.gz'));
  assert.equal(data.toString('ascii',0,4),'SRF1');
  const size=data.readUInt32LE(4);
  const [X,Y,Z]=[0,1,2].map(j=>{
    const lo=data.readFloatLE(8+j*4),step=data.readFloatLE(20+j*4)/65535;
    let val=0;
    return k=>lo+((val=(val+data.readUInt16LE(36+2*(j*size+k)))&65535)*step);
  });
  for(let k=0;k<size;k++){
    const u=X(k)-bx-x,v=Z(k)-bz-z,h=Y(k)-base;
    if(h>3.76&&h<8.3&&Math.hypot(u,v)<32)cloud.push([u*dx+v*dz,u*dz-v*dx,h]);
  }
}
function check(u,v,h){
  const ray=new THREE.Ray(new V(x+dx*u+dz*v,base+12,z+dz*u-dx*v),new V(0,-1,0));
  const hits=tris.map(t=>ray.intersectTriangle(...t,true,new V())).filter(Boolean);
  const highest=Math.max(...hits.map(p=>p.y-base));
  assert.ok(Math.abs(highest-h)<.004,[u,v,highest,h]);
}
for(const [u,v,h,w,d,count] of [[.89,.81,4.97,.25,.25,6],[19.89,6.61,4.81,.25,.25,6],
 [23.55,8.44,4.65,.45,.45,20],[27.80,7.06,7.85,.26,.28,10],[29.12,9.20,7.53,.22,.50,10]]){
  check(u,v,h);
  const near=cloud.filter(([a,c,y])=>Math.abs(a-u)<w&&Math.abs(c-v)<d&&Math.abs(y-h)<1.02);
  assert.ok(near.length>=count,[u,v,near.length]);
  assert.ok(near.some(p=>Math.abs(p[2]-h)<.17),[u,v,h]);
}
check(26.47,7.03,7.37);
check(28.55,7.03,6.95);
check(22.40,8.42,3.8);
console.log('Rožňavská 29 · 5 measured outlets, square curb and two roof levels');
