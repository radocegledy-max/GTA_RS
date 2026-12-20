import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial,Ray,Vector3} from 'three';
import {zeleznicnaRoof97} from '../src/engine/zeleznicna97.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {fitFronts} from '../src/engine/photoGeometry.js';
import {DemField} from '../src/engine/dem.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),raw=structuredClone(models);
const atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const scan=fitFronts(models,atlas,()=>{}),reports=[];
for(const [id,nLights,nStacks,nPosts]of [[4929,9,1,2],[4936,2,2,0]]){
  const b=models.find(q=>q.i===id),ground=b.yg+.14;
  const stale=structuredClone(b);
  stale.p[1][1]+=.14;
  assert.equal(zeleznicnaRoof97(stale,null,ground+b.h),false);
  assert.equal(zeleznicnaRoof97({...b,c:'garage'},null,ground+b.h),false);
  assert.deepEqual(b.p,raw.find(q=>q.i===id).p);
  const collect=delta=>{
    const rings=[],roof=[],lights=[],caps=[],panels=[];
    const builder={
      addQuad(k,a,c,d,e,u,v,w,t,n){
        assert.ok([a,c,d,e,n??[]].flat().every(Number.isFinite));
        if(k==='shopGlass')lights.push([a,c,d,e]);
      },
      addTri(k,a,c,d,u,v,w,n){
        assert.ok([a,c,d,n??[]].flat().every(Number.isFinite));
        if(/^(rs_)?roof/.test(k))roof.push([a,c,d]);
      },
      addPanel(){}
    };
    buildLoD3Buildings([structuredClone({...b,h:b.h+delta})],dem,mats,builder,
      {addPolygon(p){rings.push(p);},addOrientedBox(){}},scan);
    zeleznicnaRoof97(b,{addQuad(k,a,c,d,e,u,v,w,t,n){
      if(n[1]>.99&&k==='anthraciteMetal')caps.push([a,c,d,e]);
      if(k==='shopGlass')panels.push([a,c,d,e]);
    }},ground+b.h+delta);
    assert.deepEqual(lights,panels);
    return {rings,roof,lights,caps};
  };
  const low=collect(0),high=collect(.32),{rings,roof,lights,caps}=low;
  assert.deepEqual(rings,[b.p]);
  assert.equal(lights.length,nLights);
  assert.equal(caps.length,nStacks+nPosts);
  assert.ok(Math.abs(Math.max(...roof.flat().map(p=>p[1]))-ground-b.surveyRidge)<.001);
  for(const key of ['roof','caps','lights']){
    assert.ok(low[key].flat().every((p,j)=>Math.abs(high[key].flat()[j][1]-p[1]-.32)<.00001));
  }
  for(const pane of [...caps,...lights])for(const point of pane){
    const c=new Vector3(...point),ray=new Ray(c,new Vector3(0,-1,0));
    const hits=roof.map(t=>ray.intersectTriangle(...t.map(p=>new Vector3(...p)),false,new Vector3())).filter(Boolean);
    assert.ok(hits.length>0,JSON.stringify([id,point]));
    if(lights.includes(pane))assert.ok(Math.abs(c.y-hits[0].y-.067)<.002,id+' roof light offset');
  }
  reports.push({id,rings,roof,ground});
}
console.log('Verified Železničná 29/31 pitches, 11 lights, three caps, two uprights and plan.');
if(process.argv.includes('--report'))console.log(JSON.stringify(reports));
