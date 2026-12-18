import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial,Ray,Vector3} from 'three';
import model from '../src/data/bakulinyho67.json' with {type:'json'};
import {bakulinyho67} from '../src/engine/bakulinyho67.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
const b=models.find(q=>q.i===3023),base=b.yg+.14,p=structuredClone(b.p);
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
assert.deepEqual(p,b.p);
assert.equal(b.h,5.8);
assert.equal(b.surveyRidge,9.3356);
assert.equal(model.cells,4072);
assert.deepEqual(model.runs,[44]);
const rings=[],roof=[],faces=[],caps=[];
const tri=(key,...v)=>{
  assert.ok(v.flat().every(Number.isFinite));
  faces.push([key,v.map(p=>new Vector3(...p))]);
};
let windows=0;
const builder={
  addPanel(){},
  addTri(k,a,c,d){
    if(/^(rs_)?roof/.test(k))roof.push([a,c,d]);
    tri(k,a,c,d);
  },
  addQuad(k,a,c,d,e){
    tri(k,a,c,d);tri(k,a,d,e);
    if(k==='winGlassModern' && a[1]-base>5.5)windows++;
    if(k==='plasterClean' && [a,c,d,e].every(q=>Math.abs(q[1]-base-10.41)<1e-5))caps.push([a,c,d,e]);
  }
};
for(const edit of [{i:3022},{h:6.1},{p:p.map(([x,z])=>[x-.3,z])},{sectionWindows:{}}])
  assert.equal(bakulinyho67({...b,...edit},1,builder,base,[]),false);
assert.equal(faces.length,0);
buildLoD3Buildings([b],dem,mats,builder,{addPolygon(q){rings.push(q);}});
assert.deepEqual(rings,[p]);
assert.equal(roof.length,model.t.length);
assert.equal(windows,4);
assert.equal(caps.length,1);
for(const [x,,z] of caps[0])assert.ok(Math.hypot(x-309.99,z-32.72)<.25);
const area=ring=>Math.abs(ring.reduce((r,[x,z],i)=>{
  const [a,c]=ring[(i+1)%ring.length];return r+x*c-a*z;
},0))*.5;
const total=roof.reduce((r,tri)=>r+area(tri.map(([x,,z])=>[x,z])),0);
assert.ok(Math.abs(total-area(p))<.0001);
assert.ok(Math.abs(Math.max(...roof.flat().map(q=>q[1]))-base-model.crest)<.00001);
for(const [j,centre,top] of [[1,2.92,7.65],[4,2.54,7.82]]){
  const [x,z]=p[j],[a,c]=p[j+1];
  const tangent=new Vector3(a-x,0,c-z).normalize(),n=new Vector3(-tangent.z,0,tangent.x);
  const hit=(u,h)=>{
    const origin=new Vector3(x,base+h,z).addScaledVector(tangent,u).addScaledVector(n,1);
    const ray=new Ray(origin,n.clone().negate()),target=new Vector3(),hits=[];
    for(const [key,[A,B,C]] of faces){
      if(ray.intersectTriangle(A,B,C,false,target))hits.push([key,1-target.distanceTo(origin)]);
    }
    return hits.sort((a,b)=>b[1]-a[1])[0];
  };
  for(const u of [centre-.48,centre+.48])for(const h of [5.77,6.21]){
    const [key,d]=hit(u,h);
    assert.equal(key,'winGlassModern');
    assert.ok(Math.abs(d+.148)<1e-5);
  }
  assert.equal(hit(centre,6.21)[0],'plasterClean');
  assert.equal(hit(centre,top-.24)[0],'plasterClean');
}
console.log({roof:roof.length,windows,area:total,samples:model.cells,before:model.before,after:model.after});
