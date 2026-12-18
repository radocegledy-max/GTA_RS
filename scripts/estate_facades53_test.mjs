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

const school=[2597,2598,2603,2613,2616,2629],corners=[2483,2484,2486,2487];
const small=[2602,2605,2607],all=[...school,...corners,...small,2481,2488,4934,3050];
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
test('17 surveyed apartment buildings retain window clearance, stable shapes and 34 doors',()=>{
  const selected=all.map(get),before=structuredClone(selected);
  prepareEstateFacades50(selected);
  assert.deepEqual(selected,before);
  let doors=0;
  for(const model of selected){
    const count=check(model).doors;
    assert.equal(count,corners.includes(model.i)?3:small.includes(model.i)||model.i===4934?1:2,model.i);
    doors+=count;
    for(const b of model.surveyWings??[model]){
      const info=blockInfo(b);
      const entry=blockEntrance(b,null,(x,z)=>dem.surfaceAt(x,z)-b.yg-.14);
      assert.deepEqual(entry.positions,b.series.entrances);
      for(const edge of info.edges)wall(b,edge.i);
    }
  }
  assert.equal(doors,34);
});
test('Školská keeps the two entrance axes separate from stacked residential balconies',()=>{
  for(const id of school)assert.equal(blockInfo(get(id)).floors,3);
  for(const [id,i] of [[2597,7],[2603,0],[2613,11],[2616,8]]){
    assert.ok(atlas.facades[id+'_'+i]);
    const cells=wall(get(id),i);
    for(const row of [0,1,2]){
      assert.equal(cells.filter(q=>q.row===row&&q.balcony).length,4);
      assert.equal(cells.filter(q=>q.row===row).length,10);
    }
  }
  for(const [id,i] of [[2598,9],[2629,10]]){
    assert.ok(wall(get(id),i).filter(q=>q.balcony).every(q=>q.l>3.9));
  }
  for(const [id,i] of [[2603,2],[2603,3],[2616,6]]){
    const cells=wall(get(id),i);
    assert.equal(cells.filter(q=>q.row===0&&q.balcony).length,0);
    assert.equal(cells.filter(q=>q.balcony).length,id===2603?2:4);
  }
});
test('Družstevná runs continue around the measured corner without adding an extra row to the long wall',()=>{
  const area=p=>p.reduce((s,[x,z],i)=>{const [u,v]=p[(i+1)%p.length]; return s+x*v-z*u;},0)/2;
  for(const id of corners){
    const b=get(id),[low,high]=b.surveyWings;
    assert.ok(Math.abs(area(low.p)+area(high.p)-area(b.p))<1e-6);
    assert.ok(high.h>low.h);
    assert.equal(blockInfo(low).floors,3);
    const rows=id===2487?3:4;
    assert.equal(blockInfo(high).floors,rows);
    if(id===2487)assert.ok(blockInfo(high).basement);
    assert.equal(wall(low,blockInfo(low).edges.find(e=>e.len>31).i).filter(q=>!q.cellar).length,24);
    assert.equal(wall(high,blockInfo(high).edges.find(e=>e.len>17&&e.len<18).i).filter(q=>!q.cellar).length,4*rows);
  }
  for(const id of [2481,2488])assert.equal(blockInfo(get(id)).floors,3);
});
test('Mládeže and Nová retain 4+4 glazing. Železničná has four rows over its street frontage',()=>{
  for(const [id,i] of [[2602,11],[2605,10],[2607,3]]){
    assert.ok(atlas.photoKeys.includes(id+'_'+i));
    assert.equal(wall(get(id),i).length,8);
  }
  const front=wall(get(4934),3);
  assert.equal(front.filter(q=>q.row<0).length,5);
  assert.equal(front.filter(q=>q.row>=0).length,32);
});
test('3050 has two exterior flights, five complete rows and two distinct rooftop enclosures',()=>{
  const b=get(3050),d=blockEntrance(b,null,(x,z)=>dem.surfaceAt(x,z)-b.yg-.14);
  assert.equal(blockInfo(b).floors,5);
  assert.equal(d.stairs.length,2);
  assert.ok(d.stairs.every(s=>s&&s.count===10&&s.step>=.14&&s.step<=.185));
  assert.equal(b.series.rooms.length,2);
  assert.ok(Math.abs(check(b).top-20.66)<.01);
});
