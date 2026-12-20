import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {houseEntry,houseLayout} from '../src/engine/houseSurvey.js';
import {layout,isShop} from '../src/engine/facadePlan.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {prepareHouseFronts51} from '../src/engine/houseFronts51.js';
import {DemField} from '../src/engine/dem.js';
import fronts from '../src/data/house-openings51.json' with {type:'json'};

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'), atlas=read('rs-scan-facades');
const photos=new Set(atlas.photoKeys);
const dem=new DemField(read('rimavska-sobota-dem'));
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const ids=new Set();
let windows=0,solid=0,doors=0,views=0;
for(const [key,wall] of Object.entries(fronts)){
  const [id,edge]=key.split('_').map(Number),[height,openings,door,source]=wall;
  let b=models.find(q=>q.i===id);
  if(id===4232){
    // Preserve the original registration as a fixture. The commercial
    // hall now uses a separate renderer on the very same plan.
    assert.equal(b.c,'commercial');
    assert.equal(b.h,4.65);
    assert.deepEqual(b.sectionWindows[edge],wall);
    b={...b,c:'house',h:3.9};
  }
  assert.ok(b.c==='house' && !b.square && !isShop(b,true,edge),key);
  // A later SRF1 roof fit can move the eaves. Its source datum must
  // match this facade and the emitted openings must retain metric sills.
  assert.equal(b.cloudRoof90?.previous??b.h,height,key);
  if(b.cloudRoof90)assert.equal(b.sectionEave,b.h,key);
  assert.deepEqual(b.sectionWindows[edge],wall,key);
  assert.equal(source,photos.has(key)?'photo+SRF1':'SRF1',key);
  if(photos.has(key))views++;
  const [x,z]=b.p[edge],[a,c]=b.p[(edge+1)%b.p.length];
  const L=Math.hypot(a-x,c-z);
  const ground=u=>dem.surfaceAt(x+(a-x)*u/L,z+(c-z)*u/L)-b.yg-.14;
  const bays=houseLayout(b,edge,L,ground);
  const actual=layout(b,edge,L,ground,true,door!=null);
  assert.equal(actual.length,bays.length,key);
  for(const [j,q] of actual.entries())for(const k of ["l","r","t","b"])assert.ok(Math.abs(q[k]-bays[j][k])<.001,key);
  assert.equal(houseEntry(b,edge),door,key);
  assert.equal(bays.length,openings.length,key);
  const edited=houseLayout({...b,h:1.10*b.h},edge,L,()=>0);
  for(const [j,q] of bays.entries()){
    const [l,sill,r,t]=openings[j];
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
  const modified=structuredClone(b);
  delete modified.sectionWindows[edge];
  modified.p[edge][0]+=.5;
  prepareHouseFronts51([modified]);
  assert.equal(modified.sectionWindows[edge],undefined,key);
  const custom=structuredClone(b);
  custom.sectionWindows[edge]=[height,[],null];
  prepareHouseFronts51([custom]);
  assert.deepEqual(custom.sectionWindows[edge],[height,[],null],key);
  ids.add(id);
}
console.log({houses:ids.size,walls:Object.keys(fronts).length,views,windows,solid,doors});

assert.deepEqual([ids.size,Object.keys(fronts).length,windows,solid,views,doors],[100,116,176,24,48,2]);
// Tržná has uninterrupted render on each photographed end, including
// the small setback return. Tompova retains a real upper and lower row.
for(const key of ['2623_1','2623_3','2623_5']){
  assert.ok(photos.has(key));
  assert.deepEqual(fronts[key][1],[]);
  assert.equal(fronts[key][2],null);
}
const rows=fronts['2511_5'][1];
assert.equal(rows.length,4);
for(let i=0;i<2;i++){
  assert.equal(rows[i][0],rows[i+2][0]);
  assert.ok(rows[i][3]<rows[i+2][1]);
}
