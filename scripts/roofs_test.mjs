import {openSite102} from '../src/engine/openSites102.js';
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
let hits = 0, faces = 0, sites = 0;
for (const model of models) {
  let seen = false;
  const wash=[];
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
    addQuad(k,a,b,c,d,u,v,w,q,n,t) {
      check(k,[u,v,w,q],t);
      if(model.i===4233 && k==='roofFlatWhite')wash.push([a,b,c,d]);
    },
  };
  buildLoD3Buildings([{...model,s:null}],dem,mats,builder,grid,null);
  // Ortho and street LiDAR show two barriers and open ground on 1094/312.C.
  // Kúpeľná 2776 is an open car park with a grass verge.
  if(openSite102(model)){
    assert.equal(seen,false,model.i+' open ground');
    if(measurements[model.i])sites++;
  }else if(model.i===5684||model.i===2776){
    assert.ok(measurements[model.i]);
    assert.equal(seen,false);
  }else if(model.i===4233){
    // Separate measured canopy replaces the opaque building. Confirm
    // both levels of the deck, plus the four upright return faces.
    assert.ok(measurements[model.i]);
    assert.equal(seen,false);
    assert.equal(wash.length,6);
    const ys=wash.flat().map(p=>p[1]-model.yg-.14-(model.h-5.13));
    assert.ok(Math.abs(Math.max(...ys)-4)<.001);
    assert.ok(Math.abs(Math.min(...ys)-3.20)<.001);
  }else assert.equal(seen,!!roofSurvey[model.i],model.i);
  if (seen) hits++;
}
assert.equal(hits+3+sites,Object.keys(measurements).length);
assert.ok(hits>0);
console.log({models:models.length,surveyedRoofs:hits,surveyedFaces:faces});
