// Run with node scripts/roofs_test.mjs, after scripts/roofs_survey.py.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { buildLoD3Buildings } from '../src/engine/buildings3d.js';
import { DemField } from '../src/engine/dem.js';
import { roofSurvey } from '../src/engine/roofSurvey.js';

const read = name => JSON.parse(fs.readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const dem = new DemField(read('rimavska-sobota-dem'));
const models = read('rs-buildings-3d');
const measurements = read('rs-roof-survey');
const mats = {};
for (const b of models) if (b.r) mats[b.r] ??= new THREE.MeshStandardMaterial();
const grid = {addPolygon(){},addOrientedBox(){}};
let hits = 0, faces = 0;
for (const model of models) {
  let seen = false;
  function check(k,uv,tint) {
    if (!k.startsWith('rs_roof')) return;
    assert.ok(uv.flat().every(Number.isFinite));
    assert.deepEqual(tint,measurements[model.i].slice(1));
    assert.ok(mats[k].vertexColors && !mats[model.r].vertexColors);
    seen = true;
    faces++;
  }
  const builder = {
    addTri(k,a,b,c,u,v,w,n,t) {check(k,[u,v,w],t);},
    addQuad(k,a,b,c,d,u,v,w,q,n,t) {check(k,[u,v,w,q],t);},
  };
  buildLoD3Buildings([{...model,s:null}],dem,mats,builder,grid,null);
  // Ortho and street LiDAR show two barriers and open ground on 1094/312.C.
  if(model.i===5684){
    assert.ok(measurements[model.i]);
    assert.equal(seen,false);
  }else assert.equal(seen,!!roofSurvey[model.i],model.i);
  if (seen) hits++;
}
assert.equal(hits+1,Object.keys(measurements).length);
assert.ok(hits>0);
console.log({models:models.length,surveyedRoofs:hits,surveyedFaces:faces});
