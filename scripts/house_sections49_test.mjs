import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import sections from '../src/data/house-sections49.json' with {type:'json'};
import {prepareHouseSections49} from '../src/engine/houseSections49.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {houseEntry,houseLayout} from '../src/engine/houseSurvey.js';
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
const p=new Map(models.map(b=>[b.i,structuredClone(b.p)]));
useMeasuredHeights(models,survey,atlas.facades,read('rs-height-estimates'));
let cells=0,before=0,after=0,triangles=0,raw=0,rawBefore=0,rawAfter=0;
for(const [id,s] of Object.entries(sections)){
  const b=models.find(m=>m.i===+id);
  assert.ok(b.c==='house' && b.h===s.h && b.surveyRidge===s.crest,id);
  assert.deepEqual(b.p,p.get(+id));
  assert.deepEqual(b.roof46,s);
  // Kúpeľná 2 has uninterrupted gutters in all three street views.
  if(b.i===2757)for(const edge of [4,5,6]){
    const [x,z]=b.p[edge],[a,c]=b.p[(edge+1)%b.p.length];
    const dx=a-x,dz=c-z,L=Math.hypot(dx,dz);
    const line=s.v.filter(([u,v])=>{
      const t=((u-x)*dx+(v-z)*dz)/L;
      return t>=-.00002 && t<=L+.00002 && Math.abs((u-x)*dz-(v-z)*dx)<L*.00002;
    });
    assert.ok(line.length>=2 && line.every(q=>Math.abs(q[2]-3.71)<.002),'Kúpeľná 2 edge '+edge);
  }
  assert.ok(s.photo.length && s.photo.every(k=>k.startsWith(id+'_') && photo.has(k)),id);
  assert.ok(s.cells>=120 && s.after<s.before && s.inliers>.60 && s.within>s.prior && s.rawAfter>s.rawBefore,id);
  if(['wall','photo'].includes(s.previous[2]))assert.equal(s.h,s.previous[0]);
  if(s.h!==s.previous[0])assert.equal(b.estimate.source,'scan');
  // Absolute height residual within .34 m on the 50 cm upper cells,
  // and within .24 m on all the original non-green returns at least
  // .35 m above the previous wall datum. Both use common coverage.
  assert.ok(s.within<=s.cells && s.prior<=s.cells);
  assert.ok(s.rawAfter<=s.raw && s.rawBefore<=s.raw);
  raw+=s.raw;
  rawBefore+=s.rawBefore;
  rawAfter+=s.rawAfter;
  cells+=s.cells;
  before+=s.before*s.cells;
  after+=s.after*s.cells;
  for(const [edge,n] of Object.entries(({5348:{3:5},2653:{11:2},1703:{0:1}})[id]??{})){
    const k=+edge,[x,z]=b.p[k],[a,c]=b.p[(k+1)%b.p.length];
    const length=Math.hypot(a-x,c-z);
    const bays=h=>houseLayout({...b,h},k,length,()=>0);
    const fitted=bays(b.h),edited=bays(b.h*1.1);
    assert.equal(fitted.length,n);
    assert.equal(edited.length,n);
    assert.equal(houseEntry(b,k),b.i===5348?8.51:null);
    for(const [j,q] of fitted.entries()){
      assert.equal(q.source,'survey');
      assert.ok(Math.abs(edited[j].t-1.1*q.t)<.001);
    }
    if(b.i===5348){
      // 40 contiguous 25 cm slices at d≈−.12 m put P15/50/85 of
      // cornice returns at 9.63 / 10.39 / 10.72 metres.
      assert.ok(b.h>=9.63 && b.h<10.72 && fitted.filter(q=>q.b>5).length===2);
    }
  }
  const snapshot=structuredClone(b);
  prepareHouseSections49([b]);
  assert.deepEqual(b,snapshot);
  const displaced={...snapshot,sectionEave:0,roof46:null,h:s.previous[0],p:snapshot.p.map(([x,z])=>[x+1,z])};
  prepareHouseSections49([displaced]);
  assert.equal(displaced.roof46,null);
  // Compare rendered triangles to the measured planes, including gable
  // endpoints. Every horizontal point must be covered exactly once.
  const roof=[];
  let collisions=0,glazing=0;
  buildLoD3Buildings([b],dem,mats,{
    addPanel(){},addQuad(key){if(key==='winGlassModern')glazing++;},
    addTri(key,a,c,d,u,v,w){
      if((key.toLowerCase().includes('roof') && key!=='roofSoffit') || (key==='plasterClean' && b.i===1703)){
        assert.ok([a,c,d,u,v,w].flat().every(Number.isFinite));
        roof.push([a,c,d]);
      }
    },
  },{addPolygon(outline){
    if(b.i===2653&&collisions===1){
      assert.ok(Math.abs(area(outline)-40.994)<.002,'Nová 4 wing collider');
    }else assert.deepEqual(outline,b.p);
    collisions++;
  }});
  assert.equal(collisions,b.i===2653?2:1,id);
  if(b.i===2653){
    // Isolate the attached roof. Keep all original section assertions below.
    const wing=roof.splice(0,13);
    const extra=wing.reduce((sum,t)=>sum+area(t.map(([x,,z])=>[x,z])),0);
    assert.ok(Math.abs(extra-40.994)<.002,'Nová 4 wing coverage');
    assert.ok(Math.max(...wing.flat().map(q=>q[1]))<=b.yg+.14+s.crest+.001);
  }
  if([4772,1698].includes(b.i))assert.equal(glazing,1,id+' upper windows');
  assert.equal(roof.length,s.t.length,id);
  const coverage=roof.reduce((sum,t)=>sum+area(t.map(([x,,z])=>[x,z])),0);
  assert.ok(Math.abs(coverage-area(b.p))<.002,id+' roof coverage');
  const top=Math.max(...roof.flat().map(q=>q[1]));
  assert.ok(Math.abs(top-b.yg-.14-s.crest)<.012,id+' height');
  for(const [j,t] of roof.entries())for(const [k,[x,y,z]] of t.entries()){
    const [a,c,h]=s.v[s.t[j][k]];
    assert.ok(Math.hypot(x-a,z-c,y-b.yg-.14-h)<.0001,id);
  }
  triangles+=roof.length;
}
// Descriptive residual on the measured 50 cm cells of each reviewed roof,
// including outliers. The same sections guided the fit, so no blind score.
assert.ok(cells>=8900 && after/before<.55 && raw>=96000 && rawAfter>2.8*rawBefore);
console.log({houses:Object.keys(sections).length,triangles,cells,before:before/cells,after:after/cells,raw,rawBefore,rawAfter});
