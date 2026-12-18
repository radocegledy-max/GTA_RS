import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import earcut, {deviation} from 'earcut';
import {prepareGarageRoofs} from '../src/engine/garageRoofs.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const models=read('rs-buildings-3d');
const byId=id=>models.find(b=>b.i===id);
const footprints=new Map(models.map(b=>[b.i,JSON.stringify(b.p)]));
const near=(x,y)=>Math.abs(x-y)<1e-6;
const protectedModel={...byId(4433),zbgis:{h:3.58}};
const duplicateSurvey=JSON.stringify(byId(1914));
const untouched=JSON.stringify(protectedModel);
prepareGarageRoofs([...models,protectedModel]);
assert.equal(JSON.stringify(byId(1914)),duplicateSurvey);
assert.equal(JSON.stringify(protectedModel),untouched);
const updated=models.filter(b=>b.estimate?.source==='scan');
assert.equal(updated.length,144);
const before=JSON.stringify(updated);
prepareGarageRoofs(updated);
assert.equal(JSON.stringify(updated),before);
let ridges=0;
for(const b of updated){
  assert.equal(footprints.get(b.i),JSON.stringify(b.p));
  assert.equal(b.estimate.h,b.h);
  assert.ok(b.h>=1.8 && b.h<8);
  if(b.rf.m==='flat') continue;
  const ring=b.rf.k[0][0];
  const vertices=[...b.p,...ring].flat(),holes=[b.p.length];
  const indices=earcut(vertices,holes,2);
  assert.ok(deviation(vertices,holes,2,indices)<1e-8,b.i+' roof triangulation');
  assert.equal(indices.length,3*(b.p.length+ring.length));
  assert.ok(b.rise>0 && near(b.h+b.rise,b.surveyRidge));
  ridges++;
}
assert.equal(ridges,27);
// Four distinct parcels retain a shared ridge.
for(const i of [2949,2978,2995,2971]){
  const b=byId(i);
  assert.ok(near(b.yg+.14+b.surveyRidge,4.03));
}
// Vary the local terrain without moving the measured roof or tree peaks.
for(const i of [2241,2268]){
  const b=byId(i);
  b.yg=-.83;
  prepareGarageRoofs([b]);
  assert.ok(near(b.yg+.14+b.h+.08,1.82));
}
console.log({flat:updated.length-ridges,ridges});
