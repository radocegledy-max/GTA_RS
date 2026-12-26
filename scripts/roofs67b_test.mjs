// v67b: roofs built from the planes of the airborne scan itself (roof-fixes67b.json) for the houses the
// parametric round 67 could not describe, for garages and ancillary buildings up to 80 m2, and for the
// individually measured roofs where both the scan and the 2024 orthophoto show another form.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {applyFootprintShifts54} from '../src/engine/footprintShifts54.js';
import {useAerialGround} from '../src/engine/aerialGround.js';
import {useAerialBuildings} from '../src/engine/aerialBuildings.js';
import {useRoofFixes53} from '../src/engine/roofFixes53.js';
import {useRoofFixes54} from '../src/engine/roofFixes54.js';
import {useHandModels56} from '../src/engine/handModels56.js';
import {useRoofFixes58} from '../src/engine/roofFixes58.js';
import {useDepot63} from '../src/engine/depot63.js';
import {useGymnasium60} from '../src/engine/gymnasium60.js';
import {useHouse1635} from '../src/engine/house1635_60.js';
import {useRoofFixes67,roofFixes67b,roofAt67} from '../src/engine/roofFixes67.js';
import data from '../src/data/roof-fixes67b.json' with {type:'json'};
import data67 from '../src/data/roof-fixes67.json' with {type:'json'};

