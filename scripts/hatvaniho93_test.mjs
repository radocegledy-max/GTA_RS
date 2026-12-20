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
const b=models.find(q=>q.i===4501),before=structuredClone(b),base=b.yg+.14;
const bucket=new BucketBuilder(),grid=new SpatialCollisionGrid(),tris=[],cloud=[];
buildLoD3Buildings([b],dem,mats,bucket,grid,survey);
assert.deepEqual(b,before);
for(const [key,q] of bucket.buckets){
  assert.ok(q.pos.every(Number.isFinite));
  for(let k=0;k<q.idx.length;k+=3)
    tris.push({key,color:new THREE.Color().fromArray(q.col,q.idx[k]*3).getHexString(),
      t:[0,1,2].map(j=>new V().fromArray(q.pos,3*q.idx[k+j]))});
}
const a=50.13*Math.PI/180,dx=Math.cos(a),dz=Math.sin(a);
const u0=Math.min(...b.p.map(([x,z])=>x*dx+z*dz)),v0=Math.min(...b.p.map(([x,z])=>z*dx-x*dz));
const world=(u,v,h)=>new V(dx*(u+u0)-dz*(v+v0),base+h,dz*(u+u0)+dx*(v+v0));
for(const name of ['-8_-4','-8_-3','-7_-3']){
  const data=gunzipSync(asset('scan-tiles/t_'+name+'.srf.gz'));
  assert.equal(data.toString('ascii',0,4),'SRF1');
  const size=data.readUInt32LE(4);
  const [X,Y,Z]=[0,1,2].map(j=>{
    const lo=data.readFloatLE(8+j*4),step=data.readFloatLE(20+j*4)/65535;
    let val=0;
    return k=>lo+((val=(val+data.readUInt16LE(36+2*(j*size+k)))&65535)*step);
  });
  for(let k=0;k<size;k++){
    const x=X(k)-bx,z=Z(k)-bz,h=Y(k)-base,u=x*dx+z*dz-u0,v=z*dx-x*dz-v0;
    if(u>-.1&&u<85&&v>22&&v<36.4&&h>.25&&h<10)cloud.push([u,v,h]);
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
const inside=(u,v)=>{
  const p=world(u,v,0);
  return grid.contains(p.x,p.z);
};
const median=values=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)];
for(const mid of [2.67,8.85,13.33,19.09,27.23,31.8,37.78,44.22,65.04,69.77,75.21,82.08]){
  const v=mid<55?35.81:35.56;
  const near=cloud.filter(([u,d])=>Math.abs(u-mid)<(mid>80?1.83:1.17)&&Math.abs(v-d)<.79);
  const depth=(lo,hi)=>{
    const pp=near.filter(([,d,h])=>h>lo&&h<hi).map(p=>p[1]);
    assert.ok(pp.length>7,[mid,lo,pp.length]);
    return median(pp);
  };
  const wall=depth(3.30,4.25);
  assert.ok(Math.abs(wall-v)<.18,[mid,v,wall]);
  assert.ok(wall-depth(4.65,6.31)>.18,mid);
  assert.ok(inside(mid,v-.21)&&!inside(mid,v+.21));
  const meet=(h,k,d)=>check(world(mid,v+3.45,h),new V(dz,0,-dx),k,3.45+d,.08);
  meet(5.58,'winGlassModern',.40);
  meet(3.61,'plasterClean',0);
  meet(1.86,[2.67,19.09,27.23,44.22,65.04,82.08].includes(mid)?'shopGlass':'winGlassModern',.4);
}
for(const [u,color] of [[21.18,'ed9754'],[26.07,'86b756'],[63.06,'e9ce48']]){
  assert.equal(check(world(u,u<55?37.81:37.56,1.35),new V(dz,0,-dx),'plasterClean',2,.08),color);
}
for(const u of [7.88,9.66,11.44]){
  check(world(86,35.51-u,2.38),new V(-dx,0,-dz),'winGlassModern',2,.04);
}
for(const [u,v,h] of [[.13,22.54,8.76],[.09,35.69,8.88],[11.32,35.56,8.65],[23.82,35.54,8.54],[84.28,22.43,8.76]]){
  check(world(u,v,10),new V(0,-1,0),'anthraciteMetal',10-h);
  const near=cloud.filter(([x,z,y])=>Math.hypot(u-x,v-z)<.19&&y>8.34);
  // The merged SRF1 tiles retain three of the five thin uprights.
  // Run 36 before thinning has 16/13/9/4/5 hits above 8.38 m.
  const peak=new Map([[.13,8.975],[.09,9.195],[11.32,8.755]]).get(u);
  if(peak){
    assert.ok(near.length>=2,[u,v,near.length]);
    assert.ok(Math.abs(Math.max(...near.map(p=>p[2]))-peak)<.01,[u,v,peak]);
  }
}
for(const u of [4,23.5,35,68,82]){
  const v=u<55?35.81:35.56;
  check(world(u,v-.61,10),new V(0,-1,0),'rs_roofBitumen',2.23);
}
check(world(-1.5,34.96,1.71),new V(dx,0,dz),'trimWhite',1.45,.04);
check(world(-1.5,31.12,.78),new V(dx,0,dz),'plinthArch',1.48,.04);
console.log('Hatvaniho 13 · 12 garden bays on 2 levels, entrances, 3 side windows, 5 uprights');
