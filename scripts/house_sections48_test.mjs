import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import sections from '../src/data/house-sections48.json' with {type:'json'};
import {houseLayout} from '../src/engine/houseSurvey.js';
import {prepareHouseSections48,renderHouseLoggia48} from '../src/engine/houseSections48.js';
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
const p=new Map(models.map(b=>[b.i,structuredClone(b.p)]));
useMeasuredHeights(models,survey,atlas.facades,read('rs-height-estimates'));
// Flat roofs hide their upper surfaces from the street scanner. Test their
// parapets independently of interior cell residuals (including wall returns,
// overhead cables and a mast). [edge, observed top, number of 25 cm slices].
// Medians of maxima on individual vertical strips, within 42 cm of the
// dominant wall plane, for returns under 10 m above the local street.
const parapets={
  1155:[[2,8.36,27]],
  2147:[[5,8.46,44],[6,8.46,28]],
  2946:[[6,8.62,18],[8,8.62,23],[10,8.62,19]],
  4332:[[1,8.99,44]],
};
let cells=0,before=0,after=0,triangles=0;
for(const [id,s] of Object.entries(sections)){
  const b=models.find(m=>m.i===+id);
  assert.ok(b.c==='house' && b.h===s.h && b.surveyRidge===s.crest,id);
  assert.deepEqual(b.p,p.get(+id));
  assert.deepEqual(b.roof46,s);
  assert.ok(s.photo.length && s.photo.every(k=>k.startsWith(id+'_') && photo.has(k)),id);
  assert.ok(s.cells>=100 && s.after<s.before*.56,id);
  if(!parapets[id])assert.ok(s.inliers>.77,id);
  for(const [edge,level,slices] of parapets[id]??[]){
    for(const k of [edge,(edge+1)%b.p.length]){
      const [x,z]=b.p[k];
      const q=s.v.find(([a,c])=>Math.hypot(a-x,c-z)<.00002);
      assert.ok(slices>=18 && q && Math.abs(q[2]-level)<.08,id+' edge '+edge);
    }
  }
  if(['wall','photo'].includes(s.previous[2]))assert.equal(s.h,s.previous[0]);
  if(s.h!==s.previous[0])assert.equal(b.estimate.source,'scan');
  cells+=s.cells;
  before+=s.before*s.cells;
  after+=s.after*s.cells;
  const snapshot=structuredClone(b);
  prepareHouseSections48([b]);
  assert.deepEqual(b,snapshot);
  const displaced={...snapshot,sectionEave:0,roof46:null,h:s.previous[0],p:snapshot.p.map(([x,z])=>[x+1,z])};
  prepareHouseSections48([displaced]);
  assert.equal(displaced.roof46,null);
  // Compare rendered triangles to the measured planes, including gable
  // endpoints. Every horizontal point must be covered exactly once.
  const roof=[];
  let collisions=0,upper=0,stepped=0;
  buildLoD3Buildings([b],dem,mats,{
    addPanel(){},addQuad(key,...args){
      if(key==='winGlassModern' && b.i===1155) {
        const heights=args.slice(0,4).map(q=>q[1]-b.yg-.14);
        assert.ok(Math.abs(Math.max(...heights)-6.70)<.01);
        assert.ok(Math.abs(Math.min(...heights)-5.40)<.01);
        upper++;
      }
    },
    addTri(key,a,c,d,u,v,w){
      if((key.toLowerCase().includes('roof') && key!=='roofSoffit') || (key==='plasterClean' && [828,1155].includes(+id))){
        assert.ok([a,c,d,u,v,w].flat().every(Number.isFinite));
        if(key==='plasterClean')stepped++;
        roof.push([a,c,d]);
      }
    },
  },{addPolygon(outline){assert.deepEqual(outline,b.p);collisions++;}});
  assert.equal(collisions,1,id);
  if(b.i===1155)assert.equal(upper,1);
  if(b.i===1155 || b.i===828)assert.ok(stepped>=2);
  for(const [k,count] of Object.entries(({2147:{5:9,6:4},2946:{6:2,8:2,10:2,11:0},4332:{1:1}})[id]??{})){
    const j=+k,[x,z]=b.p[j],[a,c]=b.p[(j+1)%b.p.length];
    const layout=h=>houseLayout({...b,h},j,Math.hypot(x-a,z-c),()=>0);
    const original=layout(b.h),edited=layout(b.h*1.1);
    assert.equal(original.length,count,id+' openings '+k);
    assert.equal(edited.length,count);
    for(const [idx,q] of original.entries()){
      assert.equal(q.source,'survey');
      assert.ok(Math.abs(q.t*1.1-edited[idx].t)<.01);
    }
    if(id==='2147' && j===5){
      const boxes=[];
      for(const q of original)renderHouseLoggia48(b,j,q,(...args)=>boxes.push(args),'reveal','glass','iron','panel');
      assert.equal(boxes.filter(a=>a[0]==='panel').length,1);
      assert.ok(boxes.some(a=>a[0]==='glass' && a[3]<-.9));
    }
  }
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
assert.ok(cells>=4200 && after/before<.38);
console.log({houses:Object.keys(sections).length,triangles,cells,before:before/cells,after:after/cells});
