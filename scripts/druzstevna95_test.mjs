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
const b=models.find(q=>q.i===2529),before=structuredClone(b),base=b.yg+.14;
const bucket=new BucketBuilder(),grid=new SpatialCollisionGrid(),tris=[],cloud=[];
buildLoD3Buildings([b],dem,mats,bucket,grid,survey);
assert.deepEqual(b,before);
for(const [key,q] of bucket.buckets){
  assert.ok(q.pos.every(Number.isFinite));
  for(let k=0;k<q.idx.length;k+=3)
    tris.push({key,
      t:[0,1,2].map(j=>new V().fromArray(q.pos,3*q.idx[k+j]))});
}
const a=-53.681*Math.PI/180,dx=Math.cos(a),dz=Math.sin(a);
const u0=Math.min(...b.p.map(([x,z])=>x*dx+z*dz)),v0=Math.min(...b.p.map(([x,z])=>z*dx-x*dz));
const world=(u,v,h)=>new V(dx*(u+u0)-dz*(v+v0),base+h,dz*(u+u0)+dx*(v+v0));
for(const name of ['5_2']){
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
    if(u>-.2&&u<3.1&&v>12&&v<19.7&&h>.1&&h<16)cloud.push([u,v,h]);
  }
}
function check(origin,dir,key,distance,tol=.03){
  const ray=new THREE.Ray(origin,dir);
  let nearest=Infinity,material;
  for(const {t,key:k} of tris){
    const p=ray.intersectTriangle(...t,true,new V());
    if(p&&origin.distanceTo(p)<nearest){nearest=origin.distanceTo(p);material=k;}
  }
  assert.equal(material,key,[origin.toArray(),nearest,material].join(' '));
  assert.ok(Math.abs(nearest-distance)<tol,[nearest,distance]);
}
const inside=(u,v)=>{
  const p=world(u,v,0);
  return grid.contains(p.x,p.z);
};
const median=values=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)];

// Registered SRF1 returns across the plinth, lower bay, recessed light,
// blind upper storeys and two flues. Check the first hit on the final mesh.
const front=new V(dx,0,dz),down=new V(0,-1,0);
for(const [v0,v1,y0,y1,at,minimum] of [
  [12.7,15.77,1.08,1.90,1.54,90],
  [14.07,15.23,2.49,2.94,2.21,17],
  [12.7,15.77,4.12,10.26,2.43,740]
]){
  const fits=cloud.filter(([u,v,h])=>u>1.2&&u<2.7&&v>v0&&v<v1&&h>y0&&h<y1);
  assert.ok(fits.length>=minimum,[at,fits.length]);
  assert.ok(Math.abs(median(fits.map(p=>p[0]))-at)<.08,at);
}
for(const v of [13.13,14.4,15.27]){
  check(world(-1,v,.55),front,'plasterClean',1.04,.04);
  check(world(-1,v,1.65),front,'plasterClean',2.54);
  for(const h of [5.21,7.37,10.33])check(world(-1,v,h),front,'plasterClean',3.43);
  assert.ok(!inside(-.10,v)&&inside(.23,v));
  check(world(.44,v,4),down,'plasterClean',4-.82);
  check(world(.44,v,4),new V(0,1,0),'plasterClean',12.03-4);
}
for(const v of [14.31,15.02])check(world(-1,v,2.81),front,'winGlassModern',3.21);
check(world(-1,14.69,2.81),front,'trimWhite',3.178);
for(const [v,top] of [[15.94,14.53],[16.65,14.69]]){
  const flue=cloud.filter(([u,q,h])=>u>1.5&&u<2.1&&Math.abs(q-v)<.35&&h>12.95);
  assert.ok(flue.length>=22,[v,flue.length]);
  assert.ok(Math.abs(median(flue.map(p=>p[0]))-1.91)<.09,v);
  assert.ok(Math.abs(Math.max(...flue.map(p=>p[2]))-top)<.17);
  check(world(1.93,v+.02,16),down,'anthraciteMetal',16-top);
  for(const y of [5.21,7.37,10.33,13.58])check(world(-1,v,y),front,'plasterClean',2.765);
}
console.log('Družstevná 9',cloud.length,'registered points, service room, blind return, two flues');
