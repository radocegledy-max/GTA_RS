import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial,Ray,Vector3,Box3} from 'three';
import {zeleznicnaStacks93} from '../src/engine/zeleznicna93.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {fitFronts} from '../src/engine/photoGeometry.js';
import {DemField} from '../src/engine/dem.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),raw=structuredClone(models);
const atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const scan=fitFronts(models,atlas,()=>{});
const b=models.find(q=>q.i===4933),ground=b.yg+.14;
const stale=structuredClone(b);
stale.p[1][1]+=.14;
assert.equal(zeleznicnaStacks93(stale,null,ground+b.h),false);
assert.equal(zeleznicnaStacks93({...b,c:'garage'},null,ground+b.h),false);
assert.deepEqual(b.p,raw.find(q=>q.i===4933).p);
assert.equal(b.h,11.50);
const collect=delta=>{
  const rings=[],roof=[],caps=[],arms=[];
  let mast=false;
  buildLoD3Buildings([structuredClone({...b,h:b.h+delta})],dem,mats,{
    antennaPass(flag){mast=flag;},
    addQuad(k,a,c,d,e,u,v,w,t,n){
      assert.ok([a,c,d,e,n??[]].flat().every(Number.isFinite));
      if(k==='anthraciteMetal'&&n[1]>.99&&a[1]>ground+14.90+delta){
        (mast?arms:caps).push([a,c,d,e]);
      }
    },
    addTri(k,a,c,d,u,v,w,n){
      assert.ok([a,c,d,n??[]].flat().every(Number.isFinite));
      if(/^(rs_)?roof/.test(k))roof.push([a,c,d]);
    },
    addPanel(){}
  },{addPolygon(p){rings.push(p);},addOrientedBox(){}},scan);
  return {rings,roof,caps,arms};
};
const {rings,roof,caps,arms}=collect(0),higher=collect(.32);
assert.deepEqual(rings,[b.p]);
assert.equal(caps.length,5);
assert.equal(arms.length,2);
assert.ok(Math.abs(Math.max(...roof.flat().map(p=>p[1]))-ground-b.surveyRidge)<.001);
for(const key of ['roof','caps','arms']){
  const original={roof,caps,arms}[key];
  assert.ok(original.flat().every((p,j)=>Math.abs(higher[key].flat()[j][1]-p[1]-.32)<.00001));
}
for(const cap of [...caps,...arms]){
  const c=new Box3().setFromPoints(cap.map(p=>new Vector3(...p))).getCenter(new Vector3());
  const ray=new Ray(c,new Vector3(0,-1,0));
  const hits=roof.map(t=>ray.intersectTriangle(...t.map(p=>new Vector3(...p)),false,new Vector3())).filter(Boolean);
  assert.ok(hits.some(p=>p.y<c.y&&p.y>ground+13));
}
console.log('Verified Železničná 37 roof, five caps, two uprights, retained plan and height edits.');
if(process.argv.includes('--report'))console.log(JSON.stringify({rings,roof,caps,arms,ground}));
