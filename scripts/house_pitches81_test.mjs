import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial,Ray,Vector3,Box3} from 'three';
import {prepareHousePitches81,kubanyhoStacks81} from "../src/engine/housePitches81.js";
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const readRaw=read('rs-buildings-3d');
const mesh={},stacks=[];
const area=p=>Math.abs(p.reduce((s,[x,z],j)=>{const [u,v]=p[(j+1)%p.length];return s+x*v-z*u;},0)/2);
const vector=p=>new Vector3(...p);
const height=(i,x,z)=>{
  const ray=new Ray(new Vector3(x,48,z),new Vector3(0,-1,0));
  const ys=mesh[i].map(t=>ray.intersectTriangle(...t.map(vector),false,new Vector3())).filter(Boolean).map(p=>p.y);
  assert.ok(ys.length,[i,x,z]);
  return Math.max(...ys);
};
for(const i of [4440,5002,5003]){
  const b=models.find(q=>q.i===i),base=b.yg+.14;
  assert.ok(b.roof46&&b.sectionEave===b.h);
  const stale=readRaw.find(q=>q.i===i);
  stale.h=b.roof46.previous;stale.p[2][1]+=.14;
  prepareHousePitches81([stale]);
  assert.ok(!stale.roof46);
  const rings=[],hits=new Set();
  mesh[i]=[];
  const collect=k=>assert.ok(k.every(Number.isFinite));
  buildLoD3Buildings([b],dem,mats,{
    addPanel(k,p){p.forEach(collect);},
    addQuad(k,a,c,d,e){hits.add(JSON.stringify([a,c,d,e]));[a,c,d,e].forEach(collect);},
    addTri(k,a,c,d){[a,c,d].forEach(collect);if(/^(rs_)?roof/.test(k))mesh[i].push([a,c,d]);}
  },{addPolygon(p){rings.push(p);},addOrientedBox(){}},atlas);
  assert.deepEqual(rings,[b.p]);
  assert.equal(mesh[i].length,b.roof46.t.length);
  assert.ok(Math.abs(area(b.p)-mesh[i].reduce((s,t)=>s+area(t.map(([x,y,z])=>[x,z])),0))<.00002);
  assert.ok(Math.abs(Math.max(...mesh[i].flat().map(p=>p[1]))-base-b.surveyRidge)<1e-5);
  if(i===5002){
    kubanyhoStacks81(b,{addQuad(k,a,c,d,e){
      const quad=[a,c,d,e];
      assert.ok(hits.has(JSON.stringify(quad)));
      stacks.push(quad);
    }},base+b.h);
    assert.equal(stacks.length,30);
    for(const j of [0,2])for(const [x,y,z]of stacks[j*6+5]){
      const h=height(i,x,z);
      assert.ok(y<h&&h<stacks[j*6+4][0][1]);
    }
  }
}
// The three shared segments are independently editable, but the
// third common edge ends at 77.897% of segment 2 of 5002.
const p=models.find(b=>b.i===5002).p;
let checks=0;
for(let j=0;j<3;j++){
  const [x,z]=p[j],[a,c]=p[j+1];
  const d=Math.hypot(a-x,c-z);
  for(let k=0;k<100;k++){
    const along=(k+.5)/100*(j===2 ? .7789 : 1);
    const u=x+(a-x)*along,v=z+(c-z)*along;
    const dx=(c-z)*.00007/d,dz=(x-a)*.00007/d;
    const delta=height(5002,u+dx,v+dz)-height(5003,u-dx,v-dz);
    assert.ok(Math.abs(delta)<.0002,delta);
    checks++;
  }
}
console.log('Verified three footprints, two stacks and',checks,'shared-edge samples.');
if(process.argv.includes('--report'))console.log(JSON.stringify({mesh,stacks}));
