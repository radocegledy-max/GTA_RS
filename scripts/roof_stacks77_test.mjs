import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial,Ray,Vector3,Box3} from 'three';
import {roofStacks77} from '../src/engine/roofStacks77.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const b=models.find(q=>q.i===30),base=b.yg+.14;
const near=(x,y)=>Math.abs(x-y)<1e-5;
const V=([x,y,z])=>new Vector3(x,y-base,z);
const stale=structuredClone(b);
stale.p[2][1]+=.14;
const fail={addQuad(){assert.fail('stale geometry');}};
roofStacks77(stale,fail,base+b.h);
roofStacks77({...b,c:'garage'},fail,base+b.h);
function collect(offset){
  const quads=[];
  roofStacks77(b,{addQuad(k,a,c,d,e){
    assert.ok([a,c,d,e].flat().every(Number.isFinite));
    quads.push([a,c,d,e].map(V));
  }},base+b.h+offset);
  return quads;
}
const expected=collect(0),higher=collect(.46);
assert.equal(expected.length,42);
assert.ok(higher.flat().every((p,j)=>near(p.y,expected.flat()[j].y+.46)));
const boxes=Array.from({length:7},(_,i)=>new Box3().setFromPoints(expected.slice(i*6,i*6+6).flat()));
for(const i of [1,2,4])assert.ok(near(boxes[i].max.y,9.99));
for(const i of [5,6])assert.ok(near(boxes[i].max.y,10.65));
for(const [i,j] of [[0,1],[0,2],[3,4],[1,5],[1,6]])assert.ok(boxes[i].intersectsBox(boxes[j]));
const hits=[],roofs=[],rings=[];
buildLoD3Buildings([b],dem,mats,{
  addPanel(){},
  addQuad(k,a,c,d,e){hits.push(JSON.stringify([a,c,d,e].map(V)));},
  addTri(k,a,c,d){if(/^(rs_)?roof/.test(k))roofs.push([a,c,d].map(V));}
},{addPolygon(q){rings.push(q);},addOrientedBox(){}},atlas);
assert.deepEqual(rings,[b.p]);
for(const q of expected)assert.ok(hits.includes(JSON.stringify(q)));
for(const p of expected[5].concat(expected[23])){
  const ray=new Ray(new Vector3(p.x,11,p.z),new Vector3(0,-1,0));
  const profiles=roofs.map(t=>ray.intersectTriangle(...t,false,new Vector3())).filter(Boolean);
  assert.ok(profiles.some(hit=>hit.y>p.y&&hit.y<9.86),[p,...profiles].map(p=>p.toArray()));
}
console.log('Verified both flues on the existing roof, three cap plates and two outlets.');
if(process.argv.includes('--report'))console.log(JSON.stringify([1,2,4,5,6].map(i=>boxes[i].getCenter(new Vector3()).toArray())));
