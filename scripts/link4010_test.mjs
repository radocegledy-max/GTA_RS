import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {renderCommercialRoof45} from '../src/engine/commercialSurvey45.js';
import {BucketBuilder} from '../src/engine/city.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const asset=k=>file(new URL('../public/'+k,import.meta.url));
const read=k=>JSON.parse(asset('data/'+k+'.json'));
const models=read('rs-buildings-3d'),survey=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
const b=models.find(q=>q.i===1628),before=structuredClone(b),base=b.yg+.14;
const V=THREE.Vector3,bucket=new BucketBuilder(),rings=[],tris=[];
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
buildLoD3Buildings([b],dem,mats,bucket,{addPolygon(p){rings.push(p);}},survey);
assert.deepEqual(b,before);
assert.deepEqual(rings[0],b.p);

assert.equal(b.h,3.48);
assert.equal(b.surveyRidge,6.42);
assert.ok(survey.photoKeys.includes('1628_0')&&survey.photoKeys.includes('1628_8'));
for(const delta of [0,.45]){
  let covered=0,peak=-Infinity;
  assert.ok(renderCommercialRoof45({...b,h:b.h+delta},{
    addTri(k,a,c,d){
      covered+=area([a,c,d].map(([x,,z])=>[x,z]));
      peak=Math.max(peak,a[1],c[1],d[1]);
    },addQuad(){}
  },b.h+delta,'roofTerra'));
  assert.ok(Math.abs(covered-area(b.p))<1e-5);
  assert.ok(Math.abs(peak-6.42-delta)<1e-5);
}
for(const [key,q] of bucket.buckets){
  assert.ok(q.pos.every(Number.isFinite));
  for(let k=0;k<q.idx.length;k+=3)
    tris.push({key,t:[0,1,2].map(j=>new V().fromArray(q.pos,3*q.idx[k+j]))});
}

const [x,z]=b.p[7],[a,c]=b.p[8],L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L;
const roof=tris.filter(({key})=>key.endsWith('roofTerra'));
function top(u,v){
  const ray=new THREE.Ray(new V(x+dx*u-dz*(v-35.53),base+10,z+dz*u+dx*(v-35.53)),new V(0,-1,0));
  let highest=0;
  for(const {t} of roof){
    const hit=ray.intersectTriangle(...t,true,new V());
    if(hit)highest=Math.max(highest,hit.y-base);
  }
  return highest;
}
// Cast on each open face rather than directly at a floating point crease.
for(const u of [2,13,27])for(const offset of [-.0001,.0001]){
  assert.ok(Math.abs(top(u,5.96+offset)-6.42)<.001);
  assert.ok(Math.abs(top(u,29.78+offset)-6.40)<.001);
}
for(const v of [10.1,14.4,17.4,20.7,24.5]){
  assert.ok(Math.abs(top(15.4401,v)-5.07)<.001);
  const side=Math.max(4.32,3.74+(11.68-v)*2.68/5.72);
  assert.ok(Math.abs(top(13.44,v)-side)<.001);
  assert.ok(Math.abs(top(17.44,v)-side)<.001);
}
// Test the second half of the transverse roof and the far 8 m of
// each outer slope, not used in the fit. Registered RGB returns are
// in the local street datum, after the shared horizontal correction.
const [bx,bz]=read('rs-wall-alignment').registration.bias;
const sides=[[],[],[]];
for(const name of ['-9_6']){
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

    const u=xx*dx+zz*dz,v=zz*dx-xx*dz+35.53;
    if(h<=3.32||h>=7)continue;
    const j=u>16&&u<19.55&&v>17.55&&v<23.7?2:
      u>.16&&u<8.35&&v>.035&&v<5.89?0:
      u>.16&&u<8.35&&v>29.8&&v<35.53?1:-1;
    if(j<0)continue;
    const offset=36+6*size+k;
    const r=data[offset],g=data[offset+size],blue=data[offset+size*2];
    if(r-g<=10||r-blue<=4)continue;
    const model=top(u,v);
    assert.ok(model>3.47,[j,u,v,model].join(' '));
    const previous=j===0?3.98+v*(6.65-3.98)/5.87:j===1?
      4.08+(35.53-v)*(6.73-4.08)/(35.53-29.68):4.83;
    sides[j].push([Math.abs(model-h),Math.abs(previous-h)]);
  }
}
for(const [j,side] of sides.entries()){
  const median=i=>side.map(q=>q[i]).sort((a,b)=>a-b)[Math.floor(side.length/2)];
  const count=side.filter(([d])=>d<.16).length;
  console.log(j,side.length,count,median(0).toFixed(3),median(1).toFixed(3));
  assert.ok(side.length>=[18,1350,54][j]);
  assert.ok(median(0)<.1&&median(0)<median(1)*.4);
  assert.ok(count>side.length*.90);
}
