import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import sections from '../src/data/small-roofs53.json' with {type:'json'};
import {prepareSmallRoofs53} from '../src/engine/smallRoofs53.js';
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
prepareSmallRoofs53(models);
assert.deepEqual(models,before);
let total=0,photos=0;
assert.equal(Object.keys(sections).length,17);
for(const [id,s] of Object.entries(sections)){
  const b=models.find(m=>m.i===+id);
  assert.ok(['house','commercial'].includes(b.c) && b.h===s.h && b.surveyRidge===s.crest,id);
  assert.deepEqual(b.p,p.get(+id));
  assert.deepEqual(b.roof53,s);
  const keys=atlas.photoKeys.filter(k=>k.startsWith(id+'_'));

  photos+=keys.length;
  for(const delta of [
    {p:b.p.map(([x,z])=>[x+1,z])},
    {p:[...b.p.slice(1),b.p[0]]},
    {h:s.previous+.5},
    {airborneRoof:true},
  ]){
    const edited={...b,h:s.previous,sectionEave:0,roof53:null,...delta};
    prepareSmallRoofs53([edited]);
    assert.equal(edited.roof53,null,id);
  }
  const roof=[];
  let collisions=0,glazing=0,canopies=0;
  const stationPoints=keys=>[...keys].map(k=>s.v[s.corners[k]].slice(0,2));
  const panes=[],tops=[];
  let mast=false;
  buildLoD3Buildings([b],dem,mats,{
    antennaPass(active){
      if(b.i===2813){assert.notEqual(mast,active);mast=active;}
    },
    addPanel(key,p){assert.ok(p.flat().every(Number.isFinite));},
    addQuad(key,a,c,d,e,u,v,w,l,n){
      if(b.i===2813&&key==='anthraciteMetal'&&n[1]===1){
        const [x,z]=b.p[4],[X,Z]=b.p[5],L=Math.hypot(X-x,Z-z);
        const u=(a[0]+d[0])/2-x,v=(a[2]+d[2])/2-z;
        const round=v=>Math.round(v*1000)/1000;
        tops.push([round((u*(X-x)+v*(Z-z))/L),round((v*(X-x)-u*(Z-z))/L),round(a[1]-b.yg-.14),mast]);
      }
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
  },{
    addPolygon(outline){
      const solid=b.i===5069?[...b.p.slice(0,11),...stationPoints('PON')]:b.p;
      assert.deepEqual(outline,solid);
      collisions++;
    },
    addCeiling(outline,y){
      assert.equal(b.i,5069);
      assert.deepEqual(outline,stationPoints('PLMNO'));
      assert.ok(Math.abs(y-b.yg-.14-4.02)<.00001);
      canopies++;
    },
  });
  assert.equal(canopies,b.i===5069?1:0,id);
  assert.equal(collisions,1,id);
  assert.equal(roof.length,s.t.length,id);
  total+=roof.length;
  const coverage=roof.reduce((sum,t)=>sum+area(t.map(([x,,z])=>[x,z])),0);
  assert.ok(Math.abs(coverage-area(b.p))<.002,id+' roof coverage');
  for(const [j,t] of roof.entries())for(const [k,[x,y,z]] of t.entries()){
    const [a,c,h]=s.v[s.t[j][k]];
    assert.ok(Math.hypot(x-a,z-c,y-b.yg-.14-h)<.012,id+' vertex');
  }

  if([2813,2814,2816,2804,2822].includes(b.i))assert.equal(glazing,6,id+' transom');
  if(b.i===2813){
    assert.equal(mast,false);
    assert.deepEqual(tops.filter(([u,,h])=>u>3&&u<12&&h>8),[
      [5.09,-.86,10.02,false],[10.23,-6.2,11.27,false],[4.94,-.53,12.58,true]]);
    const {l,r,b:bottom,t}=houseLayout(b,4,14.28,()=>0)[0];
    assert.deepEqual([l,r,bottom,t],[8.22,8.88,4.29,6.74]);
  }
  if(b.i===4705 || b.i===1368){
    assert.equal(glazing,(b.i===4705?12:3)*6,id);
    const y=panes.flat().map(p=>p[1]-b.yg-.14);
    const [lo,hi]=b.i===4705?[4.70,9.24]:[5.15,9.03];
    assert.ok(Math.abs(Math.min(...y)-lo)<.001 && Math.abs(Math.max(...y)-hi)<.001,id);
  }
  for(const [j,n,entry] of ({
    2814:[[7,3,2.08]],2816:[[1,2,null],[3,1,3.12]],2804:[[1,0,2.66]],2813:[[4,1,null],[5,3,null]],
    4705:[[7,6,null]],1368:[[10,2,null]],868:[[1,11,null]]
  })[id]??[]){
    const [x,z]=b.p[j],[a,c]=b.p[(j+1)%b.p.length];
    const openings=houseLayout(b,j,Math.hypot(a-x,c-z),()=>0);
    assert.equal(openings.length,n,id);
    assert.equal(houseEntry(b,j),entry,id);
    if(entry!=null)assert.ok(openings.every(q=>q.r<entry-.7 || q.l>entry+.7),id);
  }
}
console.log('small roofs 53:',Object.keys(sections).length,'buildings,',photos,'photos,',total,'triangles');

// Loading the survey again must not restore a legacy mansard on #2813
// or recalculate the wall from a symmetric hip allowance on #5054.
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
for(const [id,s] of Object.entries(sections)){
  const b=models.find(q=>q.i===+id);
  assert.equal(b.h,s.h,id);
  assert.equal(b.surveyRidge,s.crest,id);
  assert.equal(b.rise,s.crest-s.h,id);
  assert.deepEqual(b.rf,{m:'hip',e:b.p},id);
}
