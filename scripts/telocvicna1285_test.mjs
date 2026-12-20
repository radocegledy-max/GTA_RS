import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {BucketBuilder} from '../src/engine/city.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const asset=k=>file(new URL('../public/'+k,import.meta.url));
const read=k=>JSON.parse(asset('data/'+k+'.json'));
const models=read('rs-buildings-3d'),survey=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
const b=models.find(q=>q.i===1285),before=structuredClone(b),base=b.yg+.14;
const V=THREE.Vector3,bucket=new BucketBuilder(),rings=[],tris=[];
buildLoD3Buildings([b],dem,mats,bucket,{addPolygon(p){rings.push(p);}},survey);
assert.deepEqual(b,before);
assert.equal(rings.length,1);
assert.deepEqual(rings[0],b.p);
const [x,z]=b.p[0],[a,c]=b.p[1],len=Math.hypot(a-x,c-z);
const dx=(a-x)/len,dz=(c-z)/len;
for(const [key,q] of bucket.buckets){
  assert.ok(q.pos.every(Number.isFinite));
  for(let k=0;k<q.idx.length;k+=3)
    tris.push({key,t:[0,1,2].map(j=>new V().fromArray(q.pos,3*q.idx[k+j]))});
}
function check(edge,u,y,mat,depth,offset=1.35){
  const [x,z]=b.p[edge],[a,c]=b.p[(edge+1)%b.p.length],len=Math.hypot(a-x,c-z);
  const dx=(a-x)/len,dz=(c-z)/len;
  const ray=new THREE.Ray(new V(x+dx*u-dz*offset,base+y,z+dz*u+dx*offset),new V(dz,0,-dx));
  let distance=Infinity,key=null;
  for(const {t,key:k} of tris){
    const hit=ray.intersectTriangle(...t,true,new V());
    if(hit&&ray.origin.distanceTo(hit)<distance){distance=ray.origin.distanceTo(hit);key=k;}
  }
  const msg=[edge,u,y,key,distance].join(' ');
  assert.equal(key,mat,msg);
  if(depth!==undefined)assert.ok(Math.abs(distance-offset-depth)<.002,msg);
}


// A genuine opening through the shoulder between the two roof levels.
for(const u of [1.01,8.85,22.79]){
  check(0,u,1.74,'winGlassModern',.25);
  check(0,u,2.45,'plasterClean',0);
  for(const y of [3.47,4.15,4.22,5.37])check(0,u,y,'winGlassModern',.19);
}
check(0,3.21,4.8,'plasterClean',0);
for(const y of [1.73,5.37])check(0,26.7,y,'plasterClean',0);
check(0,.08,4.8,'plasterClean',0);
check(0,19,6.16,'plasterClean',-.018);
// The small projecting vestibule does not rise with the gym wall.
check(6,1.4,4.14,'plasterClean');

const [bx,bz]=read('rs-wall-alignment').registration.bias;
const sill=[],lower=[],upper=[],wall=[],pier=[],grade=[];
for(const name of ['-10_4','-10_5','-9_4','-9_5']){
  const data=gunzipSync(asset('scan-tiles/t_'+name+'.srf.gz'));
  assert.equal(data.toString('ascii',0,4),'SRF1');
  const size=data.readUInt32LE(4);
  const [X,Y,Z]=[0,1,2].map(j=>{
    const lo=data.readFloatLE(8+j*4),step=data.readFloatLE(20+j*4)/65535;
    let val=0;
    return k=>lo+((val=(val+data.readUInt16LE(36+2*(j*size+k)))&65535)*step);
  });
  for(let k=0;k<size;k++){
    const xx=X(k)-bx-x,zz=Z(k)-bz-z,h=Y(k)-base;
    const u=xx*dx+zz*dz,v=zz*dx-xx*dz;


    if(u<.36||u>29)continue;
    if(v>.6&&v<3.8&&h>-1&&h<1.3)grade.push(h);
    if(Math.abs(v)>.83)continue;
    // The survey plane drifts out by .014 m per metre relative to BU.
    const d=.014*u-v;
    if(u<23.99&&h>2.54&&h<3.34)sill.push(d);
    if(u<23.99&&h>1.92&&h<2.35)lower.push(d);
    if(h>3.74&&h<5.89){
      if(u>24.88)wall.push(d);
      if(u>3.01&&u<3.36)pier.push(d);
      if(u<2.93||(u>3.58&&u<24.11))upper.push(d);
    }
  }
}
const median=q=>q.toSorted((a,c)=>a-c)[q.length>>1];
const values=[sill,lower,upper,wall,pier,grade];
console.log(values.map(a=>[a.length,+median(a).toFixed(3)]));
for(const [i,n] of [400,320,1040,198,14,420].entries())assert.ok(values[i].length>=n);
const delta=q=>median(q)-median(sill);
assert.ok(Math.abs(delta(lower)-.25)<.03);
assert.ok(Math.abs(delta(upper)-.19)<.03);
assert.ok(Math.abs(delta(wall))<.04&&Math.abs(delta(pier))<.07);
const ground=grade.toSorted((a,c)=>a-c);
assert.ok(ground[Math.floor(grade.length*.1)]<.42&&median(grade)>.42);
