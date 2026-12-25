// v54: roofs in several bodies, heights and street bases measured on the airborne scan.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useAerialGround} from '../src/engine/aerialGround.js';
import {useAerialBuildings} from '../src/engine/aerialBuildings.js';
import {useRoofFixes53} from '../src/engine/roofFixes53.js';
import {useRoofFixes54,roofFixes54} from '../src/engine/roofFixes54.js';
import data from '../src/data/roof-fixes54.json' with {type:'json'};

const read=n=>JSON.parse(readFileSync(new URL(`../public/data/${n}.json`,import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates'));
useAerialGround(dem,models);
useAerialBuildings(models);
useRoofFixes53(models);
const before=new Map(models.map(b=>[b.i,{h:b.h,yg:b.yg}]));
const applied=useRoofFixes54(models);
const byId=new Map(models.map(b=>[b.i,b]));
const area=p=>Math.abs(p.reduce((s,[x,z],i)=>{const [a,c]=p[(i+1)%p.length];return s+x*c-a*z;},0))/2;

test('every roof entry is applied once and is nearer to the scan than the roof it replaces (also one of round one)',()=>{
  const ids=Object.keys(data.roofs);
  assert.equal(roofFixes54,data.roofs);
  assert.equal(applied,ids.length);
  for(const id of ids){
    const f=data.roofs[id],b=byId.get(+id);
    assert.ok(b,id);
    assert.ok(f.lidar.n>=20&&f.lidar.fit<f.lidar.was,id);
    // within 0.30 m of the scan, except the one measured by hand (4224, deck beside paved ground)
    assert.ok(f.lidar.fit<=30||f.lidar.hand,id+' fit '+f.lidar.fit);
  }
});

test('bodies cover the plan, keep its outer walls and have their own roofs',()=>{
  for(const [id,f] of Object.entries(data.roofs)){
    if(!f.b)continue;
    const b=byId.get(+id),parts=b.surveyWings;
    assert.equal(parts.length,f.b.length,id);
    const sum=parts.reduce((s,p)=>s+area(p.p),0);
    // 4224: the east end of the plan is paved ground in the scan and on the 2024 photo
    if(id!=='4224')assert.ok(Math.abs(sum-area(b.p))<.04*area(b.p)+1,id+' '+sum+' vs '+area(b.p));
    for(const p of parts){
      assert.equal(p.partOf,+id);
      assert.ok(p.h>1.5&&p.h<45,id);
      assert.ok(p.edgeOf.some(e=>e>=0),id);
    }
  }
});

test('4224: main block under a hip roof, deck with a railing, measured front kept',()=>{
  const [main,deck]=byId.get(4224).surveyWings;
  assert.ok(Math.abs(main.surveyRidge-12.66)<.01&&Math.abs(main.h-9.18)<.1);
  assert.equal(deck.h,4);
  assert.deepEqual(deck.terraceRail54,[1,[0,1,2]]);
  // the measured wall 4224_3 starts 6.97 m before the main block and 3.47 m before the deck
  assert.ok(Math.abs(main.front54[2][1]-6.967)<.01&&main.front54[2][0]===3);
  assert.ok(Math.abs(deck.front54[2][1]-3.467)<.01);
});

test('heights and street bases carry the numbers of the scan',()=>{
  for(const [id,t] of Object.entries(data.heights)){
    const b=byId.get(+id),was=before.get(+id).h;
    assert.ok(Math.abs(was-t.was)<.01,id+' was '+was);
    if(t.h!=null)assert.equal(b.h,t.h);else assert.ok(Math.abs(b.h-was-t.d)<.002,id);
    assert.ok(t.scan,id);
  }
  // three identical tower blocks: decks 34.0–34.2 m in the scan
  for(const id of [2311,2234,2236])assert.ok(Math.abs(byId.get(id).h-34.2)<=.11);
  for(const [id,l] of Object.entries(data.levels)){
    const b=byId.get(+id);
    assert.equal(b.yg,l.yg);
    assert.ok(l.yg>=l.terrain[0]&&l.yg<=l.terrain[1],id);
    assert.ok(Math.abs(before.get(+id).yg-l.was)<.01,id);
  }
  // 3667 stood 2.05 m above its ground
  assert.equal(byId.get(3667).yg,2.45);
});
