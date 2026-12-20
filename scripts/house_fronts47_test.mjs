import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {houseEntry,houseLayout} from '../src/engine/houseSurvey.js';
import {layout,isShop} from '../src/engine/facadePlan.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {prepareHouseFronts47} from '../src/engine/houseFronts47.js';
import {DemField} from '../src/engine/dem.js';
import fronts from '../src/data/house-openings47.json' with {type:'json'};
import old from '../src/data/house-openings.json' with {type:'json'};

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'), atlas=read('rs-scan-facades');
const photos=new Set(atlas.photoKeys);
const dem=new DemField(read('rimavska-sobota-dem'));
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const ids=new Set();
let windows=0,solid=0,doors=0,views=0;
for(const [key,wall] of Object.entries(fronts)){
  const [id,edge]=key.split('_').map(Number),[height,openings,door,source]=wall;
  const b=models.find(q=>q.i===id);
  assert.ok(b.c==='house' && !b.square && !isShop(b,true,edge),key);
  if(old[key])assert.ok(openings.length>0 && door===old[key][2],key);
  // A later SRF1 roof fit can move the eaves. Its source datum must
  // match this facade and the emitted openings must retain metric sills.
  assert.equal(b.cloudRoof90?.previous??b.h,height,key);
  if(b.cloudRoof90)assert.equal(b.sectionEave,b.h,key);
  // Hatvaniho area. The later section survey placed both windows
  // precisely on the same sill. Test the revised metric apertures.
  const registered=key==='2653_11'
    ? [3.9,[[1.54,1.68,3.08,3.16],[6.3,1.68,7.77,3.16]],null,'photo+SRF1'] : wall;
  assert.deepEqual(b.sectionWindows[edge],registered,key);
  assert.equal(source,photos.has(key)?'photo+SRF1':'SRF1',key);
  if(photos.has(key))views++;
  const [x,z]=b.p[edge],[a,c]=b.p[(edge+1)%b.p.length];
  const L=Math.hypot(a-x,c-z);
  const ground=u=>dem.surfaceAt(x+(a-x)*u/L,z+(c-z)*u/L)-b.yg-.14;
  const bays=houseLayout(b,edge,L,ground);
  assert.deepEqual(layout(b,edge,L,ground,true,door!=null),bays,key);
  assert.equal(houseEntry(b,edge),door,key);
  assert.equal(bays.length,openings.length,key);
  const edited=houseLayout({...b,h:1.10*b.h},edge,L,()=>0);
  for(const [j,q] of bays.entries()){
    const [l,sill,r,t]=registered[1][j];
    assert.ok(q.source==='survey'&&q.kind==='window',key);
    assert.ok(Math.abs(q.l-l)<.001 && Math.abs(q.r-r)<.001,key);
    assert.ok(q.b>=sill && Math.abs(q.t-t)<.001,key);
    assert.ok(Math.abs(edited[j].t-1.10*t)<.001,key);
    windows++;
  }
  if(door!=null){
    assert.ok(door>.68 && door<L-.68 && bays.every(q=>q.l>door+.7||q.r<door-.7||q.b>ground(door)+2.36),key);
    for(let i=0;i<b.p.length;i++) if(i!==edge)assert.equal(houseEntry(b,i),null,key);
    doors++;
  }
  if(!bays.length && door==null)solid++;
  const custom=structuredClone(b);
  custom.sectionWindows[edge]=[height,[],null];
  prepareHouseFronts47([custom]);
  assert.deepEqual(custom.sectionWindows[edge],[height,[],null],key);
  ids.add(id);
}
assert.ok(ids.size>=80 && windows>=130 && solid>=15 && views>=15);
console.log({houses:ids.size,walls:Object.keys(fronts).length,views,windows,solid,doors});
// The 3.8 m camera crop must not be stretched up to the revised eave.
// Neighbouring Tržná walls have different glazing, including an opaque return.
for(const key of ['4653_1','4653_11','4654_2','4654_3']){
  assert.ok(fronts[key][1][0][1] < old[key][1][0][1]-1,key);
  assert.ok(fronts[key][1][0][3] < old[key][1][0][3]-1,key);
}
assert.equal(fronts['2744_16'][1].length,1);
assert.equal(fronts['2744_15'][1].length,4);
assert.ok(!fronts['2744_1'] && !old['2744_1'][1].length);
