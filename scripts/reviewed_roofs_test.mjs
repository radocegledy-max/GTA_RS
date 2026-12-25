// Run with node scripts/reviewed_roofs_test.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {addMinorStructures} from '../src/engine/minorStructures.js';
import {prepareReviewedRoofs} from '../src/engine/reviewedRoofs.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const dem=new DemField(read('rimavska-sobota-dem'));
const osm=read('rimavska-sobota-osm').buildings, models=read('rs-buildings-3d');
const minor=[];
addMinorStructures(minor,osm,dem);
const before=structuredClone(minor);
addMinorStructures(minor,osm,dem);
assert.deepEqual(minor,before);
assert.equal(minor.length,82);
const ids=new Set(minor.map(b=>b.i));
addOutbuildings(models,osm,dem);
const materials=new Map(models.map(b=>[b.i,b.r]));
const plans=new Map(models.map(b=>[b.i,structuredClone(b.p)]));
useMeasuredHeights(models,read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates'));
const reviewed=models.filter(b=>b.reviewedEave!=null);
const once=structuredClone(reviewed);
prepareReviewedRoofs(reviewed);
assert.deepEqual(once,reviewed);
assert.equal(reviewed.length,33);
assert.equal(models.filter(b=>ids.has(b.i)).length,82);
const protectedRows=[{i:2203,zbgis:true},{i:4053,square:true},{i:3667,ho:[[]]}];
const saved=structuredClone(protectedRows);
prepareReviewedRoofs(protectedRows);
assert.deepEqual(protectedRows,saved);

const upper={
  4648:14.14,1145:10.76,2022:16.92,2383:12.99,
  941:11.05,1605:31.3,2157:20.3,3195:6.90,3209:7.15,1220:7.54,
  1229:7.31,1409:18.05,1593:5.06,2198:20.19,2203:21.08,2354:20.13,
  2414:12.58,2570:9.51,2799:14.75,2596:7.85,2795:18.68,2800:6.91,3118:13.19,
  // 3667 (v54): lift room 28.1–28.2 m above datum in the airborne scan, street base lowered to 2.59 m.
  3667:25.56,4053:9.27,4885:23.7,4926:15.45,5560:8.65
};
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const check=(x,y,id)=>assert.ok(Math.abs(x-y)<1e-5,id+' '+x+' vs '+y);
let faces=0;
for(const b of models.filter(b=>ids.has(b.i)||b.reviewedEave!=null)){
  const id=b.i;
  if(id===2383){
    assert.deepEqual(plans.get(id),b.source4620);
    for(const i of [0,1,2,3,6,7])assert.deepEqual(plans.get(id)[i],b.p[i]);
    for(const i of [4,5]){
      const [x,z]=b.p[i];
      check((x+384.1)*.65079137+(z-76.4)*.7592566,36.85,id);
    }
    check(b.h+.42,8.48,id);
  }else if(id===2800){
    assert.deepEqual(plans.get(id),b.source2043);
    check(b.h,4.4,id);
    check(b.surveyRidge,6.57,id);
  }else assert.deepEqual(plans.get(id),b.p);
  assert.equal(materials.get(id),b.r,id);
  let equipment=false,structure=-Infinity;
  let min=Infinity,top=-Infinity,ceiling=Infinity,collisions=0;
  const point=p=>{
    assert.ok(p.every(Number.isFinite),id);
    min=Math.min(min,p[1]);
    top=Math.max(top,p[1]);
    if(!equipment)structure=Math.max(structure,p[1]);
  };
  buildLoD3Buildings([{...b,s:null}],dem,mats,{
    antennaPass(active){equipment=active;},
    addPanel(k,p){p.forEach(point);faces++},
    addQuad(k,...p){p.slice(0,4).forEach(point);faces++},
    addTri(k,...p){p.slice(0,3).forEach(point);faces++}
  },{
    addPolygon(){collisions++},addOrientedBox(){},
    addCeiling(p,y){ceiling=Math.min(ceiling,y)}
  },null);
  const base=b.yg+.14;
  check(top-base,upper[id]??b.surveyRidge??b.h+(b.c==='garage'?.08:.42),id);
  if(id===2383)check(structure-base,10.16,id);
  if(id===2795)check(structure-base,18.2,id);
  if(id===2800){
    check(structure-base,6.57,id);
    check(ceiling-base,3.72,id);
    assert.equal(collisions,7);
  }
  if(id===2198)check(structure-base,18.17,id);
  if(id===3209){
    assert.equal(collisions,0);
    check(min-base,4.3,id);
    check(min,ceiling,id);
  }else{
    assert.ok(collisions>0,id);
    if(id===2157)assert.equal(collisions,3);
  }
}
console.log({minor:ids.size,reviewed:reviewed.length,faces});
