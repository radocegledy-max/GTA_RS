import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {houseEntry,houseLayout} from '../src/engine/houseSurvey.js';
import {layout,isShop} from '../src/engine/facadePlan.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {prepareHouseFronts53,renderHouseDetails53} from '../src/engine/houseFronts53.js';
import {DemField} from '../src/engine/dem.js';
import fronts from '../src/data/house-openings53.json' with {type:'json'};

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const survey=read('rs-bu'),models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
const photos=new Set(atlas.photoKeys);
const dem=new DemField(read('rimavska-sobota-dem'));
useMeasuredHeights(models,survey,atlas.facades,read('rs-height-estimates'));
const ids=new Set();
let windows=0,doors=0,quads=0;
for(const [key,[height,openings,door,source,plan]] of Object.entries(fronts)) {
  const [id,edge]=key.split('_').map(Number);
  const b=models.find(q=>q.i===id);
  assert.ok(['individualResidence','residential',undefined].includes(survey[id]?.use),key);
  assert.ok(photos.has(key) && atlas.facades[key] && source==='photo+SRF1',key);
  assert.ok(b.c==='house' && !b.square && !isShop(b,true,edge),key);
  assert.equal(b.h,height,key);
  assert.deepEqual([...b.p[edge],...b.p[(edge+1)%b.p.length]],plan,key);
  const [x,z,a,c]=plan,L=Math.hypot(a-x,c-z);
  const ground=u=>dem.surfaceAt(x+(a-x)*u/L,z+(c-z)*u/L)-b.yg-.14;
  const bays=houseLayout(b,edge,L,ground);
  assert.deepEqual(layout(b,edge,L,ground,true,door!=null),bays,key);
  assert.deepEqual(b.sectionWindows[edge],fronts[key],key);
  assert.equal(houseEntry(b,edge),door,key);
  assert.deepEqual(bays.map(q=>[q.l,q.b,q.r,q.t]),openings,key);
  windows+=bays.length;
  if(door!=null) {
    assert.ok(door>.68 && door<L-.68 && ground(door)+2.36<b.h,key);
    assert.ok(bays.every(q=>q.l>door+.7||q.r<door-.7||q.b>ground(door)+2.36),key);
    doors++;
  }
  const vertices=[];
  const builder={addQuad(mat,A,B,C,D,s,t,u,v,n,color) {
    assert.ok(['plasterClean','winGlassModern'].includes(mat),key);
    assert.ok([...A,...B,...C,...D,...s,...t,...u,...v,...n,...color??[]].every(Number.isFinite),key);
    assert.ok(Math.abs(Math.hypot(...n)-1)<1e-7,key);
    for(const [X,Y,Z] of [A,B,C,D]){
      const along=((X-x)*(a-x)+(Z-z)*(c-z))/L,depth=((Z-z)*(a-x)-(X-x)*(c-z))/L;
      assert.ok(along>=-.001 && along<=L+.001 && Y<height+.001 && Y>-.65 && depth>=-.16 && depth<1.2,key);
      vertices.push([along,Y,depth]);
    }
    quads++;
  }};
  const render=q=>renderHouseDetails53(q,edge,builder,0,ground,bays,door!=null);
  render(structuredClone(b));
  assert.ok(vertices.length>0,key);
  if(id===4858 || id===1646)assert.ok(vertices.some(([,y,d])=>y>2.3&&d>.85),key);
  if(id===4048){
    assert.equal(bays.length,4);
    assert.ok(vertices.some(([u,y,d])=>u>8&&u<9.5&&y>2&&d>.02));
  }
  const count=vertices.length, modified=structuredClone(b);
  modified.sectionWindows[edge]=[height,[],null];
  prepareHouseFronts53([modified]);
  assert.deepEqual(modified.sectionWindows[edge],[height,[],null],key);
  render(modified);
  delete modified.sectionWindows[edge];
  modified.p[edge][0]+=.5;
  prepareHouseFronts53([modified]);
  assert.equal(modified.sectionWindows[edge],undefined,key);
  render(modified);
  render({...b,h:b.h*1.1});
  assert.equal(vertices.length,count,key);
  ids.add(id);
}
assert.deepEqual([ids.size,Object.keys(fronts).length,windows,doors],[18,20,48,4]);
console.log({houses:ids.size,walls:Object.keys(fronts).length,windows,doors,quads});
