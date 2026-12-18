import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import sections from '../src/data/small-roofs50.json' with {type:'json'};
import {prepareSmallRoofs50} from '../src/engine/smallRoofs50.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {houseEntry,houseLayout} from '../src/engine/houseSurvey.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'), atlas=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
function area(pts){
  return Math.abs(pts.reduce((a,[x,z],i)=>{
    const [u,v]=pts[(i+1)%pts.length];
    return a+x*v-z*u;
  },0)/2);
}
const p=new Map(models.map(b=>[b.i,structuredClone(b.p)]));
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const before=structuredClone(models);
prepareSmallRoofs50(models);
assert.deepEqual(models,before);
let total=0,photos=0;
assert.equal(Object.keys(sections).length,12);
for(const [id,s] of Object.entries(sections)){
  const b=models.find(m=>m.i===+id);
  assert.ok(b.c==='house' && b.h===s.h && b.surveyRidge===s.crest,id);
  assert.deepEqual(b.p,p.get(+id));
  assert.deepEqual(b.separate50??b.roof46,s);
  const keys=atlas.photoKeys.filter(k=>k.startsWith(id+'_'));
  assert.ok(keys.length,id);
  photos+=keys.length;
  const displaced={...b,sectionEave:0,roof46:null,separate50:null,p:b.p.map(([x,z])=>[x+1,z])};
  prepareSmallRoofs50([displaced]);
  assert.equal(displaced.roof46,null);
  assert.equal(displaced.separate50,null);
  const roof=[];
  let collisions=0,glazing=0;
  buildLoD3Buildings([b],dem,mats,{
    addPanel(){},
    addQuad(key,a,c,d,e,u,v,w,l,n){
      if(key==='winGlassModern')glazing++;
      assert.ok([a,c,d,e].flat().every(Number.isFinite));
    },
    addTri(key,a,c,d,u,v,w,n){
      assert.ok([a,c,d,u,v,w,n].flat().every(Number.isFinite),id);
      if(key.toLowerCase().includes('roof') && key!=='roofSoffit'){
        assert.ok(Math.abs(Math.hypot(...n)-1)<1e-5,id);
        roof.push([a,c,d]);
      }
    },
  },{addPolygon(outline){assert.deepEqual(outline,b.p);collisions++;}});
  assert.equal(collisions,1,id);
  if([4388,3925].includes(b.i))assert.ok(glazing>=2,id+' upper windows');
  assert.equal(roof.length,s.t.length,id);
  total+=roof.length;
  const coverage=roof.reduce((sum,t)=>sum+area(t.map(([x,,z])=>[x,z])),0);
  assert.ok(Math.abs(coverage-area(b.p))<.002,id+' roof coverage');
  for(const [j,t] of roof.entries())for(const [k,[x,y,z]] of t.entries()){
    const [a,c,h]=s.v[s.t[j][k]];
    assert.ok(Math.hypot(x-a,z-c,y-b.yg-.14-h)<.012,id+' vertex');
  }
  for(const [j,n] of Object.entries(({4388:{0:1,1:1},3925:{1:2},5136:{0:4}})[id]??{})){
    const k=+j,[x,z]=b.p[k],[a,c]=b.p[(k+1)%b.p.length];
    assert.equal(houseLayout(b,k,Math.hypot(a-x,c-z),()=>0).length,n);
    assert.equal(houseEntry(b,k),b.i===3925?2.56:null);
  }
  // Opposite wings measured 3.05–3.53 and 6.62–7.28 on Okružná,
  // 3.55–4.24 and 7.04–7.60 on building 3046.
  if([1684,3046].includes(b.i)){
    const [low,high]=s.sides.map(loop=>loop.map(k=>s.v[k][2]));
    assert.ok(Math.max(...low)<4.25 && Math.min(...high)>6.60);
  }
}
console.log('small roofs 50:',Object.keys(sections).length,'buildings,',photos,'photos,',total,'triangles');
