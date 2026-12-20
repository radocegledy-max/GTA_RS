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
const b=models.find(q=>q.i===908),before=structuredClone(b),base=b.yg+.14;
const bucket=new BucketBuilder(),grid=new SpatialCollisionGrid(),tris=[],cloud=[];
buildLoD3Buildings([b],dem,mats,bucket,grid,survey);
assert.deepEqual(b,before);
for(const [key,q] of bucket.buckets){
  assert.ok(q.pos.every(Number.isFinite));
  for(let k=0;k<q.idx.length;k+=3)
    tris.push({key,color:new THREE.Color().fromArray(q.col,q.idx[k]*3).getHexString(),
      t:[0,1,2].map(j=>new V().fromArray(q.pos,3*q.idx[k+j]))});
}
assert.equal(b.surveyRidge,12.32);
const [[x,z],[a,c]]=b.p.slice(15,17),L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L;
const world=(u,v,h)=>new V(x+dx*u+dz*v,base+h,z+dz*u-dx*v);
const along=new V(-dx,0,-dz),across=new V(dz,0,-dx),down=new V(0,-1,0);
for(const name of ['-16_-1','-17_-1']){
  const data=gunzipSync(asset('scan-tiles/t_'+name+'.srf.gz'));
  assert.equal(data.toString('ascii',0,4),'SRF1');
  const size=data.readUInt32LE(4);
  const [X,Y,Z]=[0,1,2].map(j=>{
    const lo=data.readFloatLE(8+j*4),step=data.readFloatLE(20+j*4)/65535;
    let val=0;
    return k=>lo+((val=(val+data.readUInt16LE(36+2*(j*size+k)))&65535)*step);
  });
  for(let k=0;k<size;k++){
    const s=X(k)-bx-x,t=Z(k)-bz-z,h=Y(k)-base,u=s*dx+t*dz,v=s*dz-t*dx;
    if(u>40&&u<47&&v>0&&v<25&&h>0&&h<13)cloud.push([u,v,h]);
  }
}
function check(origin,dir,key,distance,tol=.03){
  const ray=new THREE.Ray(origin,dir);
  let nearest=Infinity,material,colour;
  for(const {t,key:k,color} of tris){
    const p=ray.intersectTriangle(...t,true,new V());
    if(p&&origin.distanceTo(p)<nearest){nearest=origin.distanceTo(p);material=k;colour=color;}
  }
  assert.equal(material,key,[origin.toArray(),nearest,material].join(' '));
  assert.ok(Math.abs(nearest-distance)<tol,[nearest,distance]);
  return colour;
}
// The first ray hit must be the actual glass and not an outer fin.
for(const v of [7.03,8.76,10.77]){
  for(const h of [3.15,5.91]){
    check(world(49,v,h),along,'winGlassModern',6.77,.06);
    const near=cloud.filter(([u,d,y])=>Math.abs(u-42.37)<.46&&Math.abs(v-d)<.38&&Math.abs(h-y)<.54);
    assert.ok(near.length>=4,[v,h,near.length]);
  }
}
// Raw SRF1 cross-sections below and above the glazing centreline.
// The outside faces slope inward by roughly one metre per three metres.
for(const v of [3.2,14.31]){
  for(const h of [2.4,6.2,10.3]){
    const u=(v<6?46.47:46.34)-(h-.10)*(v<6?4.06:3.98)/12.22;
    const near=cloud.filter(([s,d,y])=>Math.abs(u-s)<.23&&Math.abs(v-d)<.83&&Math.abs(h-y)<.31);
    assert.ok(near.length>=8,[u,v,h,near.length]);
    assert.equal(check(world(49,v,h),along,'plasterClean',49-u,.055),'a65d4c');
  }
}
for(let j=0;j<21;j++)for(const h of [3.28,5.6])
  check(world(.83+j*2,-2,h),across,'winGlassModern',2.14);
for(const u of [1.32,22.64,41.25])
  check(world(u,11.3,14),down,'plasterClean',14-(10.64+u*1.68/42.4),.004);
check(world(25,33,14),down,'plasterClean',14-6.35);
for(const v of [3,9,15]){
  const p=world(44,v,1);
  assert.equal(grid.contains(p.x,p.z),v!==9);
}
console.log('Plaváreň · 42 long-side lights, 6 in the return, twin slopes and both roofs');
