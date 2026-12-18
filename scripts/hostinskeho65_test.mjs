import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {prepareHostinskeho65,renderHostinskeho65} from '../src/engine/hostinskeho65.js';
import {hostinskehoBoards65} from '../src/engine/hostinskehoBoards65.js';
import {localFacade47} from '../src/engine/retail47.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {SpatialCollisionGrid} from '../src/engine/city.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem'));
const atlas=get('rs-scan-facades');
addOutbuildings(models,get('rimavska-sobota-osm').buildings,dem);
const before=structuredClone(models.find(b=>b.i===3208));
const mats=new Proxy({lidlHostinskeho65:new THREE.MeshStandardMaterial({map:new THREE.Texture()})},
  {get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k})});
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
const close=(a,b)=>assert.ok(Math.abs(a-b)<.001,a+' vs '+b);
useMeasuredHeights(models,get('rs-bu'),atlas.facades,get('rs-height-estimates'));
const blocks=models.filter(b=>b.hostinskeho65);
assert.deepEqual(blocks.map(b=>b.i),[3208]);
const b=blocks[0],base=b.yg+.14;
for(const k of ['i','c','p','f','yg','y0','w','zbgis'])assert.deepEqual(b[k],before[k]);
const copy=structuredClone(b);prepareHostinskeho65([b]);assert.deepEqual(b,copy);
assert.equal(b.h,6.25);assert.equal(b.surveyRidge,7.49);assert.equal(b.rf.m,'shed');
for(const change of [{h:4},{rf:{m:'flat'}},{ho:[b.p]},{p:b.p.slice(1)},{f:[1]},{i:0}])
  assert.equal(renderHostinskeho65({...b,...change},null,base),false);
const grid=new SpatialCollisionGrid(),f=b.p.map((p,i)=>localFacade47(b,i,null,base));
const slopes=[],badges=[],openings=[],mast=[],roof=[];
let aerial=false;
let footprint=0,light=0,glass=0,overhang=0,top=-Infinity;
function measure(k,p){
  assert.ok(p.flat().every(Number.isFinite));
  if(aerial){
    assert.equal(k,'anthraciteMetal');
    assert.equal(p.length,4);
    mast.push(p);
  }else top=Math.max(top,...p.map(q=>q[1]-base));
  const [v,w,t]=p.map(q=>new THREE.Vector3(...q));
  assert.ok(w.sub(v).cross(t.sub(v)).length()>1e-8,'degenerate '+k);
  if(k===b.r||k==='rs_'+b.r){
    footprint+=area(p.map(([x,,z])=>[x,z]));
    roof.push(new THREE.Triangle(...p.map(q=>new THREE.Vector3(...q))));
  }
  if(k==='roofSoffit')overhang+=area(p.map(([x,,z])=>[x,z]));
  if(k==='lidlHostinskeho65')badges.push(p);
  if(k==='winGlassModern'){
    glass++;
    if(Math.abs(p[2][1]-p[3][1])>.001)slopes.push(p);
  }
  if(p.length===4&&p.every(q=>Math.abs(q[1]-p[0][1])<.00001)&&
    Math.abs(area(p.map(([x,,z])=>[x,z]))-1.29*4.15)<.00001)light++;
}
buildLoD3Buildings([b],dem,mats,{
  antennaPass(on){assert.notEqual(on,aerial);aerial=on;},
  addTri(k,a,c,d){measure(k,[a,c,d]);},
  addQuad(k,a,c,d,e){measure(k,[a,c,d,e]);},
  addPanel(k,p,uv,ix){
    openings.push(p.slice(4).filter((_,j)=>!(j%4)).map(([x,y,z],i)=>{
      const [u,v,w]=p[6+4*i];return Math.hypot(u-x,w-z);
    }));
    for(let i=0;i<ix.length;i+=3)measure(k,ix.slice(i,i+3).map(j=>p[j]));
  }
},grid,atlas);
assert.deepEqual(openings.map(g=>g.map(v=>+v.toFixed(2))),[[3.59,2.35,1.25,1.2],[3.71],[1.31,2.38,.86]]);
assert.equal(slopes.length,21);
assert.ok(slopes.every(q=>q[2][1]>q[3][1]));
assert.equal(badges.length,3);assert.equal(light,8);assert.ok(glass>=52);
close(footprint,area(b.p)+overhang);close(top,b.surveyRidge);
assert.equal(aerial,false);
const uprights=[[-2.61,353.74,10.26],[-2.69,350.94,9.78],[4.25,358.08,8.98],
  [11.46,362.10,8.98],[17.34,365.62,8.98],[1.87,341.92,8.66],[5.25,335.93,8.34]];
assert.equal(mast.length,6*uprights.length);
assert.equal(roof.length,4);
for(const [i,[u,v,height]] of uprights.entries()){
  const vertices=mast.slice(6*i,6*i+6).flat();
  const tip=Math.max(...vertices.map(p=>p[1]));
  const foot=Math.min(...vertices.map(p=>p[1]));
  close(tip-base,height);
  close(foot-base,b.h-.12);
  const caps=vertices.filter(p=>Math.abs(p[1]-tip)<.001);
  close(caps.reduce((s,p)=>s+p[0],0)/caps.length,u);
  close(caps.reduce((s,p)=>s+p[2],0)/caps.length,v);
  for(const [x,y,z] of caps){
    const ray=new THREE.Ray(new THREE.Vector3(x,y,z),new THREE.Vector3(0,-1,0));
    const cuts=roof.map(t=>ray.intersectTriangle(t.a,t.b,t.c,false,new THREE.Vector3())).filter(Boolean);
    assert.ok(cuts.some(q=>q.y>foot&&q.y-base>b.h&&q.y-base<7.49&&y-q.y>1.3));
  }
}
assert.ok(overhang>8.6&&overhang<9);
const [x,z]=f[1].at(2.96,1);
close(grid.ceilingAlong({x,z},{x,z}),base+3.85);
assert.ok(!grid.contains(x,z)&&grid.contains(...f[1].at(2.96,-1)));
assert.equal(new Set(hostinskehoBoards65.map(s=>s.id)).size,2);
for(const [i,s] of hostinskehoBoards65.entries()){
  const [x,z]=f[2].at([8.25,15.23][i],.16);
  close(x,s.x);close(z,s.z);close(Math.sin(s.rotY),f[2].n[0]);close(Math.cos(s.rotY),f[2].n[2]);
  close(dem.heightAt(x,z)+s.yOff,base+2.08);
  assert.ok(s.builtin&&s.enabled&&s.gable&&!s.title&&!s.imageData);
}
console.log({id:b.i,glass,sloped:slopes.length,skylights:light,footprint,overhang,boards:hostinskehoBoards65.length,uprights:uprights.length});
