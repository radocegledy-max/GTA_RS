import assert from 'node:assert/strict';
import fs from 'node:fs';
import {prepareIndustrialRoofs,industrialRoof} from '../src/engine/industrialRoofs.js';
import {renderIndustrialRoof57} from '../src/engine/industrial57.js';
import {renderIndustrialRoof58} from '../src/engine/industrial58.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const read=name=>JSON.parse(fs.readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const city=read('rs-buildings-3d'),bu=read('rs-bu');
const original=structuredClone(bu);
useMeasuredHeights(city,bu,read('rs-scan-facades').facades,read('rs-height-estimates'));
assert.deepEqual(bu,original);
const projected=city.filter(b=>b.industrialRoof);
console.log('Roof profiles',projected.map(b=>b.i));
assert.equal(projected.length,35);
for(const [id,peak] of [[1217,20.48],[5070,8.81],[4107,12.4],[3872,6.45],[4110,7.17],[4171,15.7]]){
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
  if(b.i===1217){
    const t=-64.587*Math.PI/180,tx=Math.cos(t),tz=Math.sin(t);
    const origin=Math.min(...b.p.map(([x,z])=>x*tx+z*tz));
    const spans=new Set();
    let redArea=0;
    industrialRoof(b,{addTri(key,a,c,d){
      if(key==='plasterClean')return;
      const area=((c[2]-a[2])*(d[0]-a[0])-(c[0]-a[0])*(d[2]-a[2]))/2;
      if(key==='roofTerra'){
        assert.ok(area>0);
        redArea+=area;
      }else{
        assert.equal(key,'roofFlatWhite');
        for(const [x,y,z] of [a,c,d]){
          assert.ok(y-17<=15.53+1e-6);
          if(y-17>15.4)spans.add(+(x*tx+z*tz-origin).toFixed(2));
        }
      }
    }},b.h+17,b.r);
    assert.deepEqual([...spans].sort((a,b)=>a-b),[11.55,28.1,44.88]);
    assert.ok(Math.abs(redArea-10.81*6.1)<1e-6,'local hip only');
  }
  if(b.i===3872){
    // Both pale strips must cover exactly one metre either side of
    // their respective ridge. Their projected area is part of the roof.
    assert.equal(b.r,'roofFlatWhite');
    assert.equal(b.h,5.04);
    const theta=128.273*Math.PI/180;
    const project=(x,z)=>x*Math.cos(theta)+z*Math.sin(theta);
    const origin=Math.min(...b.p.map(([x,z])=>project(x,z)));
    const limits=new Map();
    plan=walls=0;peak=-Infinity;
    const measured={addTri(key,a,c,d,...args){
      builder.addTri(key,a,c,d,...args);
      if(key==='plasterClean')return;
      assert.equal(key,b.r);
      const tone=args[4];
      assert.ok(tone.length===3&&tone.every(Number.isFinite));
      const u=[a,c,d].map(([x,,z])=>project(x,z)-origin);
      const centre=(u[0]+u[1]+u[2])/3;
      const ridge=centre<12.75?6.5:19.25;
      if(Math.abs(centre-ridge)<1){
        assert.ok(u.every(x=>Math.abs(x-ridge)<=1+1e-6));
        const [l,r]=limits.get(ridge)??[Infinity,-Infinity];
        limits.set(ridge,[Math.min(l,...u),Math.max(r,...u)]);
        assert.ok(tone.every(v=>v>.7));
      }else assert.ok(tone.some(v=>v<.5));
    }};
    assert.equal(renderIndustrialRoof57(b,measured,b.h+17,b.r),true);
    assert.ok(Math.abs(plan-area)<1e-5&&walls>0);
    assert.ok(Math.abs(peak-17-6.45)<1e-6);
    for(const ridge of [6.5,19.25]){
      const [l,r]=limits.get(ridge);
      assert.ok(Math.abs(l-ridge+1)<1e-6&&Math.abs(r-ridge-1)<1e-6);
    }
  }
}
// Additive stacks must not replace the two measured roof sections.
for(const [id,render,edge,stacks] of [
  [4110,renderIndustrialRoof57,3,[[25.86,8.44],[68.48,8.60]]],
  [2803,renderIndustrialRoof58,12,[[1.65,7.91],[21.64,7.91],[40.13,7.91],[-1.40,6.21]]]
]){
  const b=city.find(b=>b.i===id),[x,z]=b.p[edge],[a,c]=b.p[edge+1];
  const L=Math.hypot(a-x,c-z),caps=[];
  const builder={addQuad(key,...args){
    const p=args.slice(0,4);
    assert.ok(p.flat().every(Number.isFinite));
    if(!p.every(q=>q[1]===p[0][1]))return;
    const mid=p.reduce((sum,[u,,v])=>sum+((u-x)*(a-x)+(v-z)*(c-z))/L,0)/4;
    caps.push([mid,p[0][1]-17]);
  }};
  assert.equal(render(b,builder,17+b.h,id===4110?b.r:undefined),false);
  for(const [u,h] of stacks){
    const heights=caps.filter(([x])=>Math.abs(x-u)<1e-6).map(([,y])=>y);
    assert.ok(Math.abs(Math.max(...heights)-h)<1e-6,'stack '+id+' at '+u);
  }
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
