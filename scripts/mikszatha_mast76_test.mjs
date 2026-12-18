import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial,Ray,Vector3,Box3} from 'three';
import {mikszathaMast76} from '../src/engine/mikszathaMast76.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const b=models.find(q=>q.i===5016),base=b.yg+.14;
const near=(x,y)=>Math.abs(x-y)<1e-5;
const V=([x,y,z])=>new Vector3(x,y-base,z);
const stale=structuredClone(b);
stale.p[2][1]+=.14;
const fail={addQuad(){assert.fail('stale geometry');}};
mikszathaMast76(stale,fail,base+b.h);
mikszathaMast76({...b,c:'garage'},fail,base+b.h);
function collect(offset){
  const quads=[];
  mikszathaMast76(b,{addQuad(k,a,c,d,e){
    assert.ok([a,c,d,e].flat().every(Number.isFinite));
    quads.push([a,c,d,e].map(V));
  }},base+b.h+offset);
  return quads;
}
const expected=collect(0),higher=collect(.46);
assert.equal(expected.length,60);
assert.ok(higher.flat().every((p,j)=>near(p.y,expected.flat()[j].y+.46)));
const boxes=Array.from({length:10},(_,i)=>new Box3().setFromPoints(expected.slice(i*6,i*6+6).flat()));
assert.ok(near(boxes[1].max.y,9.97));
assert.ok(near(boxes[9].max.y,11.36));
for(const [i,j] of [[0,1],[1,2],[2,3],[3,4],[4,5],[4,6],[4,7],[2,8],[8,9]])
  assert.ok(boxes[i].intersectsBox(boxes[j]),'contact '+i+' '+j);
const hits=[],roofs=[],rings=[];
let on=false,pass=0;
buildLoD3Buildings([b],dem,mats,{
  antennaPass(flag){assert.notEqual(on,flag);on=flag;},
  addPanel(){},
  addQuad(k,a,c,d,e){if(on)pass++;hits.push(JSON.stringify([a,c,d,e].map(V)));},
  addTri(k,a,c,d){if(/^(rs_)?roof/.test(k))roofs.push([a,c,d].map(V));}
},{addPolygon(q){rings.push(q);},addOrientedBox(){}},atlas);
assert.deepEqual(rings,[b.p]);
assert.equal(pass,48);
assert.equal(on,false);
for(const q of expected)assert.ok(hits.includes(JSON.stringify(q)));
for(const p of expected[5]){
  const ray=new Ray(new Vector3(p.x,11,p.z),new Vector3(0,-1,0));
  assert.ok(roofs.some(t=>{const hit=ray.intersectTriangle(...t,false,new Vector3());return hit&&hit.y>p.y&&hit.y<9.86;}));
}
const [a,c,d,e]=expected[28];
const mid=(p,q)=>p.clone().lerp(q,.5);
assert.ok(near(mid(a,e).distanceTo(mid(c,d)),3.06));
console.log('Verified 3.06 m aerial, flue contact, independent antenna pass and editor offset');
if(process.argv.includes('--report'))console.log(JSON.stringify([mid(a,e).toArray(),mid(c,d).toArray()]));