const read=n=>JSON.parse(readFileSync(new URL(`../public/data/${n}.json`,import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
applyFootprintShifts54(models,dem);
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates'));
useAerialGround(dem,models);
useAerialBuildings(models);
useRoofFixes53(models);
useRoofFixes54(models);
useHandModels56(models);
useRoofFixes58(models);
useDepot63(models);
useGymnasium60(models);
useHouse1635(models);
const before=new Map(models.filter(b=>data.roofs[b.i]).map(b=>[b.i,b.h]));
useRoofFixes67(models);
const byId=new Map(models.filter(b=>b.partOf==null).map(b=>[b.i,b]));
const ids=Object.keys(data.roofs);
const area=p=>{let a=0;for(let i=0;i<p.length;i++){const [x,z]=p[i],[u,w]=p[(i+1)%p.length];a+=x*w-u*z;}return a/2;};
const key=(x,z)=>x.toFixed(4)+','+z.toFixed(4);

test('every entry is one building with its own scan numbers',()=>{
  assert.equal(roofFixes67b,data.roofs);
  assert.ok(ids.length>=300,`${ids.length} entries`);
  let houses=0,others=0;
  for(const id of ids){
    const f=data.roofs[id],b=byId.get(+id);
    assert.ok(b,`building ${id}`);
    assert.ok(!data67.roofs[id],`${id} is not in both rounds`);
    assert.ok(['house','garage','ancillary'].includes(b.c),`${id}: ${b.c}`);
    b.c==='house'?houses++:others++;
    if(b.c!=='house')assert.ok(Math.abs(area(b.p))<=80,`${id}: outbuilding up to 80 m2`);
    assert.equal(f.v.length%3,0);assert.equal(f.t.length%3,0);
    assert.ok(f.t.length/3<=170,`${id}: ${f.t.length/3} triangles`);
    assert.ok(f.n>=0&&f.n<=f.t.length/3);
    assert.ok(f.t.every(k=>Number.isInteger(k)&&k>=0&&k<f.v.length/3));
    const l=f.lidar;
    assert.ok(l.n>=40&&(l.fit<=40||f.floor)&&l.was-l.fit>=10&&l.fit<=.75*l.was+1,`${id}: fit ${l.fit} was ${l.was}`);
    assert.equal(l.s.length,6);
    assert.equal(b.roofFix67,f);
    assert.equal(b.roofMesh53.t.length,f.t.length/3);
  }
  assert.ok(houses>=150&&others>=100,`${houses} houses, ${others} outbuildings`);
});

test('the pitched faces cover the plan once, none is turned over, steps are walled',()=>{
  for(const id of ids){
    const f=data.roofs[id],b=byId.get(+id),A=area(b.p),sign=Math.sign(A),count=f.t.length/3-f.n;
    const P=k=>[f.v[3*k],f.v[3*k+1],f.v[3*k+2]];
    let sum=0;const edges=new Map(),steep=new Set();
    for(let i=0;i<count;i++){
      const [a,c,e]=[0,1,2].map(j=>P(f.t[3*i+j]));
      const d=((c[0]-a[0])*(e[1]-a[1])-(e[0]-a[0])*(c[1]-a[1]))/2;
      assert.ok(d*sign>0,`${id}: triangle ${i} is turned over or empty`);
      sum+=d;
      for(const [p,q] of [[a,c],[c,e],[e,a]]){
        const k=[key(p[0],p[1]),key(q[0],q[1])],name=k[0]<k[1]?k.join('|'):k[1]+'|'+k[0];
        if(!edges.has(name))edges.set(name,[]);
        edges.get(name).push(k[0]<k[1]?[p[2],q[2]]:[q[2],p[2]]);
      }
    }
    assert.ok(Math.abs(sum-A)<=.005*Math.abs(A)+.02,`${id}: faces ${sum.toFixed(2)} m2, plan ${A.toFixed(2)} m2`);
    for(let i=count;i<f.t.length/3;i++){
      const q=[0,1,2].map(j=>P(f.t[3*i+j])),k=[...new Set(q.map(p=>key(p[0],p[1])))].sort();
      assert.equal(k.length,2,`${id}: step face ${i} is vertical`);
      steep.add(k.join('|'));
    }
    for(const [name,list] of edges){
      assert.ok(list.length<=2,`${id}: edge ${name} carries ${list.length} faces`);
      if(list.length<2)continue;
      const gap=Math.max(Math.abs(list[0][0]-list[1][0]),Math.abs(list[0][1]-list[1][1]));
      if(gap>.031)assert.ok(steep.has(name),`${id}: open step of ${gap.toFixed(2)} m at ${name}`);
    }
  }
});

test('the roof passes through the returns of the scan stored with it',()=>{
  const all=[];
  for(const id of ids){
    const f=data.roofs[id];let ok=0;
    for(const [x,z,y] of f.lidar.s){
      const h=roofAt67(f,x,z);
      assert.ok(Number.isFinite(h),`${id}: no roof at ${x},${z}`);
      // where a measured wall head is kept the roof may stay flat above a lower part of the house
      if(Math.abs(h-y)<=.6||(f.floor&&Math.abs(h-f.h)<.01&&y<h))ok++;
      if(!f.floor)all.push(Math.abs(h-y));
    }
    assert.ok(ok>=(f.floor?3:4),`${id}: ${ok} of 6 returns within 0.6 m`);
  }
  all.sort((a,b)=>a-b);
  assert.ok(all[all.length>>1]<=.15,`median ${all[all.length>>1]}`);
  assert.ok(all[Math.floor(all.length*.9)]<=.5,`p90 ${all[Math.floor(all.length*.9)]}`);
});

test('measured walls stay; a wall is lowered or raised only where nothing was measured on it',()=>{
  let kept=0;
  for(const id of ids){
    const f=data.roofs[id],b=byId.get(+id),low=Math.min(...b.roofMesh53.v.map(v=>v[2]));
    if(f.keep){
      kept++;
      assert.equal(b.h,before.get(+id),`${id}: wall head kept`);
      assert.ok(low>=b.h-.021,`${id}: roof ${low} under the wall head ${b.h}`);
    }else{
      assert.equal(b.h,f.h);
      assert.ok(!b.sectionWindows&&!b.homeDoors,`${id}: openings measured on the walls`);
      assert.ok(f.h>=(b.c==='house'?1.9:1.6),`${id}: eave ${f.h}`);
    }
    if(f.note)assert.ok(f.keep,`${id}: a roof measured earlier keeps its walls`);
  }
  assert.ok(kept>=10,`${kept} kept wall heads`);
});

test('no roof changes next to an advertising surface',()=>{
  const ads=read('rs-ad-surfaces90');
  for(const id of ids){
    const b=byId.get(+id),cx=b.p.reduce((s,p)=>s+p[0],0)/b.p.length,cz=b.p.reduce((s,p)=>s+p[1],0)/b.p.length;
    const r=Math.max(...b.p.map(p=>Math.hypot(p[0]-cx,p[1]-cz)))+2.5;
    for(const a of ads)assert.ok(Math.hypot(a.x-cx,a.z-cz)>r,`${id}: ad surface ${a.id??''} at the building`);
  }
});

test('house 2879: the gable strips above the kept wall carry the surveyed paint',()=>{
  const f=data67.roofs[2879],b=byId.get(2879);
  assert.equal(b.h,3.93);
  assert.equal(f.wt[0],'c4bbb0');
});
