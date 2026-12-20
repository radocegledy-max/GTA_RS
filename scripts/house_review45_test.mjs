import trzna85 from '../src/data/trzna85.json' with {type:'json'};
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import records from '../src/data/house-review45.json' with {type:'json'};
import {prepareHouseReview45} from '../src/engine/houseReview45.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'), survey=read('rs-bu');
const atlas=read('rs-scan-facades'), photo=new Set(atlas.photoKeys);
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
function area(pts){
  return Math.abs(pts.reduce((a,[x,z],i)=>{
    const [u,v]=pts[(i+1)%pts.length];
    return a+x*v-z*u;
  },0)/2);
}
useMeasuredHeights(models,survey,atlas.facades,read('rs-height-estimates'));
const triangles={};
let cells=0,before=0,after=0,mesh=0,changedEaves=0;
for(const [id,r] of Object.entries(records)){
  const b=models.find(m=>m.i===+id);
  assert.ok(b.i===+id && b.c==='house');
  assert.ok(r.photo.length && r.photo.every(k=>k.startsWith(id+'_') && photo.has(k)),id);
  assert.equal(b.h,r.h,id);
  // The detailed section of #823 replaced the earlier 8.14 m ring.
  const peak=({823:8.0854,2705:7.1849,5016:9.3359,2668:8.077,2676:9.9663,2706:9.4668,2793:8.7084,2729:7.6085})[id]??r.crest;
  assert.equal(b.surveyRidge,peak,id);
  assert.ok(r.tested>=60 && r.after<r.before && r.inliers>=.69,id);
  cells+=r.tested;
  before+=r.before*r.tested;
  after+=r.after*r.tested;
  if(r.previous[0]!==r.h){
    changedEaves++;
    assert.equal(b.estimate.source,'scan');
  }
  if(r.mesh){
    mesh++;
    assert.deepEqual(b.roofMesh45,r.mesh);
  }
  const snapshot=structuredClone(b);
  prepareHouseReview45([b]);
  assert.deepEqual(b,snapshot);
  const roof=[];
  let collisions=0;
  buildLoD3Buildings([b],dem,mats,{
    addPanel(){},addQuad(){},
    addTri(key,a,c,d,u,v,w){
      if(key.toLowerCase().includes('roof') && key!=='roofSoffit'){
        assert.ok([a,c,d,u,v,w].flat().every(Number.isFinite));
        roof.push([a,c,d]);
      }
    },
  },{addPolygon(p){
    assert.deepEqual(p,+id===2793&&collisions===1?trzna85.extension:b.p);
    collisions++;
  }});
  assert.equal(collisions,+id===2793?2:1,id);
  triangles[id]=roof.map(t=>t.map(([x,y,z])=>[x,z,y-b.yg-.14]));
  const coverage=roof.reduce((sum,t)=>sum+area(t.map(([x,,z])=>[x,z])),0);
  const wing=+id===2793?area(trzna85.extension):0;
  assert.ok(Math.abs(coverage-area(b.rf.e)-wing)<.002,id+' roof coverage');
  const top=Math.max(...roof.flat().map(p=>p[1]));
  assert.ok(Math.abs(top-b.yg-.14-peak)<.012,id+' height');
}
assert.ok(cells>=4000 && after/before<.5);
if(process.argv.includes('--triangles'))console.log(JSON.stringify(triangles));
else console.log({houses:Object.keys(records).length,mesh,changedEaves,cells,before:before/cells,after:after/cells});
