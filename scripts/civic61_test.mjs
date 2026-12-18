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
const b=models.find(q=>q.i===3111),p=structuredClone(b.p);
useMeasuredHeights(models,bu,survey.facades,read('rs-height-estimates'));
assert.deepEqual(b.p,p);
const [x0,z0]=p[6],[x1,z1]=p[7],D=Math.hypot(x1-x0,z1-z0);
const dx=(x1-x0)/D,dz=(z1-z0)/D,base=b.yg+.14;
const u=Math.min(...p.map(([x,z])=>x*dx+z*dz)),v=Math.min(...p.map(([x,z])=>z*dx-x*dz));
const data=gunzipSync(asset('scan-tiles/t_0_1.srf.gz'));
assert.equal(data.toString('ascii',0,4),'SRF1');
const size=data.readUInt32LE(4);
const [X,Y,Z]=[0,1,2].map(j=>{
  const lo=data.readFloatLE(8+j*4),step=data.readFloatLE(20+j*4)/65535;
  let val=0;
  return k=>lo+((val=(val+data.readUInt16LE(36+2*(j*size+k)))&65535)*step);
});

const steep=[],tip=[],gable=[],wing=[[],[],[]];
for(let k=0;k<size;k++){
  const x=X(k)-bx,z=Z(k)-bz,y=Y(k)-base;
  const U=x*dx+z*dz-u,W=z*dx-x*dz-v;
  if(U>3.5&&U<6.65&&Math.abs(W-33.86)<6.65-U&&y>15.9&&y<21)steep.push([U,W,y]);
  if(Math.abs(U-6.78)<.23&&Math.abs(W-33.86)<.3&&y>20.9&&y<24)tip.push(y);
  if(Math.abs(U-.1)<.47&&W>33.65&&W<34.15&&y>15.5)gable.push(y);
  if(U>7.5&&U<15&&W>.6&&W<5.2){
    const [r,g,blue]=[0,1,2].map(j=>data[36+(6+j)*size+k]);
    if(r<=1.3*g||r<=1.3*blue)continue;
    const intercept=y-.843*W;
    if(intercept>11.25&&intercept<11.85)wing[0].push(intercept);
    if(intercept>11.85&&intercept<12.55)wing[1].push(intercept);
    if(intercept>17.2&&intercept<17.95)wing[2].push(intercept);
  }
}
const bucket=new BucketBuilder(),grid=new SpatialCollisionGrid(),before=structuredClone(b);
buildLoD3Buildings([b],dem,mats,bucket,grid,survey);
assert.deepEqual(b,before);
const tris=[],V=THREE.Vector3;
for(const q of bucket.buckets.values()){
  assert.ok(q.pos.every(Number.isFinite));
  for(let k=0;k<q.idx.length;k+=3){
    const t=[0,1,2].map(j=>new V().fromArray(q.pos,3*q.idx[k+j]));
    if(t.some(p=>p.y>base+12.1))tris.push(t);
  }
}
const roof=(U,W)=>{
  const x=(U+u)*dx-(W+v)*dz,z=(U+u)*dz+(W+v)*dx;
  assert.ok(grid.contains(x,z));
  const ray=new THREE.Ray(new V(x,base+30,z),new V(0,-1,0));
  return Math.max(...tris.map(t=>(ray.intersectTriangle(...t,false,new V())?.y??-Infinity)-base));
};
const close=(a,b,tol)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b);
const percentile=(a,p)=>[...a].sort((a,b)=>a-b)[Math.floor(p*a.length)];
assert.ok(steep.length>=50&&tip.length>=14&&gable.length>=8);
const p90=percentile(steep.map(([u,v,y])=>Math.abs(roof(u,v)-y)),.9);
assert.ok(p90<.14,p90);
const pinnacle=roof(6.78,33.86);
close(pinnacle,22.75,.01);
close(pinnacle,percentile(tip,.85),.25);
close(roof(.12,33.86),Math.max(...gable),.18);
close(roof(.29,29.4),14.12,.25);
close(roof(10,33.87),16.5,.4);
assert.ok(tris.flat().every(p=>p.y<=base+pinnacle+.001));
// Repeated roof layers near the wing are not a reason to raise it.
assert.ok(wing[0].length>520&&wing[1].length>870&&wing[2].length>195);
const planes=wing.map(t=>percentile(t,.5));
close(planes[1]-planes[0],.55,.09);
close(planes[2]-planes[1],5.5,.13);
for(const V of [1,2,3,4,5])close(roof(12,V),planes[1]+.843*V,.26);
console.log('RS_3111',{steep:steep.length,p90,pinnacle,planes});
