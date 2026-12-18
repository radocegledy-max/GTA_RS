// Run with node scripts/house_sections_test.mjs.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {houseSections63 as sections} from '../src/engine/bottova63.js';
import old from '../src/data/house-roof-review.json' with {type:'json'};
import {DemField} from '../src/engine/dem.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {houseEntry,houseLayout} from '../src/engine/houseSurvey.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),byId=new Map(models.map(b=>[b.i,b]));
const dem=new DemField(read('rimavska-sobota-dem'));
const inputs=[read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates')];
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const close=(a,b,id)=>assert.ok(Math.abs(a-b)<.003,id+' '+a+' vs '+b);
const plans=new Map(models.map(b=>[b.i,structuredClone(b.p)]));
for(let i=0;i<2;i++)useMeasuredHeights(models,...inputs);
let cells=0,before=0,after=0,manual=0,triangles=0;
for(const [id,s] of Object.entries(sections)) {
  const b=byId.get(+id);
  assert.equal(old[id],undefined);
  assert.equal(b.h,s.h,id);
  assert.equal(b.surveyRidge,s.crest,id);
  assert.deepEqual(plans.get(+id),b.p);
  if(s.manual) {
    manual++;
    assert.ok(s.after<s.before*.56,id);
  } else {
    assert.ok(s.cells>=32 && s.after<=.95 && s.after<s.before*.75 && s.after+.299<=s.before,id);
    before+=s.before*s.cells;
    after+=s.after*s.cells;
    cells+=s.cells;
  }
  let area=0,covered=0,top=-Infinity,collisions=0,panes=0,count=0;
  const streetWall=b.i===4905 ? b.p[4] : null;
  let paint,upperPaint,fascia;
  for(const [j,[x,z]] of b.p.entries()) {
    const [u,v]=b.p[(j+1)%b.p.length];
    area+=(x*v-z*u)/2;
  }
  const mesh=buildLoD3Buildings([{...b,s:null}],dem,mats,{
    addPanel(key,pos,uv,indices,n,tint){
      if(streetWall && key==='plasterClean' && n[2]>.99 && Math.abs(pos[0][2]-streetWall[1])<.001)paint=tint;
    },
    addQuad(key,a,c,d,e,u0,u1,u2,u3,n,tint){
      if(key==='winGlassModern')panes++;
      if(streetWall && n[2]>.99 && Math.hypot(a[0]-streetWall[0],a[2]-streetWall[1])<.06) {
        if(key==='plasterClean')upperPaint=tint;
        if(key==='anthraciteMetal')fascia=e[1];
      }
    },
    addTri(key,a,c,d,u,v,w){
      if(!key.toLowerCase().includes('roof') || key==='roofSoffit')return;
      assert.ok([a,c,d,u,v,w].flat().every(Number.isFinite),id);
      top=Math.max(top,a[1],c[1],d[1]);
      // Additional dormer caps overlap the main gable intentionally.
      if(count++<s.t.length)covered+=Math.abs((c[0]-a[0])*(d[2]-a[2])-(d[0]-a[0])*(c[2]-a[2]))*.5;
    }
  },{addPolygon(p){assert.deepEqual(p,b.p);collisions++}});
  close(Math.abs(area),covered,id);
  close(top-b.yg-.14,s.crest,id);
  assert.equal(collisions,1,id);
  assert.equal(count,s.t.length+(b.i===5473?24:0),id);
  triangles+=count;
  if(streetWall) {
    // At Železničná the over-wall roof starts well above the window row.
    // The paint must continue seamlessly and the gutter follows the eave.
    assert.ok(paint);
    assert.deepEqual(upperPaint,paint);
    const vertex=s.v.find(([x,z])=>Math.hypot(x-streetWall[0],z-streetWall[1])<.001);
    assert.ok(vertex[2]>s.h+2);
    close(fascia-b.yg-.14,vertex[2],id);
  }
  if(b.i===5473) {
    assert.equal(panes,6);
    assert.equal(mesh.children.find(c=>c.material?.name==='shopDoorArch')?.count,1);
    assert.equal(houseEntry(b,7),9.47);
  }
  for(const [j,[h,windows]] of Object.entries(b.sectionWindows??{})) {
    const [x,z]=b.p[j], [a,c]=b.p[(+j+1)%b.p.length];
    const len=Math.hypot(a-x,c-z);
    const bays=houseLayout(b,+j,len,()=>0);
    const edited=houseLayout({...b,h:1.08*h},+j,len,()=>0);
    assert.equal(bays.length,windows.length,id+' edge '+j+' '+len);
    for(const [k,q] of bays.entries()) {
      close(q.t,windows[k][3],id);
      close(edited[k].t,q.t*1.08,id);
    }
  }
}
assert.equal(manual,6);
assert.ok(sections[3023].manual && sections[3023].after<.36*sections[3023].before);
assert.ok(cells>0 && after<before*.5);
console.log({houses:Object.keys(sections).length,triangles,manual,cells,before:before/cells,after:after/cells});
