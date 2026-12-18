import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),b=models.find(x=>x.i===4542);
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
let footprint=0;
buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){assert.deepEqual(p,before);footprint++;}});
assert.equal(footprint,1);
function hit(x,z){
  const ray=new THREE.Ray(new THREE.Vector3(x,25,z),new THREE.Vector3(0,-1,0));
  const result=[];
  for(const [k,{a,b,c}] of surfaces){
    const p=ray.intersectTriangle(a,b,c,false,new THREE.Vector3());
    if(p)result.push([k,p.y]);
  }
  return result.sort((a,b)=>b[1]-a[1]);
}
assert.ok(b.tomasikova);
assert.equal(b.h,10.32);
assert.equal(b.surveyRidge,14.44);
const angle=43*Math.PI/180, ct=Math.cos(angle),st=Math.sin(angle);
function column(x,z){return hit(7.84+x*ct+z*st,-3.15-x*st+z*ct);}
function top(x,z,material,height){
  const [key,y]=column(x,z)[0];
  assert.equal(key,material);
  assert.ok(Math.abs(y-height)<1e-5);
}
const roof='rs_roofTerra', metal='anthraciteMetal';
const vertices=key=>surfaces.filter(([k])=>k===key).flatMap(([,t])=>[t.a,t.b,t.c]);
assert.ok(Math.abs(Math.max(...vertices(roof).map(v=>v.y))-14.44)<1e-5);
assert.ok(Math.abs(Math.max(...vertices(metal).map(v=>v.y))-14.72)<1e-5);
assert.equal(surfaces.filter(([k,t])=>k===metal&&t.a.y>13.6).length,24);
for(const x of [-.68,.51])for(const z of [-.45,.03]){
  const hits=column(x,z);
  const tiles=hits.find(([k])=>k===roof);
  assert.ok(tiles && tiles[1]>11.92 && tiles[1]<13.69);
  const masonry=hits.filter(([k])=>k==='plasterClean').map(([,h])=>h);
  assert.ok(masonry.some(h=>Math.abs(h-11.92)<1e-5));
  assert.ok(masonry.some(h=>Math.abs(h-13.69)<1e-5));
}
top(-.68,-.08,metal,14.17);
top(0,-.08,metal,14.17);
top(.49,-.08,metal,14.72);
for(const [x,z] of [[-.85,0],[.8,0],[0,.18],[0,-.58]])assert.equal(column(x,z)[0][0],roof);
console.log('Tomášikova 396/1 · corner stack on 4 supported corners, ridge 14.44 m, outlet 14.72 m');
