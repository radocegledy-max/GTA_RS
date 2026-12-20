import {novomeskehoShell71} from '../src/engine/estateFacades71.js';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {blockInfo,apartmentLayout,blockEntrance} from '../src/engine/blockLayout.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {svoboduShell153} from '../src/engine/svobodu153.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const dem=new DemField(read('rimavska-sobota-dem'));
const raw=read('rimavska-sobota-osm').buildings, models=read('rs-buildings-3d');
const atlas=read('rs-scan-facades');
addOutbuildings(models,raw,dem);
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const get=i=>models.find(b=>b.i===i);
const mats=new Proxy({},{get:(_,name)=>({name})});
function check(b){
  let top=-Infinity;
  const collect=(...vertices)=>{
    for (const p of vertices) {
      assert.ok(p.every(Number.isFinite));
      top=Math.max(top,p[1]);
    }
  };
  const group=buildLoD3Buildings([b],dem,mats,{
    addPanel(k,p){collect(...p)},addQuad(k,a,c,d,e){collect(a,c,d,e)},addTri(k,a,c,d){collect(a,c,d)}
  },{addPolygon(){}},atlas);
  return {top:top-(b.yg+.14),doors:group.children.filter(o=>o.material?.name==='shopDoorArch')
    .reduce((n,o)=>n+o.count,0)};
}

test('Both recovered wings use the same plan in the renderer and driving world',()=>{
  const b=get(5783);
  assert.deepEqual(b.p,raw[5783].p);
  const diam=Math.max(...b.p.flatMap(([x,z])=>b.p.map(([u,v])=>Math.hypot(u-x,v-z))));
  assert.ok(diam>108&&diam<111);
  assert.equal(b.series.rooms.length,6);
  assert.equal(blockInfo(b).floors,8);
  const {top,doors}=check(b);
  assert.equal(doors,6);
  assert.ok(Math.abs(top+b.yg+.14-34.97)<.01);
});

test('Rybárska and J. Bodona repeat the inhabited storeys above narrower service windows',()=>{
  for(const [id,n,levels] of [[915,5,8],[916,5,5],[918,5,8],[921,7,8],[922,5,5],[4055,6,8]]){
    const b=get(id),info=blockInfo(b);
    assert.equal(info.pitch,2.8);
    assert.equal(info.floors,levels);
    assert.equal(b.series.rooms.length,n);
    const doors=blockEntrance(b,null,(x,z)=>dem.surfaceAt(x,z)-b.yg-.14);
    assert.equal(doors.positions.length,n);
    assert.equal(check(b).doors,n);
    const grid=info.edges.flatMap(e=>apartmentLayout(b,e.i,()=>0));
    assert.ok(grid.some(c=>c.cellar));
    assert.ok(grid.some(c=>c.balcony));
    assert.ok(grid.filter(c=>c.row===-1).every(c=>c.cellar && c.r-c.l<.5 && !c.balcony));
    for(const d of doors.positions)assert.equal(apartmentLayout(b,d.edge,()=>0).length,0);
  }
});

test('Both ridges of the Družstevná blocks and the separate mast follow local height edits',()=>{
  for (const [id,peak] of [[2484,17.92],[2486,17.73],[2487,23.38]]){
    const b=get(id);
    assert.equal(b.rf.k.length,2);
    assert.ok(b.ringHeights[1]>b.ringHeights[0]+2);
    assert.ok(Math.abs(check(b).top-peak)<.01);
    assert.ok(Math.abs(check({...b,h:b.h+1}).top-peak-1)<.01);
  }
});

test('The reviewed estates have two, three, four, five, six, eight or ten complete residential rows separate from the service level',()=>{
  const counts=new Map();
  for(const [floors,ids] of [
    [2,[2355]],
    [3,[4347,2022]],
    [4,[2321]],
    [5,[2201,2203,2542,3050,916,920,922,4045,4885,2354,2356,2358,2361,2363,2379,2380]],
    [6,[2374,857,2378,945]],
    [10,[2313,2314,2315,2316,2530,3324,3326,3330,3818]],
    [8,[850,853,854,855,856,915,918,921,927,928,929,930,931,932,933,935,936,4055,5724,5783,5872,2376,3081]]
  ]) for(const id of ids)counts.set(id,floors);
  const reviewed=models.filter(b=>['cinziak','tower'].includes(b.c)&&blockInfo(b).basement);
  assert.deepEqual(new Set(reviewed.map(b=>b.i)),new Set(counts.keys()));
  for(const model of reviewed){
    const b=svoboduShell153(novomeskehoShell71(model));
    const info=blockInfo(b),n=counts.get(b.i);
    assert.equal(info.floors,n,b.i);
    const terrain=(x,z)=>dem.surfaceAt(x,z)-b.yg-.14;
    const windows=info.edges.flatMap(e=>{
      const [x,z]=b.p[e.i];
      const cells=apartmentLayout(b,e.i,u=>terrain(x+e.tx*u,z+e.tz*u));
      const rows=new Set(cells.filter(c=>!c.cellar).map(c=>c.row));
      if(cells.length)assert.equal(rows.size,n,b.i+' edge '+e.i);
      if(e.blind||e.party)assert.equal(cells.length,0);
      return cells;
    });
    if(b.series.tower124){
      const recorded=({2313:0,2314:6,2315:4,2316:8})[b.i];
      assert.equal(windows.filter(c=>c.cellar&&c.row===-1).length,recorded,b.i);
    }else assert.ok(windows.some(c=>c.cellar && c.row===-1),b.i);
    assert.ok(windows.every(c=>c.cellar? !c.balcony && c.t<info.basement.cut : c.b>info.basement.cut),b.i);
    const d=blockEntrance(b,null,terrain);
    if(b.series.entrances){
      assert.equal(d.positions.length,b.series.entrances.length,b.i);
      assert.equal(check(model).doors,d.positions.length,b.i);
    }
  }
  assert.equal(get(920).series.rooms.length,3);
  assert.ok(Math.abs(check(get(920)).top-21.19)<.01);
  assert.equal(check(get(857)).doors,2);
});
