import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareSmallRoofs49,renderSmallRoofs49} from '../src/engine/smallRoofs49.js';

const heights={1031:[3.94,7.53],1339:[3.50,4.78],1863:[3.29,4.25],1899:[2.95,5.25],2835:[2.73,4.93],2902:[3.21,5.96],4980:[4.43,7.58]};
const models=JSON.parse(readFileSync(new URL('../public/data/rs-buildings-3d.json',import.meta.url)));
const original=structuredClone(models);
prepareSmallRoofs49(models);
const first=structuredClone(models);
prepareSmallRoofs49(models);
assert.deepEqual(models,first);
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length]; return a+x*v-z*u;
},0))*.5;
let sections=0,hips=0;
for(const [i,b] of models.entries()){
  const old=original[i];
  if(!heights[b.i]){
    assert.deepEqual(b,old);
    assert.equal(renderSmallRoofs49(b),false);
    continue;
  }
  for(const key of ['p','f','c','yg','y0','zbgis'])assert.deepEqual(b[key],old[key]);
  const [eave,peak]=heights[b.i];
  assert.equal(b.estimate.source,'scan');
  assert.equal(b.estimate.h,eave);
  assert.equal(b.h,eave);
  assert.equal(b.surveyRidge,peak);
  assert(Math.abs(b.rise+eave-peak)<1e-6);
  if([1863,4980].includes(b.i)){
    assert.equal(b.rf.m,'mansard');
    assert.equal(renderSmallRoofs49(b),false);
    assert.deepEqual(b.rf.e,b.p);
    const ring=b.rf.k[0][0];
    assert.equal(ring.length,4);
    assert(area(ring)>0 && area(ring)<area(b.p)*.12);
    hips++;
    continue;
  }
  const base=b.yg+.14;
  let total=0,max=-Infinity;
  const builder={addTri(key,a,c,d,u,v,w,n){
    assert([a,c,d,u,v,w,n].flat().every(Number.isFinite));
    assert(Math.abs(Math.hypot(...n)-1)<1e-6);
    if(key!=='roofSlate')return;
    total+=area([a,c,d].map(([x,,z])=>[x,z]));
    max=Math.max(max,a[1]-base,c[1]-base,d[1]-base);
  }};
  assert(renderSmallRoofs49(b,builder,base+b.h,'roofSlate',[1,1,1]));
  assert(Math.abs(total-area(b.p))<1e-5,b.i+' roof does not cover footprint');
  assert(Math.abs(max-peak)<1e-5,b.i+' ridge');
  sections++;
}
assert.equal(hips,2);
assert.equal(sections,5);
console.log('small roofs 49:',{sections,hips});
