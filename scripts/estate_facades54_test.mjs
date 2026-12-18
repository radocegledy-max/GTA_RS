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
import {paintEstateFacades50,prepareEstateFacades50} from '../src/engine/estateFacades50.js';
function wall(b,i){
  const info=blockInfo(b),{tx,tz,len,blind,party}=info.edges[i],[x,z]=b.p[i];
  const base=b.yg+.14;
  const cells=apartmentLayout(b,i,u=>dem.surfaceAt(x+tx*u,z+tz*u)-base).filter(c=>c.kind!=='entrance');
  let area=0;
  const builder={addQuad(key,a,c,d,e){
    assert.ok([...a,...c,...d,...e].every(Number.isFinite));
    area+=Math.hypot(c[0]-a[0],c[2]-a[2])*(d[1]-c[1]);
  },addPanel(){},addTri(){}};
  const result=paintEstateFacades50(builder,b,info,i,[x,z],[tx,tz],[-tz,0,tx],base,.36,cells,[1,1,1],null);
  const name=b.i+'_'+i;
  if(blind||party)assert.equal(result.length,0,name);
  for(const c of result){
    assert.ok(c.l>=0&&c.r<=len&&c.t<b.h&&c.b>=.36&&c.l<c.r&&c.b<c.t,name);
    assert.ok(result.every(v=>v===c||v.l>=c.r||v.r<=c.l||v.b>=c.t||v.t<=c.b),name);
  }
  if(!party&&area){
    const holes=result.reduce((a,c)=>a+(c.r-c.l)*(c.t-c.b),0);
    assert.ok(Math.abs(len*(b.h-.36)-holes-area)<1e-5,name);
  }
  return result;
}
const cases=[
  [2321,4,7],[2203,5,6],[2374,6,1],[3326,10,1],[3328,5,3],[3331,5,3],
  [3334,5,3],[1052,3,1],[2587,6,2],[4481,3,1],[2794,5,1],[5065,5,1]
];
const entries=b=>blockEntrance(b,null,(x,z)=>dem.surfaceAt(x,z)-b.yg-.14);
test('All twelve profiles are stable, with clear apertures and thirty actual entrances',()=>{
  const models=cases.map(([id])=>get(id)),before=structuredClone(models);
  prepareEstateFacades50(models);
  assert.deepEqual(models,before);
  for(const [id,n,d]of cases){
    const b=get(id),info=blockInfo(b);
    assert.equal(info.floors,n,id);
    assert.equal(check(b).doors,d,id);
    if(b.series.entrances)assert.deepEqual(entries(b).positions,b.series.entrances);
    for(const edge of info.edges)wall(b,edge.i);
  }
});
test('P. Hostinského 6–18 has four rows, a separate basement and seven short flights',()=>{
  const b=get(2321),d=entries(b);
  assert.ok(d.stairs.every(s=>s&&s.count===3));
  assert.equal(d.stairs.length,7);
  for(const i of [11,16,20,24,28,33]){
    assert.ok(atlas.facades['2321_'+i]);
    const cells=wall(b,i);
    assert.ok(cells.some(q=>q.cellar&&q.t<1.8));
    for(let j=0;j<4;j++)assert.equal(cells.filter(q=>q.row===j).length,4);
  }
  assert.ok(Math.abs(check(b).top-17.51)<.01);
});
test('All six Jánošíkova flights line up with the lifted landings and leave the lift faces solid',()=>{
  const b=get(2203),d=entries(b);
  assert.deepEqual(d.positions.map(p=>p.edge),[36,37,40,40,42,42]);
  assert.ok(d.stairs.every(s=>s&&s.count>=8&&s.step>=.14&&s.step<=.185));
  assert.equal(wall(b,42).filter(q=>q.row===4).length,10);
});
test('The three Rožňavská slabs repeat four balcony stacks with single end lights',()=>{
  for(const [id,i,end]of [[3328,14,13],[3331,16,15],[3334,1,2]]){
    const b=get(id),long=wall(b,i),short=wall(b,end);
    assert.ok(atlas.facades[id+'_'+i]);
    assert.deepEqual(long.filter(q=>q.row===4&&q.balcony).map(q=>q.axis),[1,5,13,17]);
    for(let j=0;j<5;j++){
      assert.equal(long.filter(q=>q.row===j).length,19);
      assert.equal(short.filter(q=>q.row===j).length,1);
    }
    for(const d of entries(b).positions)assert.equal(wall(b,d.edge).length,0);
  }
  assert.ok(Math.abs(check(get(3326)).top-33.39)<.01);
});
test('Sedliacka has a pitched tile roof. Hostinského 4 retains twenty axes above the entrance',()=>{
  assert.equal(get(1052).rf.m,'hip');
  assert.equal(wall(get(1052),6).length,12);
  for(let j=0;j<6;j++)assert.equal(wall(get(2374),1).filter(q=>q.row===j).length,20);
});
