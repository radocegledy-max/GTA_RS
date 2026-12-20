import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {SpatialCollisionGrid} from '../src/engine/city.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {localFacade47} from '../src/engine/retail47.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {prepareNova74,renderNova74} from '../src/engine/nova74.js';
import {novaBoards74} from '../src/engine/novaBoards74.js';
import {createTourBoards} from '../src/engine/adstudio.js';

const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const all=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem')),grid=new SpatialCollisionGrid(),scan=get('rs-scan-facades');
const survey=get('rs-bu'),estimates=get('rs-height-estimates');
const close=(a,b)=>assert.ok(Math.abs(a-b)<.001,a+' vs '+b);
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k})});
for(const [id,H,crest,edge]of [[3157,4.32,6.40,1],[3158,3.46,4.49,2]]){
  const b=all.find(q=>q.i===id),old=structuredClone(b);
  const blocked={...old,zbgis:true};
  prepareNova74([blocked]);assert.equal(blocked.nova74,undefined);
  const prepare=()=>useMeasuredHeights([b],survey,scan.facades,estimates);
  prepare();const saved=structuredClone(b);prepare();assert.deepEqual(saved,b);
  for(const k of ['i','p','f','yg','y0','x'])assert.deepEqual(b[k],old[k]);
  assert.equal(b.c,'industrial');assert.equal(b.r,'roofTerra');assert.equal(b.estimate.source,'scan');
  close(b.h,H);close(b.surveyRidge,crest);
  for(const delta of [{i:0},{p:b.p.slice(1)},{f:[1,1,1,0]},{square:true},{h:12},{zbgis:true},{ho:[b.p]},{rf:{m:'flat'}}])
    assert.equal(renderNova74({...b,...delta}),false);
  const base=b.yg+.14,f=localFacade47(b,edge,null,base);
  const depth=([x,,z])=>(x-f.x)*f.n[0]+(z-f.z)*f.n[2];
  let top=-Infinity,total=0,ridge=0,glass=0;
  function face(k,p){
    assert.ok(p.flat().every(Number.isFinite));
    top=Math.max(top,...p.map(q=>q[1]-base));
    if(k==='winGlassModern'){
      assert.ok(p.every(q=>q[1]-base>2&&q[1]-base<3.11));
      glass++;
    }
    if(k.endsWith('roofTerra')){
      const A=area(p.map(([x,,z])=>[x,z]));assert.ok(A>0);
      total+=A;
      if(p.filter(q=>Math.abs(q[1]-base-b.surveyRidge)<1e-6).length===2)ridge++;
      for(const q of p){
        const d=-depth(q),run=id===3157?Math.min(d,15.26335-d):d;
        assert.ok(Math.abs((q[1]-base-H)-run*(id===3157 ? .27164 : .17209))<.015);
      }
    }
  }
  buildLoD3Buildings([b],dem,mats,{
    addTri(k,a,c,d){face(k,[a,c,d]);},
    addQuad(k,a,c,d,e){face(k,[a,c,d,e]);},
    addPanel(){assert.fail('automatic window grid');}
  },grid,scan);
  close(top,crest);close(total,area(b.p));
  assert.equal(ridge,id===3157?2:1);assert.equal(glass,id===3157?2:0);
  assert.ok(grid.contains(...f.at(5,-3)));
  if(id===3157){
    assert.ok(grid.contains(...f.at(7.5,2.095)));
    assert.ok(!grid.contains(...f.at(7.5,1))&&!grid.contains(...f.at(7.5,2.6)));
  }
  console.log({id,top,total,glass});
}

const ads=all.find(q=>q.i===3158),f=localFacade47(ads,2,null,ads.yg+.14);
assert.equal(new Set(novaBoards74.map(s=>s.id)).size,3);
const text=[];
// The Sedliacka graphic is fetched by the same scene. This fixture
// keeps image loading pending, as in tour_boards_test.
globalThis.Image=class Image{};
globalThis.document={createElement(type){
  assert.equal(type,'canvas');
  return {getContext(){return {
    createLinearGradient:()=>({addColorStop(){}}),measureText:()=>({width:700}),
    beginPath(){},lineTo(){},stroke(){},fill(){},arc(){},save(){},restore(){},translate(){},scale(){},
    fillRect(){},strokeRect(){},fillText(msg){text.push(msg);}
  };}};
}};
const scene=new THREE.Scene(),tour=createTourBoards({scene,dem,repaint(){}});
try{
  await tour.ready;
  const rects=[];
  for(const [i,s]of novaBoards74.entries()){
    const u=i?6.89:2.9,y=[2.36,2.695,2.025][i];
    const [x,z]=f.at(u,.145);
    close(x,s.x);close(z,s.z);close(Math.sin(s.rotY),f.n[0]);close(Math.cos(s.rotY),f.n[2]);
    close(dem.heightAt(x,z)+s.yOff,ads.yg+.14+y);
    assert.ok(s.builtin&&s.enabled&&s.gable);
    let mesh;scene.traverse(o=>{if(o.userData?.adSlotId===s.id)mesh=o;});
    assert.ok(mesh);assert.equal(mesh.userData.vacant,i===1);
    const frame=mesh.parent.children.find(o=>o.geometry?.type==='BoxGeometry');
    const {width:w,height:h}=frame.geometry.parameters;
    close(w,s.w+.03);close(h,s.h+.03);
    assert.ok(u>w/2&&u+w/2<f.L-.2&&y+h/2<ads.h-.16);
    for(const [a,b,c,d]of rects)assert.ok(Math.abs(u-a)>(w+c)/2||Math.abs(y-b)>(h+d)/2);
    rects.push([u,y,w,h]);
  }
  assert.ok(text.includes('PREDAJ A SERVIS ZÁHRADNEJ TECHNIKY'));
  assert.ok(text.includes('KORUNA MARKET')&&text.includes('ROSMONT'));
}finally{
  tour.dispose();delete globalThis.document;delete globalThis.Image;
}
