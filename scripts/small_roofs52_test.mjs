import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import sections from '../src/data/small-roofs52.json' with {type:'json'};
import {prepareSmallRoofs52} from '../src/engine/smallRoofs52.js';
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
prepareSmallRoofs52(models);
assert.deepEqual(models,before);
let total=0,photos=0;
assert.equal(Object.keys(sections).length,10);
for(const [id,s] of Object.entries(sections)){
  const b=models.find(m=>m.i===+id);
  assert.ok(['house','commercial'].includes(b.c) && b.h===s.h && b.surveyRidge===s.crest,id);
  assert.deepEqual(b.p,p.get(+id));
  assert.deepEqual(b.roof52,s);
  if(b.i===4752){
    assert.deepEqual(b.sectionWindows[3],[5.81,[],null,'SRF1']);
    for(const edge of [0,7,8]){
      const [h,openings]=b.sectionWindows[edge];
      assert.equal(h,5.81);
      assert.equal(openings.length,1);
      assert.ok(openings[0][3]>4);
    }
  }
  const keys=atlas.photoKeys.filter(k=>k.startsWith(id+'_'));

  photos+=keys.length;
  const displaced={...b,sectionEave:0,roof46:null,roof52:null,p:b.p.map(([x,z])=>[x+1,z])};
  prepareSmallRoofs52([displaced]);
  assert.equal(displaced.roof46,null);
  assert.equal(displaced.roof52,null);
  const roof=[];
  let collisions=0,glazing=0;
  const panes=[],front=[];
  buildLoD3Buildings([b],dem,mats,{
    addPanel(key,p){if(b.i===4928&&p.length===28 && Math.hypot(p[0][0]-b.p[0][0],p[0][2]-b.p[0][1])<.1)front.push(...p.slice(4));},
    addQuad(key,a,c,d,e,u,v,w,l,n){
      if(key==='winGlassModern'){glazing++;panes.push([a,c,d,e]);}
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
  assert.equal(roof.length,s.t.length,id);
  total+=roof.length;
  const coverage=roof.reduce((sum,t)=>sum+area(t.map(([x,,z])=>[x,z])),0);
  let open=0;
  if(b.i===4731){
    const cut=s.v[s.steps86.cut].slice(0,2);
    open=area([...b.p.slice(12,15),cut]);
    assert.ok(Math.abs(open-16.78906708)<.00001);
  }
  assert.ok(Math.abs(coverage+open-area(b.p))<.002,id+' roof coverage');
  for(const [j,t] of roof.entries())for(const [k,[x,y,z]] of t.entries()){
    const [a,c,h]=s.v[s.t[j][k]];
    assert.ok(Math.hypot(x-a,z-c,y-b.yg-.14-h)<.012,id+' vertex');
  }
  if(b.i===4928){
    assert.equal(front.length,24);
    assert.ok(Math.abs(Math.max(...front.map(p=>p[1]))-b.yg-.14-4.92)<.001);
  }
  if(b.i===4752){
    assert.equal(glazing,12);
    const y=panes.flat().map(p=>p[1]-b.yg-.14);
    assert.ok(Math.abs(Math.min(...y)-6.21)<.001 && Math.abs(Math.max(...y)-7.78)<.001);
  }
  for(const [j,n] of Object.entries(({4738:{3:7},4752:{0:1,7:1,8:1}})[id]??{})){
    const k=+j,[x,z]=b.p[k],[a,c]=b.p[(k+1)%b.p.length];
    assert.equal(houseLayout(b,k,Math.hypot(a-x,c-z),()=>0).length,n);
    assert.equal(houseEntry(b,k),b.i===4738 ? 1.68 : null);
  }
}
console.log('small roofs 52:',Object.keys(sections).length,'buildings,',photos,'photos,',total,'triangles');
