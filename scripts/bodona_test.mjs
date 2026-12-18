import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {blockInfo,apartmentLayout,blockEntrance} from '../src/engine/blockLayout.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';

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
  assert.equal(blockInfo(b).floors,9);
  const {top,doors}=check(b);
  assert.equal(doors,6);
  assert.ok(Math.abs(top+b.yg+.14-34.97)<.01);
});

test('Rybárska and J. Bodona repeat the inhabited storeys above narrower service windows',()=>{
  for(const [id,n,levels] of [[915,5,9],[916,5,6],[918,5,9],[921,7,9],[922,5,6],[4055,6,9]]){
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
    assert.ok(grid.filter(c=>c.row===0).every(c=>c.cellar && c.r-c.l<.5 && !c.balcony));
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
