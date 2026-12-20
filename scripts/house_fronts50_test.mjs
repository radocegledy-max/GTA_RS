import * as THREE from "three";
import {buildLoD3Buildings} from "../src/engine/buildings3d.js";
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {houseEntry,houseLayout} from '../src/engine/houseSurvey.js';
import {layout,isShop} from '../src/engine/facadePlan.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {prepareHouseFronts50,renderBottovaDormer50} from '../src/engine/houseFronts50.js';
import {DemField} from '../src/engine/dem.js';
import fronts from '../src/data/house-openings50.json' with {type:'json'};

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
  if(key==='2042_1'){
    // The later XGRIDS projection corrects both sill and window height.
    // Verify the live replacement, then exercise the superseded profile.
    assert.deepEqual(b.sectionWindows[edge][1],[[6.06,2.41,7.79,3.74]]);
    assert.deepEqual(b.sectionWindows[edge][6],openings);
    b={...b,sectionWindows:{...b.sectionWindows,[edge]:wall}};
  }
  assert.ok(b.c==='house' && !b.square && !isShop(b,true,edge),key);
  assert.equal(b.h,height,key);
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
  const custom=structuredClone(b);
  custom.sectionWindows[edge]=[height,[],null];
  prepareHouseFronts50([custom]);
  assert.deepEqual(custom.sectionWindows[edge],[height,[],null],key);
  ids.add(id);
}
console.log({houses:ids.size,walls:Object.keys(fronts).length,views,windows,solid,doors});

const b=models.find(q=>q.i===2812);
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const glass=[],tiles=[];
let hits=0;
buildLoD3Buildings([b],dem,mats,{
  addPanel(){},
  addQuad(key,...args){
    if(key!=='winGlassModern')return;
    // Bottova 65 adds two side lights. Only the street set belongs to this test.
    const [x,z]=b.p[9],[a,c]=b.p[0],[X,,Z]=args[0];
    const d=((Z-z)*(a-x)-(X-x)*(c-z))/Math.hypot(a-x,c-z);
    if(d>-1)glass.push(args.slice(0,4));
  },
  addTri(key,...args){
    if(key==='winGlassModern')glass.push(args.slice(0,3));
    if(key.endsWith('roofTerra'))tiles.push(args.slice(0,3));
  },
},{addPolygon(p){assert.deepEqual(p,b.p);hits++;}});
assert.equal(hits,1);
// Every dormer face has finite coordinates, stays under the measured
// ridge and joins two flanking cheeks to the existing skirt.
assert.ok(tiles.length>6);
const baseY=b.yg+.14;
for(const t of tiles.slice(0,6)){
  assert.ok(t.flat().every(Number.isFinite));
  assert.ok(t.every(([,y])=>y>=baseY+b.h-.001 && y<=baseY+b.surveyRidge));
}
assert.deepEqual(tiles[0][0],tiles[4][0]);
assert.deepEqual(tiles[0][2],tiles[4][1]);
assert.deepEqual(tiles[3][1],tiles[5][0]);
assert.deepEqual(tiles[3][2],tiles[5][1]);
assert.equal(glass.length,6);
assert.equal(glass.filter(q=>q.length===3).length,2);
assert.equal(houseEntry(b,9),null);
const [x,z]=b.p[9],[a,c]=b.p[0],length=Math.hypot(a-x,c-z);
for(const [X,Y,Z] of glass.flat()){
  const u=((X-x)*(a-x)+(Z-z)*(c-z))/length;
  const d=((Z-z)*(a-x)-(X-x)*(c-z))/length;
  const h=Y-b.yg-.14;
  assert.ok(u>1 && u<8.6);
  assert.ok(Math.abs(d-.078)<.001);
  assert.ok(h>5.4 && h<6.8);
}
assert.equal(renderBottovaDormer50({...b,i:2811}),false);
assert.equal(renderBottovaDormer50({...b,rf:{m:'flat'}}),false);
assert.deepEqual([ids.size,windows,solid,views,doors],[38,76,10,8,1]);
