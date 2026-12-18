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
