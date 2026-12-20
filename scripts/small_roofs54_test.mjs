import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import sections from '../src/data/small-roofs54.json' with {type:'json'};
import {prepareSmallRoofs54,renderCentreFace54} from '../src/engine/smallRoofs54.js';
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
prepareSmallRoofs54(models);
assert.deepEqual(models,before);
let total=0,photos=0;
assert.equal(Object.keys(sections).length,13);
for(const [id,s] of Object.entries(sections)){
  const b=models.find(m=>m.i===+id);
  assert.ok(['house','commercial','historic'].includes(b.c) && b.h===s.h && b.surveyRidge===s.crest,id);
  assert.deepEqual(b.p,p.get(+id));
  assert.deepEqual(b.roof54,s);
  const keys=atlas.photoKeys.filter(k=>k.startsWith(id+'_'));

  photos+=keys.length;
  for(const delta of [
    {p:b.p.map(([x,z])=>[x+1,z])},
    {p:[...b.p.slice(1),b.p[0]]},
    {h:s.previous+.5},
    {airborneRoof:true},
  ]){
    const edited={...b,h:s.previous,sectionEave:0,roof54:null,...delta};
    prepareSmallRoofs54([edited]);
    assert.equal(edited.roof54,null,id);
  }
  const roof=[];
  let collisions=0,piers=0,glazing=0;
  const panes=[];
  buildLoD3Buildings([b],dem,mats,{
    addPanel(key,p){assert.ok(p.flat().every(Number.isFinite));},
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
    if(b.i===2385&&Math.abs(area(outline)-.34**2)<1e-6){
      // Four square piers below the elevated link. Its exact position,
      // ceiling and driveable gap are checked in hotel59_link_test.
      assert.equal(outline.length,4);
      piers++;
    }else{
      assert.deepEqual(outline,b.p);
      collisions++;
    }
  }});
  assert.equal(collisions,1,id);
  assert.equal(piers,b.i===2385?4:0,id);
  assert.equal(roof.length,s.t.length,id);
  total+=roof.length;
  const coverage=roof.reduce((sum,t)=>sum+area(t.map(([x,,z])=>[x,z])),0);
  assert.ok(Math.abs(coverage-area(b.p))<.002,id+' roof coverage');
  for(const [j,t] of roof.entries())for(const [k,[x,y,z]] of t.entries()){
    const [a,c,h]=s.v[s.t[j][k]];
    assert.ok(Math.hypot(x-a,z-c,y-b.yg-.14-h)<.012,id+' vertex');
  }


  if(b.i===4567)assert.equal(houseEntry(b,5),9.03);
  for(const [j,n] of ({5077:[[2,4]],5100:[[0,6]],5103:[[2,3]],5108:[[0,5]],4567:[[5,4]]})[id]??[]){
    const [x,z]=b.p[j],[a,c]=b.p[(j+1)%b.p.length];
    const openings=houseLayout(b,j,Math.hypot(a-x,c-z),()=>0);
    assert.equal(openings.length,n,id);
  }
  for(const [edge,n] of ({2405:[[22,29]],2564:[[0,1],[9,6],[11,11]]})[id]??[]){
    let hits=0;
    assert.equal(renderCentreFace54(b,edge,{
      addQuad(k,a,c,d,e){assert.ok([a,c,d,e].flat().every(Number.isFinite));},
      addPanel(key,p,uv,index){
        hits++;
        assert.equal(p.length,4+n*4);
        const area=([u,y,v],[a,h,c],[r,t,s])=>Math.hypot((a-u)*(t-y)-(r-u)*(h-y),(c-v)*(t-y)-(s-v)*(h-y))/2;
        let expected=0,actual=0;
        for(let j=0;j<p.length;j+=4){
          const size=area(p[j],p[j+1],p[j+2])+area(p[j+2],p[j+3],p[j]);
          assert.ok(size>0,id);
          expected+=j?-size:size;
        }
        for(let j=0;j<index.length;j+=3)actual+=area(p[index[j]],p[index[j+1]],p[index[j+2]]);
        assert.ok(Math.abs(expected-actual)<1e-4,id+' masonry '+expected+' vs '+actual);
      }
    },b.yg+.14,dem),true);
    assert.equal(hits,1,id);
  }
}
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
for(const [id,s] of Object.entries(sections)){
  const b=models.find(q=>q.i===+id);
  assert.equal(b.h,s.h,id);
  assert.equal(b.surveyRidge,s.crest,id);
  assert.equal(b.rise,s.crest-s.h,id);
  assert.deepEqual(b.rf,{m:'hip',e:b.p},id);
}
console.log('small roofs 54:',Object.keys(sections).length,'buildings,',photos,'photos,',total,'triangles');
