import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {houseEntry,houseLayout} from '../src/engine/houseSurvey.js';
import {layout,isShop} from '../src/engine/facadePlan.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {prepareHouseFronts52} from '../src/engine/houseFronts52.js';
import {DemField} from '../src/engine/dem.js';
import prior from '../src/data/house-openings.json' with {type:'json'};
import offsets from '../src/data/house-openings52.json' with {type:'json'};

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const survey=read("rs-bu");
const models=read('rs-buildings-3d'), atlas=read('rs-scan-facades');
const photos=new Set(atlas.photoKeys);
const dem=new DemField(read('rimavska-sobota-dem'));
useMeasuredHeights(models,survey,atlas.facades,read('rs-height-estimates'));
const ids=new Set();
let windows=0,doors=0,cameras=0;
for(const [key,[height,du,dy,plan,source]] of Object.entries(offsets)) {
  const [id,edge]=key.split('_').map(Number);
  const b=models.find(q=>q.i===id);
  if(photos.has(key))cameras++;
  assert.ok(['individualResidence','residential',undefined].includes(survey[id]?.use),key);
  assert.ok(['SRF1','photo+SRF1'].includes(source),key);
  assert.ok(b.c==='house' && !b.square && !isShop(b,true,edge),key);
  assert.equal(b.h,height,key);
  assert.equal(photos.has(key),source==="photo+SRF1",key);
  assert.ok(Math.abs(du)<=.5 && Math.abs(dy)<=.7 && Math.hypot(du,dy)>.13,key);
  assert.deepEqual([...b.p[edge],...b.p[(edge+1)%b.p.length]],plan,key);
  const [x,z,a,c]=plan,L=Math.hypot(a-x,c-z);
  const ground=u=>dem.surfaceAt(x+(a-x)*u/L,z+(c-z)*u/L)-b.yg-.14;
  const [original,openings,door]=prior[key];
  assert.equal(height,original,key);
  const bays=houseLayout(b,edge,L,ground);
  assert.deepEqual(layout(b,edge,L,ground,true,door!=null),bays,key);
  assert.equal(houseEntry(b,edge),door,key);
  assert.equal(b.sectionWindows[edge][3],source,key);
  assert.equal(bays.length,openings.length,key);
  const edited=houseLayout({...b,h:1.10*b.h},edge,L,()=>0);
  for(const [j,q] of bays.entries()) {
    const [l,sill,r,t]=openings[j];
    assert.ok(q.source==='survey'&&q.kind==='window',key);
    assert.ok(Math.abs(q.l-l-du)<.001 && Math.abs(q.r-r-du)<.001,key);
    assert.ok(Math.abs(q.b-sill-dy)<.001 && Math.abs(q.t-t-dy)<.001,key);
    assert.ok(Math.abs(edited[j].t-1.10*q.t)<.001,key);
    windows++;
  }
  if(door!=null) {
    assert.ok(bays.every(q=>q.l>door+.7||q.r<door-.7||q.b>ground(door)+2.36),key);
    doors++;
  }
  const modified=structuredClone(b);
  modified.sectionWindows[edge]=[height,[],null];
  prepareHouseFronts52([modified]);
  assert.deepEqual(modified.sectionWindows[edge],[height,[],null],key);
  delete modified.sectionWindows[edge];
  modified.p[edge][0]+=.5;
  prepareHouseFronts52([modified]);
  assert.equal(modified.sectionWindows[edge],undefined,key);
  ids.add(id);
}
assert.deepEqual([ids.size,Object.keys(offsets).length,cameras,windows,doors],[147,162,95,315,5]);
console.log({houses:ids.size,walls:Object.keys(offsets).length,cameras,windows,doors});
