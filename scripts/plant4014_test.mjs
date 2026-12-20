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
const b=models.find(q=>q.i===1627),before=structuredClone(b),base=b.yg+.14;
const V=THREE.Vector3,bucket=new BucketBuilder(),rings=[],tris=[];
buildLoD3Buildings([b],dem,mats,bucket,{addPolygon(p){rings.push(p);}},survey);
assert.deepEqual(b,before);
assert.deepEqual(rings[0],b.p);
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



assert.equal(survey.facades['1627_2'][0],21);
const centres=[5.54,9.57,14.96];
for(const u of centres){
  check(2,u,1.76,'plasterClean',.143);
  check(2,u,.85,'plasterClean',.143);
  check(2,u,.13,'plasterClean',-1.31);
}
for(const u of [4.50,7.26,10.59,13.12,16.76,19.1,22.28]){
  check(2,u,2.01,'winGlassModern',.196);
  check(2,u,1.45,'plasterClean',0);
}
for(const u of [4.59,9.33,16.54,19.55,22.72])check(2,u,3.33,'winGlassModern',.182);
for(const u of [6.25,12.4,18.33,21.14])check(2,u,3.1,'plasterClean',0);
const [bx,bz]=read('rs-wall-alignment').registration.bias;
const [x,z]=b.p[2],[a,c]=b.p[3],L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L;
const leaves=centres.map(()=>[]),landing=[],planting=[],crown=[],lower=[],upper=[];
for(const name of ['-9_7','-8_7']){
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
    if(u<1||u>23.55||v<-.37||v>3.1)continue;
    const offset=36+6*size+k;
    const r=data[offset],g=data[offset+size],blue=data[offset+size*2];
    const green=g>r+2&&g>blue+1;
    if(green&&u>1.1&&u<3.98&&v>.29&&h>1&&h<6)crown.push(h);
    if(u<4.2)continue;
    const path=[[4.92,6.17],[8.91,10.22],[14.29,15.65]].some(([l,r])=>u>=l&&u<=r);
    if(v>.14&&v<1.08&&path&&h>-.16&&h<.65)landing.push(h);
    if(!path&&u>6.36&&u<23.2&&v>1.08&&v<2.10&&h>-.16&&h<.65)planting.push(green);
    if(v>.045)continue;
    const door=centres.findIndex(q=>Math.abs(u-q)<.38);
    if(door>=0&&h>1.25&&h<2.30){
      if(r-g>(door===0?18:50)&&r-blue>(door===0?8:33))leaves[door].push(v);
    }
    const inBay=[[4.25,4.92],[6.9,8.85],[10.25,11.8],[12.9,14.2],[15.76,17.8],[18.87,20.24],[22,23.4]]
      .some(([l,r])=>u>l&&u<r);
    if(inBay&&h>1.86&&h<2.29)lower.push(v);
    if(inBay&&h>2.65&&h<3.65)upper.push(v);
  }
}
function compare(values,min,target,tol){
  const mid=values.sort((a,b)=>a-b)[Math.floor(values.length*.5)];
  assert.ok(values.length>=min&&Math.abs(mid-target)<tol,[values.length,mid,target].join(' '));
}
for(const leaf of leaves)compare(leaf,18,-.143,.047);
compare(lower,61,-.196,.047);
compare(upper,120,-.182,.047);
compare(landing,135,.22,.051);
assert.ok(planting.length>800&&planting.filter(Boolean).length>planting.length*.95);
assert.ok(crown.length>1300&&crown.filter(h=>Math.abs(h-4.56)<.05).length>=5);
assert.ok(Math.abs(Math.max(...bucket.buckets.get('treeLeafCard').pos.filter((_,k)=>k%3===1))-base-4.56)<.001);
console.log('4014 SRF1 samples',crown.length,planting.length,leaves.map(a=>a.length),lower.length,upper.length,landing.length);
