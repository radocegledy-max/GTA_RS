import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {povstaniaRoof59} from '../src/engine/povstania59.js';

const read=file=>readFileSync(new URL('../public/'+file,import.meta.url));
const json=n=>JSON.parse(read('data/'+n+'.json'));
const models=json('rs-buildings-3d'),dem=new DemField(json('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const atlas=json('rs-scan-facades');
useMeasuredHeights(models,json('rs-bu'),atlas.facades,json('rs-height-estimates'));
const b=models.find(q=>q.i===4739),base=b.yg+.14;
assert.equal(b.h,7.48);
const expected=new Set(),control=[];
const signature=(m,p)=>m+p.flat().map(n=>n.toFixed(5)).join(',');
assert.equal(povstaniaRoof59(b,{addQuad(m,a,c,d,e){
  const ring=[a,c,d,e];
  expected.add(signature(m,ring));
  if(m==='roofFlatWhite' && ring.every(q=>q[1]===a[1]))control.push(ring);
}},base+b.h),true);
assert.equal(expected.size,24);
const caps=control.filter((_,i)=>!(i%2));
assert.deepEqual(caps.map(q=>+(q[0][1]-base).toFixed(2)),[10.43,10.04]);
for(const mod of [{h:7.51},{p:b.p.toReversed()},{rf:{m:'hip'}},{zbgis:true},{i:4738}]){
  assert.equal(povstaniaRoof59({...b,...mod},{},base+b.h),false);
}
// Independently decode the registered wall returns against the emitted
// planes, counting the transverse and longitudinal faces separately.
const [bx,bz]=json('rs-wall-alignment').registration.bias;
const data=gunzipSync(read('scan-tiles/t_-2_-3.srf.gz'));
assert.equal(data.toString('ascii',0,4),'SRF1');
const size=data.readUInt32LE(4);
const axes=[0,1,2].map(j=>{
  const origin=data.readFloatLE(8+j*4),f=data.readFloatLE(20+j*4)/65535;
  let v=0;
  return i=>{
    v=(v+data.readUInt16LE(36+2*(j*size+i)))&65535;
    return origin+v*f;
  };
});
const segments=[[0,1,2],[1,1,2],[1,0,1]].map(([index,a,c])=>{
  const [x,y,z]=caps[index][a],[u,,v]=caps[index][c],len=Math.hypot(u-x,v-z);
  return {x,y,z,len,tx:(u-x)/len,tz:(v-z)/len,near:0,top:0};
});
for(let i=0;i<size;i++){
  const [x,y,z]=axes.map(decode=>decode(i));
  for(const f of segments){
    if(y<f.y-1.15 || y>f.y+.1)continue;
    const dx=x-bx-f.x,dz=z-bz-f.z,u=dx*f.tx+dz*f.tz;
    if(u<-.06||u>f.len+.06||Math.abs(dx*f.tz-dz*f.tx)>.24)continue;
    f.near++;
    if(y>f.y-.16)f.top++;
  }
}
assert.ok(segments[0].near>=27 && segments[1].near>=150 && segments[2].near>=32);
assert.ok(segments.every(f=>f.top>=2));
let collision=0,deck=0;
buildLoD3Buildings([b],dem,mats,{
  addQuad(m,a,c,d,e){expected.delete(signature(m,[a,c,d,e]));},
  addTri(m,a){if(Math.abs(a[1]-base-b.h-.08)<.001)deck++;},
  addPanel(){},
},{addPolygon(p){assert.deepEqual(p,b.p);collision++;}},atlas);
assert.equal(expected.size,0);
assert.equal(collision,1);
assert.ok(deck>=7);
console.log({roomTops:caps.map(q=>+(q[0][1]-base).toFixed(2)),support:segments.map(f=>[f.near,f.top])});
