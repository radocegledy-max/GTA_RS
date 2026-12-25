// v58: roofs and heights that were still >2.5 m from the airborne scan (or had the wrong
// form) after three rounds. Every entry carries its own measurement and what the 2024
// orthophoto shows.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useAerialGround} from '../src/engine/aerialGround.js';
import {useAerialBuildings} from '../src/engine/aerialBuildings.js';
import {useRoofFixes53} from '../src/engine/roofFixes53.js';
import {useRoofFixes54} from '../src/engine/roofFixes54.js';
import {useRoofFixes58,roofFixes58,apronFirst58} from '../src/engine/roofFixes58.js';
import data from '../src/data/roof-fixes58.json' with {type:'json'};

const read=n=>JSON.parse(readFileSync(new URL(`../public/data/${n}.json`,import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates'));
useAerialGround(dem,models);
useAerialBuildings(models);
useRoofFixes53(models);
useRoofFixes54(models);
const before=new Map(models.map(b=>[b.i,b.h]));
const applied=useRoofFixes58(models);
const byId=new Map(models.map(b=>[b.i,b]));
const area=p=>Math.abs(p.reduce((s,[x,z],i)=>{const [a,c]=p[(i+1)%p.length];return s+x*c-a*z;},0))/2;
const KEEP=[2194,2197,4508,5011,2837,6313,6377];

test('every entry is applied, is measured on its own building and is nearer to the scan than before',()=>{
  const ids=Object.keys(data.roofs);
  assert.equal(roofFixes58,data.roofs);
  assert.equal(applied,ids.length);
  for(const id of ids){
    const f=data.roofs[id],b=byId.get(+id);
    assert.ok(b&&(f.b?b.surveyWings.every(p=>p.roofFix58===f):b.roofFix58===f),id);
    assert.ok(f.ortho&&f.lidar&&f.lidar.was>0,id);
    if(f.lidar.fit!=null)assert.ok(f.lidar.fit<f.lidar.was&&(f.lidar.fit<=66||f.h!=null),id+' fit '+f.lidar.fit);
    assert.ok(f.h!=null||f.q||f.b,id);
  }
});

test('the seven buildings kept with their hand facades are not touched',()=>{
  for(const i of KEEP){assert.equal(data.roofs[i],undefined);assert.equal(byId.get(i).roofFix58,undefined);}
});

test('bodies cover the plan and carry their own roofs',()=>{
  for(const [id,f] of Object.entries(data.roofs)){
    if(!f.b)continue;
    const b=byId.get(+id),parts=b.surveyWings;
    assert.equal(parts.length,f.b.length,id);
    const sum=parts.reduce((s,p)=>s+area(p.p),0);
    assert.ok(Math.abs(sum-area(b.p))<.05*area(b.p)+1,id+' '+sum+' vs '+area(b.p));
    for(const p of parts){assert.equal(p.partOf,+id);assert.ok(p.h<45&&(p.surveyRidge??p.h)>1.5,id+' '+p.h);assert.ok(p.aerial,id);}
  }
});

test('heights follow the airborne scan',()=>{
  for(const [id,f] of Object.entries(data.roofs)){
    if(f.h==null)continue;
    assert.equal(byId.get(+id).h,f.h,id);
    assert.ok(Math.abs(f.h-before.get(+id))>.5,id);
  }
  // silos of the grain store: the eave of the steel shell, not a 4.65 m house
  for(const i of [4244,4245,4246,4247,4248,4249,4250])assert.ok(Math.abs(byId.get(i).h-12.15)<.2,String(i));
  // apartment blocks whose ground-scan height was 1.5–2.2 m too tall
  for(const i of [2309,5872,601,4481,5724,2317,1276])assert.ok(byId.get(i).h<before.get(i)-1.4,String(i));
});

test('a roof of this round keeps the apron under the building',()=>{
  const b=byId.get(3866);
  assert.ok(b.surveyWings.some(p=>p.roofMesh53));
  assert.ok(b.surveyWings.every(p=>apronFirst58(p)===!!p.roofMesh53));
  assert.equal(apronFirst58(byId.get(2194)),false);
});
