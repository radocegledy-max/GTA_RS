import assert from 'node:assert/strict';
import fs from 'node:fs';
import {prepareIndustrialRoofs,industrialRoof} from '../src/engine/industrialRoofs.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const read=name=>JSON.parse(fs.readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const city=read('rs-buildings-3d'),bu=read('rs-bu');
const original=structuredClone(bu);
useMeasuredHeights(city,bu,read('rs-scan-facades').facades,read('rs-height-estimates'));
assert.deepEqual(bu,original);
const projected=city.filter(b=>b.industrialRoof);
console.log('Roof profiles',projected.map(b=>b.i));
assert.equal(projected.length,35);
for(const [id,peak] of [[1217,20.15],[5070,8.81],[4107,12.4],[4110,7.17],[4171,15.7]]){
  assert.equal(projected.find(b=>b.i===id)?.surveyRidge,peak);
}
const originals=read('rs-buildings-3d').filter(b=>projected.some(p=>p.i===b.i));
for(const [i,b] of projected.entries()){
  assert.deepEqual(b.p,originals[i].p);
  assert.deepEqual(b.f,originals[i].f);
  assert.equal(b.zbgis,originals[i].zbgis);
}
const snapshot=structuredClone(projected);
prepareIndustrialRoofs(projected);
assert.deepEqual(projected,snapshot);
for(const b of projected){
  const area=Math.abs(b.p.reduce((sum,[x,z],i)=>{
    const [u,v]=b.p[(i+1)%b.p.length];
    return sum+x*v-z*u;
  },0))/2;
  let plan=0,peak=-Infinity,walls=0;
  const builder={addTri(key,a,c,d,uv0,uv1,uv2,n){
    assert.ok([a,c,d,uv0,uv1,uv2,n].flat().every(Number.isFinite));
    const da=Math.abs((c[0]-a[0])*(d[2]-a[2])-(d[0]-a[0])*(c[2]-a[2]))/2;
    if(key==='plasterClean'){
      assert.ok(da<1e-8);
      walls++;
    }else{
      assert.ok(da>0);
      plan+=da;
    }
    peak=Math.max(peak,a[1],c[1],d[1]);
  }};
  assert.equal(industrialRoof(b,builder,b.h+17,b.r),true);
  assert.ok(Math.abs(plan-area)<1e-5,'coverage '+b.i);
  assert.ok(Math.abs(peak-b.surveyRidge-17)<1e-6,'crest '+b.i);
  assert.ok(walls>0);
}
for(const [i,top] of [[2558,10.72],[2568,8.35],[3140,8.50],[4077,8.78],[4081,29.7],[4084,29.7],[5593,6.78]]){
  const b=city.find(b=>b.i===i);
  assert.ok(Math.abs(b.h+.42-top)<1e-6);
  assert.equal(industrialRoof(b,null,0),false);
}
for(const c of ['house','cinziak','historic']){
  const b={i:505,c,h:12,rf:{m:'hip'}};
  const old=structuredClone(b);
  prepareIndustrialRoofs([b]);
  assert.deepEqual(b,old);
}
