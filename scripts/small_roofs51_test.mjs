import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import sections from '../src/data/small-roofs51.json' with {type:'json'};
import {prepareSmallRoofs51} from '../src/engine/smallRoofs51.js';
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
prepareSmallRoofs51(models);
assert.deepEqual(models,before);
let total=0,photos=0;
assert.equal(Object.keys(sections).length,12);
for(const [id,s] of Object.entries(sections)){
  const b=models.find(m=>m.i===+id);
  assert.ok(b.c==='house' && b.h===s.h && b.surveyRidge===s.crest,id);
  assert.deepEqual(b.p,p.get(+id));
  assert.deepEqual(b.separate51??b.roof46,s);
  const keys=atlas.photoKeys.filter(k=>k.startsWith(id+'_'));
  assert.ok(keys.length,id);
  photos+=keys.length;
  const displaced={...b,sectionEave:0,roof46:null,separate51:null,p:b.p.map(([x,z])=>[x+1,z])};
  prepareSmallRoofs51([displaced]);
  assert.equal(displaced.roof46,null);
  assert.equal(displaced.separate51,null);
  const roof=[];
  let collisions=0,glazing=0;
  const panes=[];
  buildLoD3Buildings([b],dem,mats,{
    addPanel(){},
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
  },{addPolygon(outline){
    if(!collisions||b.i!==3102)assert.deepEqual(outline,b.p);
    else{
      const [x,z]=b.p[1],[a,c]=b.p[2],L=Math.hypot(a-x,c-z);
      const points=[[9.25,0],[13.54,0],[13.54,.741],[9.25,.741]];
      assert.equal(outline.length,points.length);
      for(const [j,[X,Z]] of outline.entries()){
        const u=((X-x)*(a-x)+(Z-z)*(c-z))/L,v=((Z-z)*(a-x)-(X-x)*(c-z))/L;
        assert.ok(Math.hypot(u-points[j][0],v-points[j][1])<.001,'red cabinet');
      }
    }
    collisions++;
  }});
  assert.equal(collisions,b.i===3102?2:1,id);
  if(b.i===1484){
    assert.equal(glazing,18);
    // Keep the 0.51 x 0.52 m attic light above the old wall and the two
    // dormers over the lower windows, both clear of the main pitch.
    const local=(k,points)=>{
      const [x,z]=b.p[k],[a,c]=b.p[(k+1)%b.p.length],len=Math.hypot(a-x,c-z);
      const tx=(a-x)/len,tz=(c-z)/len;
      return points.map(([u,h,v])=>[(u-x)*tx+(v-z)*tz,h-b.yg-.14,(v-z)*tx-(u-x)*tz]);
    };
    for(const [j,edge,u,v,y,z] of [[0,5,2.08,3.36,5.37,6.55],[1,5,6.43,7.71,5.37,6.55],[2,0,4.51,5.02,5.66,6.18]]){
      const ps=local(edge,panes.slice(j*6,j*6+6).flat());
      const x=ps.map(p=>p[0]),h=ps.map(p=>p[1]);
      assert.ok(Math.max(Math.abs(Math.min(...x)-u),Math.abs(Math.max(...x)-v),
        Math.abs(Math.min(...h)-y),Math.abs(Math.max(...h)-z))<.002);
      assert.ok(ps.every(p=>p[2]>(edge===0 ? .06 : .65)));
    }
  }
  assert.equal(roof.length,s.t.length,id);
  total+=roof.length;
  const coverage=roof.reduce((sum,t)=>sum+area(t.map(([x,,z])=>[x,z])),0);
  assert.ok(Math.abs(coverage-area(b.p))<.002,id+' roof coverage');
  for(const [j,t] of roof.entries())for(const [k,[x,y,z]] of t.entries()){
    const [a,c,h]=s.v[s.t[j][k]];
    assert.ok(Math.hypot(x-a,z-c,y-b.yg-.14-h)<.012,id+' vertex');
  }
  for(const [j,n] of Object.entries(({1484:{0:0,5:2},3102:{1:3,3:5},4831:{0:4}})[id]??{})){
    const k=+j,[x,z]=b.p[k],[a,c]=b.p[(k+1)%b.p.length];
    assert.equal(houseLayout(b,k,Math.hypot(a-x,c-z),()=>0).length,n);
    assert.equal(houseEntry(b,k),null);
  }
  if(b.i===4929){
    // Retain the shop wall top and its balcony below the street eave.
    assert.equal(b.h,11.47);
    assert.ok(s.v.every(([, ,h])=>h>=11.47));
    for(const [x,z] of b.p.slice(0,2))assert.ok(s.v.some(([u,v,h])=>x===u&&z===v&&h===11.47));
  }
  if(b.i===4931)assert.ok(s.v.filter(q=>Math.abs(q[2]-13.08)<.001).length>=4);
}
console.log('small roofs 51:',Object.keys(sections).length,'buildings,',photos,'photos,',total,'triangles');
