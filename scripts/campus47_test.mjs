import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {prepareCampus47} from '../src/engine/campus47.js';
import {DemField} from '../src/engine/dem.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';

const read=n=>JSON.parse(file(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
const survey=read('rs-scan-facades'),bu=read('rs-bu');
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const heights=new Map([[1280,[3.8,4.36,7.72,11]],[1281,[11.19]],[1282,[11.14]],[1283,[3.88]],[1284,[3.68]],
  [3082,[4.32,4.64,8.32]],[2596,[3.8,4.17,6.86,6.95]]]);
const rings=new Map(models.filter(b=>heights.has(b.i)).map(b=>[b.i,structuredClone(b.p)]));
useMeasuredHeights(models,bu,survey.facades,read('rs-height-estimates'));
assert.equal(models.filter(b=>b.campus47).length,heights.size);
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];
  return a+(x*v-z*u)/2;
},0));
for(const [id,peaks] of heights){
  const b=models.find(q=>q.i===id),base=b.yg+.14;
  assert.ok(b.campus47,id);
  const old=structuredClone(b);
  prepareCampus47([b]);
  assert.deepEqual(b,old);
  const levels=new Map(),collisions=[],soffits=[];
  let glass=0,doors=0,holes=0,peak=-Infinity;
  let mast=false,tip=-Infinity,masts=0;
  const collect=vs=>{
    assert.ok(vs.flat().every(Number.isFinite),id);
    for(const p of vs){
      if(mast)tip=Math.max(tip,p[1]-base);
      else peak=Math.max(peak,p[1]-base);
    }
  };
  buildLoD3Buildings([b],dem,mats,{
    antennaPass(on){assert.notEqual(mast,on);mast=on;if(on)masts++;},
    addPanel(k,p){collect(p);holes+=p.length/4-1;},
    addQuad(k,a,c,d,e){collect([a,c,d,e]);glass+=+(k==='winGlassModern');doors+=+(k==='shopGlass');},
    addTri(k,a,c,d){
      collect([a,c,d]);
      if(k!=='roofFlatWhite')return;
      const top=+(a[1]-base).toFixed(2);
      assert.equal(a[1],c[1]);
      assert.equal(c[1],d[1]);
      const proj=area([a,c,d].map(([x,,z])=>[x,z]));
      assert.ok(proj>.0001);
      levels.set(top,(levels.get(top)??0)+proj);
    }
  },{addPolygon(p){collisions.push(p);},addCeiling(p,y){soffits.push(y-base);}},survey);
  assert.deepEqual(b.p,rings.get(id));
  assert.deepEqual([...levels.keys()].sort((a,b)=>a-b),peaks);
  // The three flat decks on Rožňavská still peak at 6.95. A measured
  // rooftop outlet rises another 90 cm above that membrane.
  // The roof access guard extends 50 cm above the 1281 deck.
  assert.ok(Math.abs(peak-(id===2596?7.85:id===1281?11.69:peaks.at(-1)))<.001);
  assert.equal(mast,false);
  assert.equal(masts,id===1280?3:id===1282?1:0);
  if(masts)assert.ok(Math.abs(tip-(id===1280?12.80:12.74))<.001);
  assert.equal(holes,glass+doors);
  assert.deepEqual(collisions[0],b.campus47.collision);
  const roof=[...levels.values()].reduce((s,n)=>s+n,0);
  const extra=id===3082?(12.16-.20)*1.84+(18.30-7.64)*1.98:0;
  assert.ok(Math.abs(roof-area(id===1280?b.p:b.campus47.collision)-extra)<.0001);
  const recess=area(b.p)-area(b.campus47.collision);
  if(id===1280){
    assert.ok(recess>36&&recess<45);
    assert.ok(soffits.length===2&&soffits.every(h=>Math.abs(h-3.24)<.001));
    assert.equal(collisions.length,5);
    assert.ok(collisions.slice(1).every(p=>Math.abs(area(p)-.048)<1e-5));
    assert.equal(doors,3);
    assert.ok(levels.get(7.72)>442);
  }
  if(id===1281){
    assert.ok(recess>25&&recess<27);
    assert.equal(collisions.length,1);
    assert.equal(soffits.length,1);
    assert.ok(Math.abs(soffits[0]-3.83)<.001);
  }
  if(id===1282||id===1284)assert.equal(recess,0);
  if(id===1283||id===1284){
    assert.equal(b.c,'commercial');
    assert.equal(b.use,'publicServices');
    assert.equal(b.rf.m,'flat');
    assert.equal(b.r,'roofFlatWhite');
    assert.equal(doors,0);
  }
  if(id===1283)assert.ok(recess>17&&recess<19);
  if(id===3082){
    // Footprint after fitting the three exposed wings independently.
    assert.ok(Math.abs(recess-71.634845)<.0001);
    for(const [h,m2] of [[4.64,201.2749],[4.32,227.179],[8.32,463.399455]])
      assert.ok(Math.abs(levels.get(h)-m2)<.0001,[h,levels.get(h)]);
    assert.equal(collisions.filter(p=>Math.abs(area(p)-.0081)<.0001).length,2);
    assert.equal(collisions.length,5);
    assert.deepEqual(soffits.map(h=>+h.toFixed(2)).sort(),[2.88,3.19,3.19]);
    assert.equal(doors,1);
  }
  if(id===2596){
    assert.equal(doors,2);
    assert.equal(collisions.length,3);
    assert.ok(collisions.slice(1).every(p=>Math.abs(area(p)-.21*.26)<1e-5));
    assert.ok(recess>180&&recess<240);
    assert.equal(b.campus47.collision.length,16);
  }
  // Four connector faces each have two continuous ribbons instead of six cuts.
  // At 1280 two continuous six-light strips run over the vestibule.
  assert.equal(glass,({1280:196,1281:63,1282:50,1283:1,1284:0,3082:53,2596:52})[id]);
  console.log({id,levels,doors,glass,recess});
}
