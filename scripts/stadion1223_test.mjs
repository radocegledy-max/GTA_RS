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
const b=models.find(q=>q.i===1223),before=structuredClone(b),base=b.yg+.14;
const V=THREE.Vector3,bucket=new BucketBuilder(),rings=[],tris=[];
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
buildLoD3Buildings([b],dem,mats,bucket,{addPolygon(p){rings.push(p);}},survey);
assert.deepEqual(b,before);
assert.equal(rings.length,5);
assert.deepEqual(rings[0],b.p);
const [x,z]=b.p[6],[a,c]=b.p[5],len=Math.hypot(a-x,c-z);
const dx=(a-x)/len,dz=(c-z)/len;
for(const [i,l,w,d] of [[1,23.87,2.7,.19],[2,.68,7.1,.19],[3,.37,3.88,.19],[4,5.06,0,3.18]]){
  assert.ok(Math.abs(area(rings[i])-Math.hypot(l,w)*d)<.00001);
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

// Two opaque gates, shorter canopy, side and front of the projecting parapet.
for(const u of [24,31])check(2,u,2.6,'garageWall',.24);
check(2,27,4.27,'plasterClean',-.68);
check(4,4.3,4.67,'plasterClean',-.749);
check(5,4.1,4.67,'plasterClean',-.8);
// The fence lands on the annex, and the equipment stands behind it.
check(5,len+18,1.66,'plasterClean',2.535,1.5);
check(5,len+3.18,4.58,'plasterClean',4.15,1.5);

const [bx,bz]=read('rs-wall-alignment').registration.bias;
let screen=0,end=0,plant=0,front=0,left=0,right=0,gate=0,clear=0;
for(const name of ['-18_-1','-18_-2','-19_-1','-19_-2']){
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

    if(h>.81&&h<2.74){
      if(u>-23.87&&u<0&&Math.abs(v-(.56-u*2.7/23.87))<.32)screen++;
      if(v>3.32&&v<10.22&&Math.abs(u+23.87+(v-3.26)*.68/7.1)<.34)end++;
    }
    if(u>-5.43&&u<-1.34&&Math.abs(v-4.15)<.42&&h>1.82&&h<5.43)plant++;
    if(h>4.42&&h<5.18){
      if(u>.3&&u<9&&Math.abs(v+.8)<.58)front++;
      if(v>.55&&v<9.91){
        if(Math.abs(u+.83)<.23)left++;
        if(Math.abs(u-10.08)<.23)right++;
      }
    }
    if(v>35.67&&v<48.21&&h>4.38&&h<5.04){
      if(u>13.12&&u<13.63)gate++;
      if(u>13.91&&u<14.3)clear++;
    }
  }
}
console.log({screen,end,plant,front,left,right,gate,clear});
assert.ok(screen>=1800&&end>=280&&plant>=510);
assert.ok(front>=220&&left>=230&&right>=260&&gate>=160);
assert.equal(clear,0);
