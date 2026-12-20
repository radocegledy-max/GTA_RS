import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {prepareOffice4657,roof4657} from '../src/engine/office4657.js';
import {BucketBuilder} from '../src/engine/city.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const asset=k=>file(new URL('../public/'+k,import.meta.url));
const read=k=>JSON.parse(asset('data/'+k+'.json'));
const models=read('rs-buildings-3d'),survey=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
const b=models.find(q=>q.i===4657),before=structuredClone(b),base=b.yg+.14;
const V=THREE.Vector3,bucket=new BucketBuilder(),rings=[],tris=[];
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
buildLoD3Buildings([b],dem,mats,bucket,{addPolygon(p){rings.push(p);}},survey);
assert.deepEqual(b,before);
assert.deepEqual(rings[0],b.p);
assert.equal(b.rf.m,'gable');
assert.equal(rings.length,6);
assert.equal(b.office4657.top,19.06);
for(const reject of [{zbgis:true},{p:b.p.slice(0,9)},{ho:[b.p]}]){
  const other={...b,office4657:null,...reject};
  prepareOffice4657(other);
  assert.equal(other.office4657,null);
}
for(const delta of [0,.45]){
  let covered=0,peak=-Infinity;
  roof4657({...b,h:b.h+delta},{
    addTri(k,a,c,d){
      covered+=area([a,c,d].map(([x,,z])=>[x,z]));
      peak=Math.max(peak,a[1],c[1],d[1]);
    },addQuad(){}
  },b.h+delta,'roofChurchTerra');
  assert.ok(Math.abs(covered-area(b.office4657.outer))<1e-5);
  assert.ok(Math.abs(peak-19.06-delta)<1e-5);
}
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


const [x,z]=b.p[8],[a,c]=b.p[9],len=Math.hypot(a-x,c-z);
const dx=(a-x)/len,dz=(c-z)/len;
check(8,6.35,18.55,'plasterClean',0);
function approach(u,d,h,expected,y,vertical=true){
  const [x,z]=b.p[8],[a,c]=b.p[3],L=Math.hypot(a-x,c-z);
  const dx=(a-x)/L,dz=(c-z)/L;
  const ray=new THREE.Ray(new V(x+dx*u+dz*d,base+h,z+dz*u-dx*d),
    vertical?new V(0,-1,0):new V(-dz,0,dx));
  let distance=Infinity,key=null;
  for(const {t,key:k} of tris){
    const hit=ray.intersectTriangle(...t,true,new V());
    if(hit&&ray.origin.distanceTo(hit)<distance){distance=ray.origin.distanceTo(hit);key=k;}
  }
  const msg=[u,d,h,key,vertical?h-distance:d-distance].join(' ');
  assert.equal(key,expected,msg);
  assert.ok(Math.abs((vertical?h:d)-distance-y)<.09,msg);
}
approach(15.6,7,3.18,'shopGlass',-.61,false);
for(const h of [8.44,11.86,14.61])approach(15.55,7,h,'winGlassModern',-1.75,false);
for(const u of [2.26,5.25,8.2,11.25])approach(u,7,11.85,'winGlassModern',-.29,false);
for(const [u,d,h] of [[6.2,4.35,.16],[6.2,2.52,1.02],[6.2,1.14,1.58],
  [16,3.28,1.44],[16,5.63,.16],[16,.73,2.08]])approach(u,d,3.14,'plasterClean',h);
approach(15.95,2,9,'plasterClean',5.22);
approach(9.12,2,9,'plasterClean',4.37);
const [bx,bz]=read('rs-wall-alignment').registration.bias;
const peaks=Array(61).fill(0);
let stair=0,inner=0,outer=0,middle=0,door=0,high=0,hood=0;
for(const name of ['-6_-9','-6_-8']){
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


    if(v>-.72&&v<.04&&h>15.9&&h<19.5&&u>.01&&u<15.25){
      const j=Math.floor(u*4);
      peaks[j]=Math.max(peaks[j],h-.30);
    }
    // Local U follows the short end. V faces out of the side wall.
    const s=-v,t=u+4.14;
    if(s>13.7&&s<18.35){
      if(t>-2.9&&t<.96&&Math.abs(h-(.32+(t+2.9)*.52))<.2)stair++;
      if(t>3.41&&t<3.96&&h>2.42&&h<4.4)door++;
      if(t>4.22&&t<4.98&&h>7.23&&h<15.69)high++;
    }
    if(s>4.6&&s<11.75){
      if(t>-2.63&&t<-1.29&&Math.abs(h-(.32+(s-4.53)*.085))<.2)outer++;
      if(t>-.5&&t<.6&&Math.abs(h-(1.6-(s-2.44)*.069))<.2)middle++;
      if(t>1.3&&t<2.32&&Math.abs(h-(1.6+(s-2.44)*.079))<.2)inner++;
      if(t>-2.62&&t<2.5&&Math.abs(h-(4.45+t*.276))<.26)hood++;
    }
  }
}
const residuals=peaks.map((h,j)=>h?Math.abs(h-19.06+Math.max((6.35-(j+.5)/4)*.291,((j+.5)/4-6.35)*.284)):null).filter(q=>q!==null);
const close=residuals.filter(q=>q<.25).length;
console.log({windows:residuals.length,close,max:Math.max(...residuals),stair,inner,outer,middle,door,high,hood});
assert.equal(residuals.length,61);
assert.ok(close>=58&&Math.max(...residuals)<.43);
assert.ok(stair>=280&&inner>=80&&outer>=140&&middle>=130);
assert.ok(door>=190&&high>=330&&hood>=855);
