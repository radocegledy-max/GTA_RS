import {checkPostCollisions} from './post_collisions77.mjs';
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
const [ox,oz]=b.p[1],[a,c]=b.p[2],L=Math.hypot(a-ox,c-oz),dx=(a-ox)/L,dz=(c-oz)/L;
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
const colours=[];
const builder={addQuad:(key,a,b,c,d,t1,t2,t3,t4,n,tint)=>{
    gather(key,[a,b,c,d],[0,1,2,0,2,3]);
    const q=[a,b,c,d].map(point);
    if(key==='plasterClean'&&q.every(v=>Math.abs(v.z-2.025)<.001)&&q.some(v=>Math.abs(v.y-7)<.001))
      colours.push(tint);
  },
  addTri:(key,a,b,c)=>gather(key,[a,b,c],[0,1,2]),
  addPanel:(key,p,uv,indices)=>gather(key,p,indices)};
const outlines=[];
buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){outlines.push(p);}});
checkPostCollisions(b,outlines);
function hit(x,z){
  const ray=new THREE.Ray(new THREE.Vector3(x,25,z),new THREE.Vector3(0,-1,0));
  const result=[];
  for(const [k,{a,b,c}] of surfaces){
    const p=ray.intersectTriangle(a,b,c,false,new THREE.Vector3());
    if(p)result.push([k,p.y]);
  }
  return result.sort((a,b)=>b[1]-a[1]);
}
function front(x,y,key,d){
  const origin=new THREE.Vector3(x,y,3.8);
  const ray=new THREE.Ray(origin,new THREE.Vector3(0,0,-1));
  let nearest=-2,material;
  for(const [k,{a,b,c}] of surfaces){
    const p=ray.intersectTriangle(a,b,c,false,new THREE.Vector3());
    if(p&&p.z>nearest){nearest=p.z;material=k;}
  }
  assert.equal(material,key);
  assert.ok(Math.abs(nearest-d)<1e-4, x+','+y+': '+nearest+' vs '+d);
}
for(let j=0;j<12;j++){
  const x=12.28+(j+.5)*(30.06-12.28)/12;
  front(x,3.19,'sashPane',-.266);
  front(x,2.45,'plasterClean',0);
  front(x,4.14,'plasterClean',.065);
}
for(const x of [6.62,7.44,8.36,9.12,9.72,10.64,11.36])front(x,1.9,'sashPane',-1.04);
front(7.5,3.24,'plasterClean',2.328);
front(10.3,3.24,'plasterClean',2.345);
for(const x of [6.04,12.23]){
  front(x,5.6,'plasterClean',2.025);
  assert.ok(Math.abs(hit(x,1.889)[0][1]-7)<.001);
}
assert.deepEqual(colours,[[.279,.205,.162],[.342,.231,.165]]);
for(const u of [6.53,7.23,11.07,11.69]){
  front(u,4.341+.241*(u-6.04)/6.19,'pavilionRoof',1.911);
  front(u,4.694-.426*(u-6.04)/6.19,'pavilionRoof',1.939);
  front(u,4.51,'plasterClean',.065);
}
for(const [v,y] of [[.15,.29],[1.61,.29],[1.75,.18],[2.04,.07]]){
  const top=hit(9.05,v).find(([key,h])=>h<1);
  assert.ok(top&&Math.abs(top[1]-y)<1e-4);
  const [x,z]=b.p[1];
  assert.ok(top[1]+base>dem.surfaceAt(x+9.05*dx-v*dz,z+9.05*dz+v*dx)+.05);
}
console.log('Pošta 1 · 12 clerestory bays, recessed doors, landing, two treads and solid posts');
