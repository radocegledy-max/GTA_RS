import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial,Ray,Vector3,Box3} from 'three';
import {freshFace80,freshRoof80,prepareFresh80} from "../src/engine/fresh80.js";
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const b=models.find(q=>q.i===1379),base=b.yg+.14;
assert.equal(b.c,'commercial');
assert.equal(b.use,'trade');
assert.equal(b.surveyRidge,4.85);
const stale=structuredClone(b);
stale.p[2][0]+=.21;
assert.equal(freshFace80(stale,11,null,base),false);
assert.equal(freshRoof80(stale,null,base+b.h),false);
const home={...b,c:'house',use:'residential',fresh80:false};
prepareFresh80([home]);
assert.equal(home.c,'house');
const panels=[],tiles=[],walls=[],direct=[];
const key=points=>JSON.stringify(points.map(p=>p.map(x=>+x.toFixed(5))));
const normal=(a,b,c,n,orient=false)=>{
  const v=new Vector3(...a),d=new Vector3(...b).sub(v),e=new Vector3(...c).sub(v);
  const signed=d.cross(e).dot(new Vector3(...n));
  assert.ok((orient?Math.abs(signed):signed)>1e-8,JSON.stringify([a,b,c,n]));
};
mats.retailLetters47={map:true};
let edge=-1,labels=0;
const builder={
  addPanel(k,pos,uv,ix,n){
    walls.push({edge,cells:(pos.length-4)/4});
    for(let i=0;i<ix.length;i+=3)normal(...ix.slice(i,i+3).map(j=>pos[j]),n);
    direct.push(key(pos));
  },
  addQuad(k,a,c,d,e,u,v,w,t,n,rgb){
    normal(a,c,d,n,true);
    normal(a,d,e,n,true);
    if(k==='retailLetters47'){
      assert.equal(edge,2);
      assert.ok([u,v,w,t].flat().every(x=>x>=0&&x<=1));
      labels++;
    }
    if(edge<0&&k==='anthraciteMetal'&&n[1]>.8&&Math.abs(n[0])>.1&&rgb[2]>rgb[0]*2)
      panels.push([a,c,d,e].map(([x,y,z])=>[x,y-base,z]));
    direct.push(key([a,c,d,e]));
  },
  addTri(k,a,c,d,u,v,w,n){
    normal(a,c,d,n,true);
    if(k==='roofBitumen')tiles.push([a,c,d]);
    direct.push(key([a,c,d]));
  }
};
assert.ok(freshRoof80(b,builder,base+b.h));
for(edge=0;edge<b.p.length;edge++)assert.ok(freshFace80(b,edge,builder,base,mats));
assert.equal(panels.length,38);
assert.equal(labels,1);
assert.deepEqual(walls.map(w=>w.cells),[0,0,0,0,0,0,0,0,0,0,0,4]);
function area(p){
  let s=0;
  p.forEach(([x,z],i)=>{const [u,v]=p[(i+1)%p.length];s+=x*v-z*u;});
  return Math.abs(s)/2;
}
assert.ok(Math.abs(area(b.p)-tiles.reduce((s,t)=>s+area(t.map(([x,y,z])=>[x,z])),0))<1e-6);
const emitted=new Set(),rings=[];
buildLoD3Buildings([b],dem,mats,{
  addPanel(k,p){emitted.add(key(p));},
  addQuad(k,a,c,d,e){emitted.add(key([a,c,d,e]));},
  addTri(k,a,c,d){emitted.add(key([a,c,d]));}
},{addPolygon(p){rings.push(p);},addOrientedBox(){}},atlas);
for(const code of direct)assert.ok(emitted.has(code),code);
assert.equal(rings.length,2);
assert.deepEqual(rings[0],b.p);
assert.ok(area(rings[1])>4);
console.log('1379 commercial. Checked 12 walls, 4 recessed openings, raised landing, FRESH sign, two roof levels and five paired solar rows.');
if(process.argv.includes('--report'))console.log(JSON.stringify(panels));
