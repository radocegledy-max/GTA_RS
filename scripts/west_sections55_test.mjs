import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {prepareWestSections55} from '../src/engine/westSections55.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
const scan=read('rs-scan-facades');
const original=models.filter(b=>[1156,1756].includes(b.i)).map(b=>structuredClone(b.p));
useMeasuredHeights(models,read('rs-bu'),scan.facades,read('rs-height-estimates'));
const blocks=models.filter(b=>b.okruzna55);
assert.deepEqual(blocks.map(b=>b.i),[1156,1756]);
assert.deepEqual(blocks.map(b=>b.p),original);
const snapshot=structuredClone(blocks);
prepareWestSections55(blocks);
assert.deepEqual(blocks,snapshot);
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];
  return a+(x*v-z*u)*.5;
},0));
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k})});
for(const b of blocks){
  const modified={...structuredClone(b),okruzna55:false,sectionEave:null,roof46:null,
    h:b.i===1156?3.8:3.58,rf:{m:'mansard'}};
  modified.p[1][0]+=.1;
  prepareWestSections55([modified]);
  assert.ok(!modified.okruzna55);
  const base=b.yg+.14;
  let max=0,roofMax=0,structure=0,aerial=false,deck=0,low=0,collisions=0,upper=0;
  const collect=(name,p)=>{
    assert.ok(p.flat().every(Number.isFinite));
    const a=area(p.map(([x,,z])=>[x,z]));
    const peak=Math.max(...p.map(v=>v[1]-base));
    if(/^(rs_)?roof/.test(name) && p.length===3){
      assert.ok(a>.00001,b.i+' degenerate roof triangle');
      roofMax=Math.max(roofMax,peak);
      deck+=a;
      if(peak<5)low+=a;
    }
    if(name==='winGlassModern' && b.i===1156 && peak>5){
      upper++;
      assert.ok(peak>=6.6 && peak<=6.73);
    }
    max=Math.max(max,peak);
    if(!aerial)structure=Math.max(structure,peak);
  };
  const builder={antennaPass(active){aerial=active;},addQuad(k,a,b,c,d){collect(k,[a,b,c,d]);},addTri(k,a,b,c){collect(k,[a,b,c]);},addPanel(k,p){collect(k,p);}};
  buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){assert.deepEqual(p,b.p);collisions++;}},scan);
  assert.equal(collisions,1);
  assert.equal(aerial,false);
  assert.ok(Math.abs(roofMax-b.surveyRidge)<1e-5,b.i+' ridge '+roofMax);
  assert.ok(Math.abs(structure-(b.i===1156?9.25:b.surveyRidge))<1e-5,b.i+' structure '+structure);
  assert.ok(Math.abs(max-(b.i===1156?13.65:b.surveyRidge))<1e-5,b.i+' peak '+max);
  assert.ok(Math.abs(deck-area(b.p))<1e-5,b.i+' projected area '+deck+' vs '+area(b.p));
  if(b.i===1156){
    assert.equal(b.h,3.8);
    assert.ok(low>32 && low<44);
    assert.equal(b.westGates[5].length,1);
    assert.equal(b.sectionWindows[8][1].length,3);
    assert.equal(upper,3);
  }else{
    assert.equal(b.roof46.v.filter(([,,h])=>h===9.6).length,2);
    assert.equal(low,0);
  }
  console.log({id:b.i,deck,low,max,upper});
}
