import {readFileSync} from 'node:fs';
import {MeshStandardMaterial} from 'three';
import assert from 'node:assert/strict';
import {houseEntry,houseLayout} from '../src/engine/houseSurvey.js';
import {layout,isShop} from '../src/engine/facadePlan.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {prepareHouseFronts56,renderHouseDetails56} from '../src/engine/houseFronts56.js';
import {DemField} from '../src/engine/dem.js';
import fronts from '../src/data/house-openings56.json' with {type:'json'};

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const survey=read('rs-bu'),models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
useMeasuredHeights(models,survey,atlas.facades,read('rs-height-estimates'));
const ids=new Set(),poses=new Set(),expected=new Map();
let windows=0,doors=0,quads=0,dormers=0;
for(const [key,[height,openings,door,source,plan,frames]] of Object.entries(fronts)) {
  const [id,edge]=key.split('_').map(Number);
  const b=models.find(q=>q.i===id);
  assert.ok(['individualResidence','residential',undefined].includes(survey[id]?.use),key);
  assert.equal(source,'pano+SRF1',key);
  assert.ok(frames.length>0 && frames.every(name=>/^\d{10}\.\d{6}\.jpg$/.test(name)),key);
  frames.forEach(n=>poses.add(n));
  assert.ok(b.c==='house' && !b.square && !isShop(b,true,edge),key);
  assert.equal(b.h,height,key);
  assert.deepEqual([...b.p[edge],...b.p[(edge+1)%b.p.length]],plan,key);
  const [x,z,a,c]=plan,L=Math.hypot(a-x,c-z);
  const ground=u=>dem.surfaceAt(x+(a-x)*u/L,z+(c-z)*u/L)-b.yg-.14;
  const bays=houseLayout(b,edge,L,ground);
  assert.deepEqual(layout(b,edge,L,ground,true,door!=null),bays,key);
  assert.equal(houseEntry(b,edge),door,key);
  assert.deepEqual(bays.map(q=>[q.l,q.b,q.r,q.t]),openings,key);
  windows+=bays.length;
  if(door!=null){
    assert.ok(door>.68 && door<L-.68 && ground(door)+2.36<b.h,key);
    assert.ok(bays.every(q=>q.l>door+.7||q.r<door-.7||q.b>ground(door)+2.36),key);
    doors++;
  }
  ids.add(id);
  const vertices=[];
  const builder={addQuad(mat,A,B,C,D,s,t,u,v,n,color){
    assert.ok(['plasterClean','winGlassModern','roofBrownTile'].includes(mat),key);
    assert.ok([...A,...B,...C,...D,...s,...t,...u,...v,...n,...color??[]].every(Number.isFinite),key);
    assert.ok(Math.abs(Math.hypot(...n)-1)<1e-7,key);
    if(mat==='roofBrownTile')assert.ok(id===2770 && edge===1 && n[1]>.6,key);
    if(id===2770 && mat==='winGlassModern')dormers++;
    for(const [X,Y,Z] of [A,B,C,D]){
      const along=((X-x)*(a-x)+(Z-z)*(c-z))/L,depth=((Z-z)*(a-x)-(X-x)*(c-z))/L;
      const roof=id===2770&&edge===1;
      assert.ok(along>=-.001 && along<=L+.001 && Y-b.yg-.14<(b.surveyRidge??height)+.001 && Y-b.yg-.14>-.65 && depth>=(roof?-3.63:-.16) && depth<1.2,key);
      vertices.push([along,Y,depth]);
    }
    const coords=[mat,...A,...B,...C,...D].map(v=>typeof v==='string'?v:v.toFixed(5)).join(' ');
    if(!expected.has(id))expected.set(id,new Set());
    expected.get(id).add(coords);
    quads++;
  }};
  const render=q=>renderHouseDetails56(q,edge,builder,b.yg+.14,ground,bays,door!=null);
  const before=JSON.stringify(b.sectionWindows);
  prepareHouseFronts56([b]);
  assert.equal(JSON.stringify(b.sectionWindows),before,key);
  render(structuredClone(b));
  const count=vertices.length, modified=structuredClone(b);
  assert.ok(count>0,key);
  modified.sectionWindows[edge]=[height,[[.31,.45,.95,1.08]],null];
  prepareHouseFronts56([modified]);
  assert.deepEqual(modified.sectionWindows[edge],[height,[[.31,.45,.95,1.08]],null],key);
  render(modified);
  delete modified.sectionWindows[edge];
  modified.p[edge][0]+=.5;
  prepareHouseFronts56([modified]);
  assert.equal(modified.sectionWindows[edge],undefined,key);
  render(modified);
  render({...b,h:b.h*1.1});
  assert.equal(vertices.length,count,key);
}
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
for(const id of ids){
  const b=models.find(q=>q.i===id),points=expected.get(id);
  buildLoD3Buildings([structuredClone(b)],dem,mats,{
    addPanel(){},addTri(){},addQuad(key,A,B,C,D){points.delete([key,...A,...B,...C,...D].map(v=>typeof v==='string'?v:v.toFixed(5)).join(' '));}
  },{addPolygon(){}});
  assert.equal(points.size,0,'Rendering pass skipped part of '+id);
}
console.log({houses:ids.size,walls:Object.keys(fronts).length,windows,doors,dormers,poses:poses.size,quads});
assert.deepEqual([ids.size,Object.keys(fronts).length,windows,doors,dormers],[6,14,30,2,3]);
