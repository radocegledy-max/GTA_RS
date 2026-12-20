import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
import {hatvanihoShell45} from '../src/engine/publicRoofs45.js';
import {schoolFrontKeys,renderSchoolFront} from '../src/engine/schoolFronts.js';
import {commercialFronts45} from '../src/engine/commercialSurvey45.js';
import {measuredFrontKeys} from '../src/engine/measuredFronts.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';

const read=n=>JSON.parse(file(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
const survey=read('rs-scan-facades');
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
const ids=new Set(), expected=new Map(),previous=new Set(measuredFrontKeys.map(k=>parseInt(k,10)));
let holes=0,classic=0,modern=0,doors=0,gates=0,pics=0;
for(const key of schoolFrontKeys){
  const [id,i]=key.split('_').map(Number);
  assert.ok(!previous.has(id),key);
  assert.ok(!commercialFronts45.includes(key),key);
  const b=hatvanihoShell45(models.find(q=>q.i===id));
  ids.add(id);
  pics+=+(key in survey.facades);
  const before=structuredClone(b);
  let glass=0,cut=0;
  const builder={addQuad(k,...p){
    assert.ok(p.slice(0,8).flat().every(Number.isFinite),key);
    glass+=+['sashPane','winGlassModern','shopGlass','garageWall'].includes(k);
    classic+=+(k==='sashPane');modern+=+(k==='winGlassModern');doors+=+(k==='shopGlass');gates+=+(k==='garageWall');
  },addTri(k,...p){
    assert.ok(p.slice(0,6).flat().every(Number.isFinite),key);
  },addPanel(k,p,uv,index){
    expected.set(JSON.stringify(p),key);
    const area=([u,y,v],[a,h,c],[r,t,s])=>Math.hypot((a-u)*(t-y)-(r-u)*(h-y),(c-v)*(t-y)-(s-v)*(h-y))/2;
    let target=0,actual=0;
    for(let j=0;j<p.length;j+=4){
      const size=area(p[j],p[j+1],p[j+2])+area(p[j+2],p[j+3],p[j]);
      assert.ok(size>0,key);
      target+=j?-size:size;
      if(j)cut++;
    }
    for(let j=0;j<index.length;j+=3)actual+=area(p[index[j]],p[index[j+1]],p[index[j+2]]);
    assert.ok(Math.abs(target-actual)<1e-4,key+' masonry '+target+' vs '+actual);
    assert.ok(p.flat().every(Number.isFinite));
  }};
  assert.ok(renderSchoolFront(b,i,builder,b.yg+.14,dem),key);
  // Red gate and two recessed side bays have opaque backs.
  const opaque=key==='6_1'?1:key==='3322_5'?2:key==='2528_12'?1:0;
  assert.equal(cut,glass+opaque,key);
  holes+=cut;
  assert.deepEqual(b,before);
}
console.log({buildings:ids.size,walls:schoolFrontKeys.length,holes,classic,modern,doors,gates,pics});
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const collisions=new Set();
for(const b of models.filter(q=>ids.has(q.i))){
  const rings=[];
  buildLoD3Buildings([b],dem,mats,{
    addPanel(k,p){expected.delete(JSON.stringify(p));},
    addQuad(){},addTri(){},
  },{addPolygon(p){rings.push(p);if(p===(b.campus47?.collision??b.p))collisions.add(b.i);}},survey);
  if(b.i===3322){
    const [[x,z],[a,c]]=b.p.slice(6),len=Math.hypot(a-x,c-z);
    const at=(u,d)=>[x+(u*(a-x)-d*(c-z))/len,z+(u*(c-z)+d*(a-x))/len];
    const expected=[...b.p.slice(0,7),at(.69,0),at(.69,-2.61),at(35.65,-2.61),at(35.65,0),...b.p.slice(7)];
    assert.equal(rings.length,1);
    assert.equal(rings[0].length,expected.length);
    assert.ok(rings[0].flat().every((v,k)=>Math.abs(v-expected.flat()[k])<1e-8));
    collisions.add(b.i);
  }
  if(b.i===4501){
    assert.deepEqual(rings,[hatvanihoShell45(b).p]);
    collisions.add(b.i);
  }
  if(b.i===2774){
    assert.equal(rings.length,2);
    assert.ok(rings.every(p=>p.length>3&&p!==b.p));
    collisions.add(b.i);
  }
}
assert.deepEqual([...expected.values()],[],"Unrendered school facade keys: "+[...expected.values()].join(", "));
assert.deepEqual(collisions,ids);

assert.deepEqual([ids.size,schoolFrontKeys.length,holes,classic,modern,doors,gates,pics],[35,140,1352,290,1026,30,2,61]);
