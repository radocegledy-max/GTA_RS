import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),b=models.find(x=>x.i===2198);
const before=structuredClone(b.p),dem=new DemField(read('rimavska-sobota-dem'));
useMeasuredHeights(models,read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates'));
assert.deepEqual(b.p,before);
const [ox,oz]=b.p[5],[a,c]=b.p[6],L=Math.hypot(a-ox,c-oz),dx=(a-ox)/L,dz=(c-oz)/L;
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const base=b.yg+.14;
const point=([x,h,z])=>new THREE.Vector3((x-ox)*dx+(z-oz)*dz,h-base,(z-oz)*dx-(x-ox)*dz);
const surfaces=[];
function gather(key,vertices,indices){
  const p=vertices.map(point);
  for(let i=0;i<indices.length;i+=3){
    const t=indices.slice(i,i+3).map(j=>p[j]);
    assert.ok(t.every(q=>q.toArray().every(Number.isFinite)));
    surfaces.push([key,new THREE.Triangle(...t)]);
  }
}
const builder={addQuad:(key,a,b,c,d)=>gather(key,[a,b,c,d],[0,1,2,0,2,3]),
  addTri:(key,a,b,c)=>gather(key,[a,b,c],[0,1,2]),
  addPanel:(key,p,uv,indices)=>gather(key,p,indices)};
buildLoD3Buildings([b],dem,mats,builder,{addPolygon(){}});
function hit(x,z){
  const ray=new THREE.Ray(new THREE.Vector3(x,25,z),new THREE.Vector3(0,-1,0));
  const result=[];
  for(const [k,{a,b,c}] of surfaces){
    const p=ray.intersectTriangle(a,b,c,false,new THREE.Vector3());
    if(p)result.push([k,p.y]);
  }
  return result.sort((a,b)=>b[1]-a[1]);
}
assert.ok(Math.abs(b.surveyRidge-10.70)<.02);
for(const [x,z,top] of [[31.24,-1.92,12.12],[33.72,-1.94,12.40]]){
  for(const u of [x-.28,x+.28])for(const v of [z-.62,z+.62]){
    const column=hit(u,v);
    const roof=column.find(([key])=>key==='rs_roofFlatWhite');
    assert.ok(roof&&roof[1]>10.10&&roof[1]<10.20);
    const body=column.filter(([key])=>key==='plasterClean').map(([,h])=>h);
    assert.ok(body.some(h=>Math.abs(h-9.98)<.001));
    assert.ok(body.some(h=>Math.abs(h-top+.12)<.001));
    assert.equal(column[0][0],'anthraciteMetal');
    assert.ok(Math.abs(column[0][1]-top)<.001);
  }
  for(const u of [x-.462,x+.462])assert.equal(hit(u,z)[0][0],'rs_roofFlatWhite');
}
console.log('Pošta 1 · two low-wing stacks, eight corners supported on sloping roof');

// Edge 5, two rows of sixteen modules under the tower. Intersect the
// finished building to catch duplicate opaque walls and any misalignment
// between the newly surveyed rows and the floor on the roof.
const [bx,bz]=read('rs-wall-alignment').registration.bias;
const cloud=[];
for(const tile of ['-6_-1','-6_0']){
  const data=gunzipSync(readFileSync(new URL('../public/scan-tiles/t_'+tile+'.srf.gz',import.meta.url)));
  assert.equal(data.toString('ascii',0,4),'SRF1');
  const size=data.readUInt32LE(4);
  const [X,Y,Z]=[0,1,2].map(j=>{
    const lo=data.readFloatLE(8+j*4),step=data.readFloatLE(20+j*4)/65535;
    let val=0;
    return k=>lo+((val=(val+data.readUInt16LE(36+2*(j*size+k)))&65535)*step);
  });
  for(let i=0;i<size;i++){
    const p=point([X(i)-bx,Y(i),Z(i)-bz]);
    if(p.z>-.8&&p.z<.45&&p.y>3.4&&p.y<11.52)cloud.push(p);
  }
}
function front(u,h,material,v){
  const ray=new THREE.Ray(new THREE.Vector3(u,h,1.3),new THREE.Vector3(0,0,-1));
  let nearest=-2,key;
  for(const [k,{a,b,c}] of surfaces){
    const p=ray.intersectTriangle(a,b,c,false,new THREE.Vector3());
    if(p&&p.z>nearest){nearest=p.z;key=k;}
  }
  assert.equal(key,material,[u,h,key,nearest]);
  assert.ok(Math.abs(nearest-v)<.004,[u,h,nearest,v]);
}
function moduleAt(i){
  const u=24.63-i*25.01/21;
  return point([-450.385+.757634*u-.65268*37.5,base,37.473-.65268*u-.757634*37.5]);
}
let checks=0;
const median=q=>q.map(p=>p.z).sort((a,b)=>a-b)[q.length>>1];
for(let i=0;i<16;i++){
  const m=moduleAt(i+.5),panel=i%5===0;
  for(const [y,d] of [[6.37,.174],[9.44,.16]]){
    front(m.x,y,panel?'plasterClean':'sashPane',m.z-(panel?.11:d));
    const set=cloud.filter(p=>Math.abs(p.x-m.x)<.38&&Math.abs(p.y-y)<.6);
    assert.ok(set.length>=4&&Math.abs(median(set)-m.z+(panel?.11:d))<.17,[i,y,set.length,median(set)]);
    checks+=set.length;
  }
  front(m.x,8.1,'plasterClean',m.z);
  if(!i)continue;
  const fin=moduleAt(i);
  front(fin.x,8.1,'plasterClean',fin.z+.343);
  front(fin.x,11.1,'plasterClean',fin.z+.289);
  const tips=cloud.filter(p=>Math.abs(p.x-fin.x)<.18&&p.y>7.36&&p.y<8.52);
  assert.ok(tips.length>=13&&Math.abs(Math.max(...tips.map(p=>p.z))-fin.z-.343)<.13);
  checks+=tips.length;
}
const post=cloud.filter(p=>Math.abs(p.x-12.59)<.18&&p.y>3.5&&p.z>.07);
assert.ok(post.length>=40&&Math.abs(median(post)-.16)<.04);
for(const y of [4.6,6.52,8.06,9.75])front(12.59,y,'plasterClean',.255);
front(12.59,11.23,'plasterClean',.265);
for(const u of [6.24,12.2])front(u,6.16,'plasterClean',.06);
console.log('Pošta 1 · 32 rear modules, 15 fins, SRF1 returns',checks,post.length);
