import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {prepareFoldedRoofs60} from '../src/engine/foldedRoofs60.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
const scan=read('rs-scan-facades'),photos=new Set(scan.photoKeys);
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
const before=new Map(models.map(b=>[b.i,structuredClone(b)]));
useMeasuredHeights(models,read('rs-bu'),scan.facades,read('rs-height-estimates'));
import {houseLayout} from '../src/engine/houseSurvey.js';

const houses=models.filter(b=>b.foldedRoof60);
assert.deepEqual(houses.map(b=>b.i).sort(),[1560,2470]);
const snapshot=structuredClone(houses);
prepareFoldedRoofs60(houses);
assert.deepEqual(houses,snapshot);
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k})});
for(const b of houses){
  const first=b.i===1560,edge=first?0:2,base=b.yg+.14;
  assert.equal(b.h,first?3.49:4.36);
  assert.equal(b.surveyRidge,first?7.93:7.81);
  assert.deepEqual(b.p,before.get(b.i).p);
  const pts=[],cols=[],tips=[],gable=[];
  let peak=-Infinity,structure=-Infinity,projected=0,faces=0,aerial=false;
  const [x,z]=b.p[edge],[a,c]=b.p[edge+1],L=Math.hypot(a-x,c-z);
  const local=([u,y,v])=>[((u-x)*(a-x)+(v-z)*(c-z))/L,y-base,((v-z)*(a-x)-(u-x)*(c-z))/L];
  const lower=houseLayout(b,edge,L,()=>0);
  assert.equal(lower.length,first?2:4);
  if(!first)assert.deepEqual(b.westGates[2].map(({l,r,t})=>[l,r,t]),[[11.44,14.33,2.02]]);
  const collect=(name,p)=>{
    assert.ok(p.flat().every(Number.isFinite));
    const top=Math.max(...p.map(v=>v[1]-base));
    peak=Math.max(peak,top);
    if(!aerial)structure=Math.max(structure,top);
    if(p.length===3&&/^(rs_)?roof/.test(name)){
      const [[x,,z],[u,,v],[a,,c]]=p;
      const area=Math.abs((u-x)*(c-z)-(v-z)*(a-x))/2;
      assert.ok(area>.002);
      projected+=area;
      faces++;
      tips.push(top);
    }
    if(name==='winGlassModern'&&top>b.h+.1&&p.every(q=>Math.abs(local(q)[2]+.15)<1e-5)){
      pts.push(...p.map(local));
    }
  };
  buildLoD3Buildings([b],dem,mats,{
    antennaPass(flag){aerial=flag;},
    addQuad(k,a,b,c,d){collect(k,[a,b,c,d]);},
    addTri(k,a,b,c){collect(k,[a,b,c]);},
    addPanel(k,p,uv,indices){
      collect(k,p);
      if(!p.every(q=>Math.abs(local(q)[2])<1e-5))return;
      const bottom=Math.min(...p.map(q=>q[1]-base));
      if(Math.abs(bottom-b.h)<1e-5)gable.push(p);
      assert.ok(indices.length>0&&indices.every(j=>j<p.length));
    }
  },{addPolygon(p){cols.push(p);}},scan);
  assert.deepEqual(cols,[b.p]);
  const area=Math.abs(b.p.reduce((s,[x,z],i)=>{
    const [a,c]=b.p[(i+1)%b.p.length];
    return s+(x*c-z*a)/2;
  },0));
  assert.equal(faces,b.roof46.t.length);
  assert.ok(Math.abs(projected-area)<1e-5,b.i+' roof area '+projected);
  assert.ok(Math.abs(Math.max(...tips)-b.surveyRidge)<1e-5);
  assert.ok(Math.abs(peak-(first?9.97:9.07))<1e-5,b.i+' peak '+peak);
  assert.ok(Math.abs(structure-(first?7.93:9.07))<1e-5);
  assert.equal(aerial,false);
  assert.equal(gable.length,1);
  assert.equal(pts.length,first?4:8);
  const holes=first?[[7.89,8.98,4.62,5.16]]:[[5.36,5.97,5.23,6.08],[6.44,7.01,5.23,6.08]];
  for(const [l,r,s,t] of holes){
    for(const [u,y] of [[l,s],[r,s],[l,t],[r,t]])
      assert.ok(pts.some(([a,c])=>Math.hypot(a-u,c-y)<1e-5));
  }
  console.log(b.i,'roof triangles',faces,'highest point',peak,'attic windows',holes.length);
}
