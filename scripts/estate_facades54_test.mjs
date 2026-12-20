import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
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
  [3334,5,3],[1052,3,1],[2587,6,2],[4481,3,1],[2794,4,1],[5065,5,1]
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
test('Čerenčianska 220/22 has three rows, low basement lights and a separate stair strip',()=>{
  const b=get(4386),info=blockInfo(b);
  assert.equal(info.floors,3);
  assert.equal(entries(b).edge,1);
  assert.ok(Math.abs(check(b).top-12.17)<.01);
  for(const [i,n,m] of [[2,1,0],[3,9,9],[5,5,1]]){
    assert.ok(atlas.facades[info.edges[i].ref.surveyKey]);
    const cells=wall(b,i);
    assert.equal(cells.filter(c=>c.cellar&&c.t<1.3).length,m);
    assert.equal(cells.length,n*3+m);
    for(let j=0;j<3;j++){
      const row=cells.filter(c=>c.row===j);
      assert.equal(row.length,n);
      assert.ok(row.every(c=>!c.balcony&&c.skol60));
      if(i===3)assert.ok(row.every(c=>c.r-c.l>2.3&&c.panes===2));
    }
  }
  assert.equal(wall(b,0).length,0);
  assert.equal(wall(b,6).length,0);
  const once=structuredClone(b);
  prepareEstateFacades50([b]);
  assert.deepEqual(b,once);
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

test('2171 has three upper rows. The higher pass duplicates both the wall and the road',()=>{
  const b=get(2794),info=blockInfo(b);
  assert.deepEqual([0,1,2,3].map(i=>{
    const cells=wall(b,i);
    return [0,1,2,3].map(j=>cells.filter(c=>c.row===j).length);
  }),[[2,15,15,15],[3,3,3,3],[0,15,15,15],[3,3,3,3]]);
  const [x,z]=b.p[0],{tx,tz}=info.edges[0],[bx,bz]=read('rs-wall-alignment').registration.bias;
  const samples=Array.from({length:7},()=>[[],[],[],[]]);
  for(const tile of ['-1_4','-1_5','0_4','0_5']){
    const data=gunzipSync(readFileSync(new URL('../public/scan-tiles/t_'+tile+'.srf.gz',import.meta.url)));
    assert.equal(data.toString('ascii',0,4),'SRF1');
    const size=data.readUInt32LE(4);
    const [X,Y,Z]=[0,1,2].map(j=>{
      const origin=data.readFloatLE(8+j*4),f=data.readFloatLE(20+j*4)/65535;
      let val=0;
      return k=>{
        val=(val+data.readUInt16LE(36+2*(j*size+k)))&65535;
        return origin+val*f;
      };
    });
    for(let k=0;k<size;k++){
      const dx=X(k)-bx-x,dz=Z(k)-bz-z,h=Y(k)-b.yg-.14;
      const u=dx*tx+dz*tz,v=-dx*tz+dz*tx;
      const q=samples[Math.floor(u/8)];
      if(!q)continue;
      if(v>14.1&&v<17.5){
        if(h>-.4&&h<1.6)q[0].push(h);
        if(h>4&&h<6.25)q[1].push(h);
      }
      if(v>-.61&&v<.35&&h>12&&h<14)q[2].push(h);
      if(v>-1.55&&v<-.51&&h>17.15&&h<18.5)q[3].push(h);
    }
  }
  for(const band of samples){
    const [road,highRoad,rim,highRim]=band.map((a,j)=>{
      assert.ok(a.length>20);
      return a.sort((a,b)=>a-b)[Math.floor(a.length*(j<2 ? .5 : .95))];
    });
    assert.ok(highRoad-road>4.1&&highRoad-road<5.4);
    assert.ok(Math.abs((highRim-rim)-(highRoad-road))<.65);
    assert.ok(Math.abs(rim-b.h-.42)<.27);
  }
  assert.ok(Math.abs(check(b).top-15.99)<.02);
});

test('Gorkého 1675/8 has a glazed staircase flanked by recessed loggias and a six-axis yellow wing',()=>{
  const b=get(4876);
  assert.deepEqual(entries(b).positions.map(d=>[d.edge,d.x]),[[7,1.65]]);
  assert.ok(atlas.photoKeys.includes('4876_7')&&atlas.photoKeys.includes('4876_11'));
  const stair=wall(b,7),upper=stair.filter(c=>c.row>0);
  assert.equal(upper.length,3);
  assert.ok(upper.every(c=>c.r-c.l>2.8&&c.upperTransom&&c.transom));
  for(const i of [5,9,13]){
    const cells=wall(b,i),decks=cells.filter(c=>c.balcony);
    assert.equal(decks.length,i===13?9:3);
    assert.ok(decks.every(c=>c.row>0&&c.recess>1&&c.reach<.2));
    if(i===13)assert.equal(cells.filter(c=>c.row===3).length,11);
  }
  for(const i of [3,11]){
    const cells=wall(b,i);
    assert.equal(cells.length,i===3?8:24);
    assert.ok(cells.every(c=>!c.balcony));
  }
  assert.equal(check(b).doors,1);
  assert.ok(Math.abs(check(b).top-13.18)<.01);
  const once=structuredClone(b);
  prepareEstateFacades50([b]);
  assert.deepEqual(b,once);
});
