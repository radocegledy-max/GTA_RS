import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial,Ray,Vector3,Box3} from 'three';
import {trznaWall85,trznaHip85} from "../src/engine/trzna85.js";
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const b=models.find(q=>q.i===2793),ground=b.yg+.14;
assert.deepEqual(b.p,read('rs-buildings-3d').find(q=>q.i===2793).p);
const stale=structuredClone(b);
stale.p[6][1]+=.14;
assert.equal(trznaWall85(stale,6,null,ground),false);
assert.equal(trznaHip85(stale,null,ground+b.h),false);
assert.equal(trznaWall85({...b,c:'garage'},5,null,ground),false);
const rings=[],roof=[],panes=[],caps=[];
buildLoD3Buildings([b],dem,mats,{
  addQuad(mat,a,c,d,e,u,v,w,t,n){
    const p=[a,c,d,e];assert.ok(p.flat().every(Number.isFinite));
    if(mat==='winGlassModern')panes.push(p);
    if(mat==='anthraciteMetal'&&n[1]>.99&&a[1]>ground+9.22)caps.push(p);
  },
  addTri(k,a,c,d){if(/^(rs_)?roof/.test(k))roof.push([a,c,d]);},
  addPanel(){}
},{addPolygon(p){rings.push(p);},addOrientedBox(){}},atlas);
assert.equal(rings.length,2);
assert.deepEqual(rings[0],b.p);
const [a,c,d]=rings[1];
assert.ok(Math.abs(Math.hypot(c[0]-d[0],c[1]-d[1])-3.24)<1e-6);
const [[x,z],[s,t]]=[b.p[6],b.p[7]],length=Math.hypot(s-x,t-z);
const U=(s-x)/length,V=(t-z)/length;
for(const [X,Z] of [a,c]){
  const u=(X-x)*U+(Z-z)*V,v=(Z-z)*U-(X-x)*V;
  assert.ok(Math.abs(v-(3.311375386161144-.016256674637790323*u))<1e-6);
}
const frontage=panes.filter(p=>p.every(([X,,Z])=>Math.abs((X-x)*U+(Z-z)*V-length)<.24));
assert.equal(frontage.length,2);
assert.equal(caps.length,1);
assert.ok(roof.length>b.roof46.t.length);
console.log('Verified merged Tržná 4 roof, chimney, separate collider, side plane and two front windows.');
if(process.argv.includes('--report'))console.log(JSON.stringify({rings,roof,panes:frontage,caps}));
