import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial,Ray,Vector3,Box3} from 'three';
import {courtFace82,courtRoof82} from "../src/engine/courtyards82.js";
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const key=points=>JSON.stringify(points.map(p=>p.map(x=>+x.toFixed(5))));
const out={};
for(const i of [2082,2877]){
  const b=models.find(q=>q.i===i),base=b.yg+.14;
  assert.ok(b.courtyard82);
  const stale=structuredClone(b);
  stale.p[1][1]+=.14;
  assert.equal(courtFace82(stale,2,null,base),false);
  assert.equal(courtRoof82(stale,null,base+b.h),false);
  const walls=[],direct=[],roofs=[],cover=[],rings=[];
  const loc=([x,y,z])=>[x,y-base,z];
  const builder={
    addPanel(k,p){walls.push((p.length-4)/4);direct.push(key(p));},
    addQuad(k,a,c,d,e,u,v,w,t,n){
      assert.ok([a,c,d,e,n].flat().every(Number.isFinite));
      direct.push(key([a,c,d,e]));
      if(k==='anthraciteMetal'&&n[1]>.8&&Math.abs(n[0])>.1)cover.push([a,c,d,e].map(loc));
    },
    addTri(k,a,c,d,u,v,w,n){
      assert.ok([a,c,d,n].flat().every(Number.isFinite));
      if(k==='roofBrownTile'||k==='roofFlatWhite')roofs.push([a,c,d].map(loc));
      direct.push(key([a,c,d]));
    }
  };
  for(let j=0;j<b.p.length;j++)courtFace82(b,j,builder,base,dem);
  assert.equal(courtRoof82(b,builder,base+b.h,b.r,[1,1,1]),i===2877);
  assert.deepEqual(walls.filter(n=>n>0),i===2877?[3,4]:[3]);
  const emitted=new Set();
  buildLoD3Buildings([b],dem,mats,{
    addPanel(k,p){emitted.add(key(p));},
    addQuad(k,a,c,d,e){emitted.add(key([a,c,d,e]));},
    addTri(k,a,c,d){emitted.add(key([a,c,d]));}
  },{addPolygon(p){rings.push(p);},addOrientedBox(){}},atlas);
  for(const code of direct)assert.ok(emitted.has(code),code);
  assert.equal(rings.length,i===2877?3:1);
  assert.deepEqual(rings[0],b.p);
  if(i===2877){
    const area=p=>Math.abs(p.reduce((s,[x,z],j)=>{const [u,v]=p[(j+1)%p.length];return s+x*v-z*u;},0)/2);
    assert.ok(Math.abs(area(b.p)-roofs.reduce((s,t)=>s+area(t.map(([x,y,z])=>[x,z])),0))<1e-6);
    assert.equal(cover.length,1);
    assert.ok(Math.abs(Math.max(...roofs.flat().map(p=>p[1]))-5.91)<1e-5);
    out.cover=cover[0];out.roofs=roofs;
  }
}
console.log('Verified 2082 and 2877. Ten openings, both roof levels and separate canopy support collisions.');
if(process.argv.includes('--report'))console.log(JSON.stringify(out));
