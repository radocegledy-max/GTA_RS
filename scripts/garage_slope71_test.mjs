import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareLocalGates70,garageSide53} from '../src/engine/garageDetails53.js';
import {wallCamera} from '../src/engine/wallComparison.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
import frames from '../src/data/wall-reviews.json' with {type:'json'};
import {Vector3} from 'three';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),raw=structuredClone(models);
const dem=new DemField(read('rimavska-sobota-dem'));
useMeasuredHeights(models,read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates'));
import {renderGarageSurvey} from '../src/engine/garageSurvey.js';
const source=raw.find(b=>b.i===2057),b=models.find(b=>b.i===2057);
assert.equal(b.surveyRidge,3.91);
assert.deepEqual(b.p,source.p);
assert.equal(b.rf.m,'shed');
const sides=[],roof=[];
const builder={addQuad:(k,...pts)=>sides.push([k,...pts.slice(0,4)]),
  addTri:(k,...pts)=>roof.push(...pts.slice(0,3))};
assert.ok(renderGarageSurvey(b,b.h,builder,b.r));
assert.equal(roof.length,12);
assert.equal(sides.length,6);
assert.equal(Math.max(...roof.map(v=>v[1])),3.91);
const before=structuredClone(b);
prepareLocalGates70([b]);
assert.deepEqual(b,before);
for(const patch of [{c:'house'},{west:true},{h:5},{f:[1]},{p:source.p.slice(1)}]){
  const other={...source,...patch};
  prepareLocalGates70([other]);
  assert.equal(other.garageSlope,undefined);
}
// Image coordinates of the visible lintel and high side light on independent crops.
for(const [i,targets] of [[0,[[1.485,1.75,.29,.83]]],[5,[[6.635,1.835,.56,.67],[7.925,1.835,.77,.67]]]]){
  const n=sides.length;
  garageSide53(b,i,builder,b.yg+.14);
  assert.ok(sides.length>n);
  const {camera}=wallCamera(source,i,frames['2057_'+i]);
  const [x,z]=b.p[i],[u,v]=b.p[(i+1)%b.p.length],len=Math.hypot(u-x,v-z);
  for(const [a,y,s,t] of targets){
    const p=new Vector3(x+(u-x)*a/len,b.yg+.14+y,z+(v-z)*a/len).project(camera);
    assert.ok(Math.abs((p.x+1)/2-s)<.045&&Math.abs((1-p.y)/2-t)<.045);
  }
}
