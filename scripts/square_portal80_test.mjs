import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),b=models.find(x=>x.i===2020);
const before=structuredClone(b.p),dem=new DemField(read('rimavska-sobota-dem'));
useMeasuredHeights(models,read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates'));
assert.deepEqual(b.p,before);
const [ox,oz]=b.p[0],[a,c]=b.p[1],L=Math.hypot(a-ox,c-oz),dx=(a-ox)/L,dz=(c-oz)/L;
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
const outlines=[];
buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){outlines.push(p);}});
assert.deepEqual(outlines[0],before);assert.equal(outlines.length,2);
function hit(x,z){
  const ray=new THREE.Ray(new THREE.Vector3(x,25,z),new THREE.Vector3(0,-1,0));
  const result=[];
  for(const [k,{a,b,c}] of surfaces){
    const p=ray.intersectTriangle(a,b,c,false,new THREE.Vector3());
    if(p)result.push([k,p.y]);
  }
  return result.sort((a,b)=>b[1]-a[1]);
}
const windows=surfaces.filter(([key,{a,b,c}])=>key==='sashPane'&&[a,b,c].every(v=>v.x>0&&v.x<L&&v.z>-.56));
assert.equal(windows.length,4);
for(const [x,w,depth,bottom,top] of [[1.24,1.4,.35,.538,3.49],[1.21,.89,.395,5.46,7.29]]){
  const vs=windows.flatMap(([,t])=>[t.a,t.b,t.c]).filter(p=>Math.abs(p.z+depth)<.001);
  assert.equal(vs.length,6);
  assert.ok(Math.abs(Math.min(...vs.map(v=>v.x))-x+w/2)<.001);
  assert.ok(Math.abs(Math.max(...vs.map(v=>v.x))-x-w/2)<.001);
  assert.ok(Math.abs(Math.min(...vs.map(v=>v.y))-bottom)<.005);
  assert.ok(Math.abs(Math.max(...vs.map(v=>v.y))-top)<.001);
}
const ground=dem.surfaceAt(ox+1.24*dx,oz+1.24*dz)-base;
for(const [z,y] of [[.5,.16],[.24,.32],[.021,.48]]){
  const foot=hit(1.34,z).find(([,h])=>h<.8);
  assert.ok(foot&&Math.abs(foot[1]-ground-y)<.001);
}
console.log('Hlavné námestie 16A · two centred arches on the bevel and raised entrance');
