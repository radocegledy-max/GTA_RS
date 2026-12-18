// Exercise the installed heights, collider and material paths used by the game.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import sections from '../src/data/airborne-roofs.json' with {type:'json'};
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {prepareAirborneRoofs} from '../src/engine/airborneRoofs.js';
import {prepareRoof4516} from '../src/engine/roof4516.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const models=read('rs-buildings-3d');
const plans=new Map(models.map(b=>[b.i,structuredClone(b.p)]));
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];
  return a+x*v-z*u;
},0)/2);
const close=(a,b,id)=>assert.ok(Math.abs(a-b)<1e-5,id+' '+a+' vs '+b);
useMeasuredHeights(models,read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates'));
const adjusted=models.filter(b=>b.airborneRoof||b.office4516);
assert.equal(adjusted.length,Object.keys(sections).length+1);
const saved=structuredClone(adjusted);
prepareAirborneRoofs(adjusted);
prepareRoof4516(adjusted);
assert.deepEqual(saved,adjusted);

let triangles=0;
for(const b of adjusted){
  const id=b.i,fit=sections[id];
  assert.deepEqual(plans.get(id),b.p);
  assert.equal(b.estimate.source,'scan');
  assert.equal(b.h,fit?.eave??11.49);
  assert.equal(b.surveyRidge,fit?.top??13.95);
  if(b.office4516)assert.equal(id,4516);
  else assert.ok(fit && fit.within50/fit.tested>=.7 && fit.medianCm<=23);
  for(const delta of [0,1.2]){
    let peak=-Infinity,projected=0,windows=0,doors=0;
    const colliders=[];
    const grid={addPolygon(p){colliders.push(p)},addOrientedBox(){}};
    buildLoD3Buildings([{...b,h:b.h+delta,s:null}],dem,mats,{
      addPanel(){},
      addQuad(k,a,c,d,e){
        assert.ok([a,c,d,e].flat().every(Number.isFinite),id);
        if(k==='winGlassModern')windows++;
        if(k==='glassCurtain')doors++;
      },
      addTri(k,p,q,r,u,v,w){
        if(!k.toLowerCase().includes('roof') || k==='roofSoffit')return;
        assert.ok([p,q,r,u,v,w].flat().every(Number.isFinite),id);
        const vertices=[p,q,r];
        const footprint=area(vertices.map(([x,,z])=>[x,z]));
        assert.ok(footprint>1e-9,id);
        projected+=footprint;
        peak=Math.max(peak,p[1],q[1],r[1]);
        triangles++;
        if(!fit)return;
        const [cx,cz]=fit.origin,[theta,d,h,a,c]=fit.section;
        // Check the plane even between vertices to catch triangles straddling a ridge.
        const center=p.map((n,i)=>(n+q[i]+r[i])/3);
        for(const [x,y,z] of [...vertices,center]){
          const s=(x-cx)*Math.cos(theta)+(z-cz)*Math.sin(theta)-d;
          const height=Math.min(fit.top,Math.max(fit.eave+.035,h+s*(s<0?a:-c)));
          close(y-b.yg-.14,height+delta,id);
        }
      }
    },grid,null);
    // On Malohontská the four short approaches have independent
    // ground collisions outside the original airborne roof polygon.
    if(id===2384){
      assert.deepEqual(colliders[0],b.p);
      assert.equal(colliders.length,5);
      const depths=colliders.slice(1).map(steps=>{
        assert.equal(steps.length,4);
        const [p,q]=steps;
        return Math.round(1000*Math.hypot(p[0]-q[0],p[1]-q[1]));
      });
      assert.deepEqual(depths.sort((x,y)=>x-y),[992,992,1312,1312]);
    }else assert.deepEqual(colliders,[b.p]);
    close(projected,area(b.p),id);
    // Published crest elevations are rounded to centimetres.
    if(fit)close(Math.round((peak-b.yg-.14-delta)*100)/100,fit.top,id);
    else close(peak-b.yg-.14,13.95*(1+delta/b.h),id);
    if(b.office4516){
      assert.equal(windows,62);
      assert.equal(doors,1);
    }
  }
}
const protectedModels=[{i:2228,square:true},{i:2228,ho:[[]]},{i:2228,zbgis:true},{i:0}];
const before=structuredClone(protectedModels);
prepareAirborneRoofs(protectedModels);
assert.deepEqual(protectedModels,before);
console.log({roofs:adjusted.length,triangles});
