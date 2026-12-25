// Roofs fitted building by building to the airborne scan (v53).
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useAerialGround} from '../src/engine/aerialGround.js';
import {useAerialBuildings} from '../src/engine/aerialBuildings.js';
import {useRoofFixes53,roofMesh53,roofHeight53,roofFixes53} from '../src/engine/roofFixes53.js';
import albedo from '../src/data/roof-albedo.json' with {type:'json'};

const read=n=>JSON.parse(readFileSync(new URL(`../public/data/${n}.json`,import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates'));
useAerialGround(dem,models);
useAerialBuildings(models);
const before=new Map(models.map(b=>[b.i,{h:b.h,m:b.rf?.m,keys:Object.keys(b)}]));
const applied=useRoofFixes53(models);
const byId=new Map(models.map(b=>[b.i,b]));
const area=p=>Math.abs(p.reduce((s,[x,z],i)=>{const [a,c]=p[(i+1)%p.length];return s+x*c-a*z;},0))/2;

test('every entry belongs to one drawn building and carries its own measurement',()=>{
  const ids=Object.keys(roofFixes53);
  assert.ok(ids.length>1200);
  assert.equal(applied,ids.length);
  for(const id of ids){
    const f=roofFixes53[id],b=byId.get(+id);
    assert.ok(b,id);
    assert.ok(f.q||f.m,id);
    if(f.q){
      assert.ok(f.lidar.n>=30&&f.lidar.fit<=45&&f.lidar.was>f.lidar.fit,`${id} ${JSON.stringify(f.lidar)}`);
      assert.ok(f.lidar.eave>=1.5&&f.lidar.ridge>=f.lidar.eave&&f.lidar.ridge<40,id);
    }
    if(f.m){
      assert.ok(albedo[f.m],id);
      assert.equal(f.c.length,3);assert.equal(f.rgb.length,3);
      assert.deepEqual(b.photoRoof,f.c.map(v=>v/1000));
    }
  }
});

test('the mesh covers the whole plan once and walls end under it',()=>{
  let meshes=0;
  for(const [id,f] of Object.entries(roofFixes53)){
    if(!f.q)continue;
    const b=byId.get(+id);
    assert.ok(b.h>1.5&&b.h<40,`${id} ${b.h}`);
    if(f.q.length===1&&f.q[0].t==='f'){assert.equal(b.rf.m,'flat');assert.equal(b.h,f.q[0].y);continue;}
    meshes++;
    const {v,t,steep}=b.roofMesh53;
    assert.ok(t.length>0&&steep.length===t.length,id);
    let sum=0;
    for(const tri of t){
      const [p,q,r]=tri.map(k=>v[k]);
      for(const c of [p,q,r])assert.ok(c.every(Number.isFinite),id);
      sum+=Math.abs((q[0]-p[0])*(r[1]-p[1])-(r[0]-p[0])*(q[1]-p[1]))/2;
    }
    const plan=area(b.p);
    assert.ok(Math.abs(sum-plan)<Math.max(.6,.03*plan),`${id} mesh ${sum.toFixed(1)} plan ${plan.toFixed(1)}`);
    const wall=new Set(t.flatMap((tri,n)=>steep[n]?tri:[]));
    for(const [n,[x,z,y]] of v.entries())assert.ok(y>=b.h-.01&&(wall.has(n)||Math.abs(y-roofHeight53(f.q,x,z))<.06),`${id} ${y}`);
    assert.ok(b.rise>=0&&b.rise<10&&Math.abs(b.surveyRidge-b.h-b.rise)<1e-9,id);
  }
  assert.ok(meshes>600);
});

test('hand-modelled and ground-surveyed roofs are left alone',()=>{
  for(const id of [2022,2355,5847,2652,2985,2605,2178])assert.equal(roofFixes53[id],undefined);
  for(const [id,f] of Object.entries(roofFixes53)){
    const was=before.get(+id);
    for(const key of ['roof46','roofMesh44','cloudRoof90','airborneRoof','sectionEave','garageSlope','series','blockHeight','surveyWings'])
      assert.ok(!was.keys.includes(key),`${id} ${key}`);
  }
});

test('the hall at K. Mikszátha is a low white barrel vault',()=>{
  const f=roofFixes53[4276],b=byId.get(4276);
  assert.equal(f.q[0].t,'b');
  assert.equal(f.m,'roofFlatWhite');
  assert.ok(Math.abs(f.lidar.eave-5.2)<.3&&Math.abs(f.lidar.ridge-5.9)<.2);
  assert.ok(b.rise>.4&&b.rise<1);
});

test('a gable falls to both eaves and a hip to all four',()=>{
  const p=[[0,0],[10,0],[10,6],[0,6]];
  const gable=roofMesh53([{t:'g',o:[5,3],a:[1,0],y:5,s:[.5,.5]}],p);
  assert.equal(Math.max(...gable.v.map(q=>q[2])),5);
  assert.equal(Math.min(...gable.v.map(q=>q[2])),3.5);
  assert.equal(gable.v.filter(q=>q[2]===5).length,2);
  const hip=roofMesh53([{t:'h',o:[5,3],a:[1,0],y:5,s:[.5,.5],hip:[.5,2]}],p);
  for(const [x,z] of p)assert.ok(Math.abs(roofHeight53([{t:'h',o:[5,3],a:[1,0],y:5,s:[.5,.5],hip:[.5,2]}],x,z)-3.5)<1e-9);
  assert.equal(hip.t.length,6);
  const step=roofMesh53([{t:'f',o:[0,0],y:6,cut:[[1,0,4]],top:6},{t:'f',o:[0,0],y:3,cut:[[-1,0,-4]],top:3}],p);
  assert.ok(step.steep.some(Boolean));
  assert.ok(Math.abs(roofHeight53([{t:'f',o:[0,0],y:6,cut:[[1,0,4]],top:6},{t:'f',o:[0,0],y:3,cut:[[-1,0,-4]],top:3}],2,3)-6)<1e-9);
});
