import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {prepareStreetSurvey55,renderStreetFace55,streetSurvey55} from '../src/engine/streetSurvey55.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),survey=read('rs-bu'),atlas=read('rs-scan-facades'),heights=read('rs-height-estimates');
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];
  return a+x*v-z*u;
},0))*.5;

useMeasuredHeights(models,survey,atlas.facades,heights);
const observed=models.filter(b=>b.streetSurvey55);
assert.equal(observed.length,5);
const expectations={2675:[2,7.7039],2758:[4,8.44],2136:[3,7.32],2071:[0,4.67],2145:[8,4.59]};
let roofs=0,panes=0;
for(const b of observed){
  const id=b.i,s=streetSurvey55[id],{roof,frame,points}=b.streetSurvey55;
  assert.ok(points>=400,id);
  if(!s.gate)assert.ok(atlas.facades[id+'_'+s.edge],id);
  else assert.deepEqual(s.gate,id===2145?[1.24,3.62,2.92]:[1.08,3.91,2.54]);
  assert.match(frame,/^\d{10}\.\d{6}$/);
  assert.deepEqual([...b.p[s.edge],...b.p[(s.edge+1)%b.p.length]],s.ends,id);
  assert.equal(roof.crest,expectations[id][1],id);
  assert.equal(b.surveyRidge,roof.crest,id);
  assert.equal(b.sectionEave,b.h,id);
  const check=structuredClone(b);
  prepareStreetSurvey55([check]);
  assert.deepEqual(check,b);
  const original=structuredClone(b);
  Object.assign(original,original.streetSurvey55.previous);
  delete original.streetSurvey55;
  delete original.sectionEave;
  original.p[s.edge][0]+=.09;
  prepareStreetSurvey55([original]);
  assert.equal(original.streetSurvey55,undefined,id);
  assert.equal(renderStreetFace55(original,s.edge),false,id);
  assert.equal(renderStreetFace55({...b,h:b.h+.01},s.edge),false,id);

  // The replacement includes a real half hip, a separate loft hatch and
  // a narrow roof between taller neighbours. Verify every seam and footprint.
  const mates=new Map();
  let total=0;
  for(const tri of roof.t){
    const patch=area(tri.map(i=>roof.v[i]));
    total+=patch;
    assert.ok(patch>1e-5,id+' collapsed facet');
    tri.forEach((v,j)=>{
      const key=[v,tri[(j+1)%3]].sort((a,b)=>a-b).join('/');
      mates.set(key,(mates.get(key)??0)+1);
    });
  }
  assert.ok(Math.abs(total-area(b.p))<(id===2675?.0002:.00001),id+' surface '+total+' footprint '+area(b.p));
  for(const [key,n] of mates){
    assert.ok(n===1 || n===2,id+' duplicate edge');
    if(n===2)continue;
    const pair=key.split('/').map(k=>roof.v[k]);
    assert.ok(b.p.some(([x,z],i)=>{
      const [a,c]=b.p[(i+1)%b.p.length];
      return pair.every(([u,v])=>Math.abs((u-x)*(c-z)-(v-z)*(a-x))<(id===2675?1e-5*Math.hypot(a-x,c-z):1e-6));
    }),id+' unpaired seam '+key);
  }
  if(id===2758)assert.equal(roof.v.filter(v=>v[2]===7.14).length,2);
  if(id===2675){
    assert.deepEqual(roof,b.roof46);
    assert.ok(roof.rawAfter>=3702);
    // Compare the gutter only along street edge 3. The lower rear
    // extension has a separate eave in the denser registered section.
    const [x,z,u,v]=s.ends;
    const gutter=roof.v.filter(([a,c])=>Math.abs((u-x)*(c-z)-(v-z)*(a-x))<1e-4);
    assert.equal(gutter.length,7);
    assert.ok(gutter.every(([, ,h])=>h>=4.26 && h<=4.55));
  }

  const walls=[],glass=[],triangles=[];
  const front={addQuad(key,a,c,d,e,...rest){
    assert.ok(!/scanAtlas|shopGlass/.test(key));
    assert.ok([a,c,d,e,...rest].flat().filter(x=>x!=null).every(Number.isFinite));
    if(key==='winGlassModern')glass.push([a,c,d,e]);
  },addTri(key,a,c,d){assert.ok([a,c,d].flat().every(Number.isFinite));}};
  assert.ok(renderStreetFace55(b,s.edge,front,0,walls));
  assert.equal(glass.length,expectations[id][0],id);
  assert.ok(walls[s.edge].exposed);
  if(id===2758)assert.equal(glass.filter(q=>q[2][1]>5.6).length,2);
  panes+=glass.length;
  let collisions=0;
  buildLoD3Buildings([b],dem,mats,{
    addPanel(){},addQuad(key){assert.ok(!/scanAtlas|shopGlass/.test(key),id);},
    addTri(key,a,c,d){
      if(key===b.r||key==='rs_'+b.r)triangles.push([a,c,d]);
    }
  },{addPolygon(p){assert.deepEqual(p,id===2758?b.p.slice(0,4):b.p);collisions++;}});
  assert.equal(collisions,1,id);
  assert.equal(triangles.length,roof.t.length,id);
  assert.ok(Math.abs(Math.max(...triangles.flat().map(p=>p[1]))-b.yg-.14-roof.crest)<.0001,id);
  roofs+=triangles.length;
}
const again=structuredClone(observed);
useMeasuredHeights(again,survey,atlas.facades,heights);
for(const [i,b] of again.entries()){
  assert.equal(b.h,observed[i].h,b.i);
  assert.equal(b.surveyRidge,observed[i].surveyRidge,b.i);
  assert.deepEqual(b.streetSurvey55.roof,observed[i].streetSurvey55.roof);
}
console.log({models:observed.length,roofs,panes});
