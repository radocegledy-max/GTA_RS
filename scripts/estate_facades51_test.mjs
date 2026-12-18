import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {blockInfo,apartmentLayout,blockEntrance} from '../src/engine/blockLayout.js';
import {paintEstateFacades50,prepareEstateFacades50} from '../src/engine/estateFacades50.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
const file=p=>readFileSync(new URL('../public/'+p,import.meta.url));
const read=p=>JSON.parse(file('data/'+p+'.json'));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const find=i=>models.find(b=>b.i===i);
const mats=new Proxy({},{get:(_,name)=>({name})});

function paint(b,i,inspect=false){
  const info=blockInfo(b),base=b.yg+.14;
  const {tx,tz,len}=info.edges[i],[x,z]=b.p[i];
  const cells=apartmentLayout(b,i,()=>0).filter(c=>c.kind!=='entrance');
  let area=0;
  const builder={addQuad(key,a,c,d,e){
    assert.ok([...a,...c,...d,...e].every(Number.isFinite));
    // Exclude the offset crossbars and balcony paint from wall area.
    if(Math.abs(-(a[0]-x)*tz+(a[2]-z)*tx)<.00001)
      area+=Math.hypot(c[0]-a[0],c[2]-a[2])*(d[1]-c[1]);
  },addPanel(){},addTri(){}};
  const result=paintEstateFacades50(builder,b,info,i,[x,z],[tx,tz],[-tz,0,tx],base,.36,cells,[1,1,1],null);
  if(inspect){
    for(const c of result){
      assert.ok(c.l>=0&&c.r<=len&&c.t<b.h&&c.b>=.36,b.i+'_'+i);
      assert.ok(result.every(v=>v===c||v.l>=c.r||v.r<=c.l||v.b>=c.t||v.t<=c.b),b.i+'_'+i);
    }
    const holes=result.reduce((a,c)=>a+(c.r-c.l)*(c.t-c.b),0);
    assert.ok(Math.abs(len*(b.h-.36)-holes-area)<1e-5,b.i+'_'+i);
  }
  return result;
}
const five={2354:1,2356:0,2358:1,2361:1,2363:0,2379:3,2380:2};
const examples=[...Object.keys(five).map(Number),2376,3081,2378,2384];
test('Seven slabs preserve five rows, four loggias per row and two aligned stair axes',()=>{
  const selected=examples.map(find),prev=structuredClone(selected);
  prepareEstateFacades50(selected);
  assert.deepEqual(selected,prev);
  for(const [id,index] of Object.entries(five)){
    const b=find(Number(id)),info=blockInfo(b);
    assert.equal(info.floors,5,id);
    assert.ok(info.basement);
    const bays=paint(b,index,true);
    for(const edge of info.edges)if(edge.len>=2.2&&!edge.party)paint(b,edge.i,true);
    for(let k=0;k<5;k++){
      const row=bays.filter(q=>q.row===k);
      assert.equal(row.length,10,id);
      assert.deepEqual(row.filter(q=>q.balcony).map(q=>q.axis),[0,4,5,9]);
    }
    assert.ok(bays.some(q=>q.cellar));
  }
});
test('Thirty-five entrances including the split on Dobšinského are actually visible',()=>{
  let total=0;
  for(const id of examples){
    const b=find(id),terrain=(x,z)=>dem.surfaceAt(x,z)-b.yg-.14;
    const entry=blockEntrance(b,null,terrain);
    const n=id===2378?3:[2354,2358,2361,2379,2380,2384].includes(id)?4:2;
    assert.equal(entry.positions?.length,n,id);
    const group=buildLoD3Buildings([b],dem,mats,{
      addPanel(){},addTri(){},addQuad(){}
    },{addPolygon(){},addOrientedBox(){}},atlas);
    const doors=group.children.find(c=>c.material?.name==='shopDoorArch');
    assert.equal(doors?.count,n,id);
    total+=doors.count;
  }
  assert.equal(total,35);
});
test('Measured service levels, solid lift projections, cap heights and blind painted walls',()=>{
  for(const [id,n,decks]of[[3081,8,32],[2376,8,32],[2378,6,36]]){
    const b=find(id);
    assert.equal(blockInfo(b).floors,n);
    assert.equal(b.p.flatMap((_,i)=>apartmentLayout(b,i,()=>0)).filter(q=>q.balcony).length,decks);
  }
  const twin=find(2376);
  assert.ok(Math.abs(twin.h+.42+twin.blockRoof.rise-28.71)<1e-6);
  for(const j of [8,9,0])assert.equal(paint(find(3081),j,true).length,0);
  for(const j of [2,5])assert.equal(paint(find(2378),j,true).length,0);
  for(const [id,top]of[[2378,22.75],[3081,27.97]]){
    const b=find(id);
    assert.equal(b.series.rooms.length,id===2378?3:2);
    for(const q of b.series.rooms)assert.ok(Math.abs(q.rise+b.h+.42-top)<1e-6);
  }
  for(const [id,top]of[[2356,20.84],[2363,20.64],[2379,19.82]]){
    const b=find(id);
    assert.equal(b.rf.m,'hip');
    assert.equal(b.h+b.rise,top);
  }
  for(const [id,faces]of[[2378,[3,4]],[2384,[1,5,7,10,30,33]],[2376,[0,1,2,3,4]]]){
    for(const j of faces)paint(find(id),j,true);
  }
  for(const key of ['2378_5','2379_0','2376_3','2384_1','2384_10','2384_30','2384_33']){
    assert.ok(atlas.photoKeys.includes(key),key);
  }
});
