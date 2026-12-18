import sections from '../src/data/house-sections54.json' with {type:'json'};
import {renderWestHomeGates} from '../src/engine/westHomeFronts.js';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {houseEntry,houseLayout} from '../src/engine/houseSurvey.js';
import {layout,isShop} from '../src/engine/facadePlan.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {prepareHouseFronts54,renderHouseDetails54} from '../src/engine/houseFronts54.js';
import {DemField} from '../src/engine/dem.js';
import fronts from '../src/data/house-openings54.json' with {type:'json'};

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const survey=read('rs-bu'),models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
const photos=new Set(atlas.photoKeys);
const dem=new DemField(read('rimavska-sobota-dem'));
useMeasuredHeights(models,survey,atlas.facades,read('rs-height-estimates'));
const ids=new Set();
let windows=0,doors=0,quads=0,gates=0,pairs=0;
for(const [key,[height,openings,door,source,plan,leaves,detailOnly]] of Object.entries(fronts)) {
  const [id,edge]=key.split('_').map(Number);
  const b=models.find(q=>q.i===id);
  assert.ok(['individualResidence','residential',undefined].includes(survey[id]?.use),key);
  assert.equal(source,photos.has(key)?'photo+SRF1':'SRF1',key);
  assert.ok(atlas.facades[key],key);
  if(photos.has(key))pairs++;
  assert.ok(b.c==='house' && !b.square && !isShop(b,true,edge),key);
  assert.equal(b.h,height,key);
  assert.deepEqual([...b.p[edge],...b.p[(edge+1)%b.p.length]],plan,key);
  const [x,z,a,c]=plan,L=Math.hypot(a-x,c-z);
  const ground=u=>dem.surfaceAt(x+(a-x)*u/L,z+(c-z)*u/L)-b.yg-.14;
  const bays=houseLayout(b,edge,L,ground);
  assert.deepEqual(layout(b,edge,L,ground,true,door!=null),bays,key);
  assert.deepEqual(b.sectionWindows[edge].slice(0,4),fronts[key].slice(0,4),key);
  assert.equal(houseEntry(b,edge),door,key);
  assert.deepEqual(bays.map(q=>[q.l,q.b,q.r,q.t]),openings,key);
  windows+=bays.length;
  if(door!=null) {
    assert.ok(door>.68 && door<L-.68 && ground(door)+2.36<b.h,key);
    assert.ok(bays.every(q=>q.l>door+.7||q.r<door-.7||q.b>ground(door)+2.36),key);
    doors++;
  }
  ids.add(id);
  if(leaves.length){
    assert.deepEqual(b.westGates[edge],leaves);
    let count=0;
    assert.ok(renderWestHomeGates(b,edge,{addQuad(){count++;},addTri(){count++;}},b.yg+.14,dem),key);
    assert.ok(count>0,key);
    gates+=leaves.length;
  }
  const vertices=[];
  const builder={addQuad(mat,A,B,C,D,s,t,u,v,n,color) {
    assert.ok(['plasterClean','winGlassModern'].includes(mat),key);
    assert.ok([...A,...B,...C,...D,...s,...t,...u,...v,...n,...color??[]].every(Number.isFinite),key);
    assert.ok(Math.abs(Math.hypot(...n)-1)<1e-7,key);
    for(const [X,Y,Z] of [A,B,C,D]){
      const along=((X-x)*(a-x)+(Z-z)*(c-z))/L,depth=((Z-z)*(a-x)-(X-x)*(c-z))/L;
      assert.ok(along>=-.001 && along<=L+.001 && Y<(id===1698?b.roof46.crest:height)+.001 && Y>-.65 && depth>=-.16 && depth<1.2,key);
      vertices.push([along,Y,depth]);
    }
    quads++;
  }};
  const render=q=>renderHouseDetails54(q,edge,builder,0,bays);
  render(structuredClone(b));
  if(detailOnly)assert.ok(vertices.length>0,key);
  if(id===1698 && edge===6)assert.ok(vertices.some(([,y])=>y>5),key);
  const count=vertices.length, modified=structuredClone(b);
  modified.sectionWindows[edge]=[height,[],null];
  prepareHouseFronts54([modified]);
  assert.deepEqual(modified.sectionWindows[edge],[height,[],null],key);
  render(modified);
  delete modified.sectionWindows[edge];
  modified.p[edge][0]+=.5;
  prepareHouseFronts54([modified]);
  assert.equal(modified.sectionWindows[edge],undefined,key);
  render(modified);
  render({...b,h:b.h*1.1});
  assert.equal(vertices.length,count,key);
}
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];
  return a+x*v-z*u;
},0))*.5;
for(const [id,s] of Object.entries(sections)){
  const b=models.find(q=>q.i===+id);
  assert.deepEqual(b.roof46,s,id);
  assert.equal(b.h,s.h,id);
  assert.equal(b.surveyRidge,s.crest,id);
  assert.ok(s.rawAfter>s.rawBefore && s.after<s.before && s.within>s.prior,id);
  assert.equal(Math.max(...s.v.map(v=>v[2])),s.crest,id);
  const patches=s.t.map(t=>area(t.map(j=>s.v[j])));
  assert.ok(patches.every(a=>a>1e-8),id);
  assert.ok(Math.abs(area(b.p)-patches.reduce((a,n)=>a+n,0))<.002,id);
  const changed=structuredClone(b);
  delete changed.roof46;
  delete changed.sectionEave;
  changed.h=s.previous[0];
  changed.p[0][0]+=.5;
  prepareHouseFronts54([changed]);
  assert.equal(changed.roof46,undefined,id);
  ids.add(+id);
}
console.log({houses:ids.size,walls:Object.keys(fronts).length,windows,doors,gates,pairs,quads,roofs:Object.keys(sections).length});
assert.deepEqual([ids.size,Object.keys(fronts).length,windows,doors,gates,pairs,Object.keys(sections).length],
  [17,21,42,1,4,10,5]);
