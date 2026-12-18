import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial} from 'three';
import sections from '../src/data/house-pitches68.json' with {type:'json'};
import {housePitch68,houseGround68} from '../src/engine/housePitches68.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
const ids=[2661,2672,2685,2752,2756,2759,2850,3077];
const ring=new Map(models.filter(q=>ids.includes(q.i)).map(q=>[q.i,structuredClone(q.p)]));
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
let samples=0,before=0,after=0,regular=0,attic=0;
const area=ring=>Math.abs(ring.reduce((r,[x,z],i)=>{
  const [a,c]=ring[(i+1)%ring.length];return r+x*c-a*z;
},0))*.5;
for(const i of ids){
  const b=models.find(q=>q.i===i),p=ring.get(i),base=b.yg+.14,s=sections[i];
  assert.deepEqual(b.p,p);
  const j=s.edge,[x,z]=p[j],[a,c]=p[(j+1)%p.length],L=Math.hypot(a-x,c-z);
  const ground=u=>dem.surfaceAt(x+(a-x)*u/L,z+(c-z)*u/L)-base;
  const wall=houseGround68(b,j,L,ground);
  assert.ok(wall?.pitch68,i);
  assert.equal(wall.windows.length,({2752:1,2759:3,3077:0})[i]??2,i);
  regular+=wall.windows.length;
  assert.equal(houseGround68({...b,homeDoors:{[j]:1}},j,L,ground),null);
  for(const edited of [{i:i+10000},{h:b.h+.2},{p:p.map(([x,z])=>[x-.6,z])},{roof46:{}},{airborneRoof:true}]){
    assert.equal(housePitch68({...b,...edited}),false);
  }
  const rings=[],roof=[],lights=[],holes=[];
  buildLoD3Buildings([b],dem,mats,{
    addPanel(k,pts){holes.push(...pts);},
    addQuad(k,a,c,d,e){
      const ps=[a,c,d,e];assert.ok(ps.flat().every(Number.isFinite));
      if(k==='winGlassModern'&&a[1]>base+b.h)lights.push(ps);
    },
    addTri(k,a,c,d,u,v,w){
      assert.ok([a,c,d,u,v,w].flat().every(Number.isFinite));
      if(k.includes('roof')&&k!=='roofSoffit')roof.push([a,c,d]);
    }
  },{addPolygon(q){rings.push(q);}});
  assert.deepEqual(rings,[p]);
  assert.equal(lights.length,({2672:1,2685:1,2752:2,2756:1,2759:2})[i]??0,i);
  attic+=lights.length;
  for(const {l,r,b:y,t} of wall.windows){
    for(const u of [l,r])for(const h of [y,t])assert.ok(holes.some(([X,Y,Z])=>
      Math.hypot(X-x-u*(a-x)/L,Y-base-h,Z-z-u*(c-z)/L)<.001),i);
  }
  const extra=({2661:4,2672:8,2685:6,2756:4,2759:12,2850:4})[i]??0;
  assert.equal(roof.length,s.t.length+extra,i);
  const core=roof.slice(0,s.t.length);
  const covered=core.reduce((sum,t)=>sum+area(t.map(([x,,z])=>[x,z])),0);
  assert.ok(Math.abs(covered-area(b.rf.e))<.0001,i+' covered eave');
  assert.ok(Math.abs(Math.max(...roof.flat().map(q=>q[1]-base))-b.surveyRidge)<.0001,i+' height');
  const edges=new Map();
  for(const [a,b,c] of core){
    for(const p of [[a,b],[b,c],[c,a]]){
      const key=JSON.stringify(p.sort());edges.set(key,(edges.get(key)??0)+1);
    }
  }
  assert.ok([...edges.values()].every(n=>n===1||n===2));
  assert.equal([...edges.values()].filter(n=>n===1).length,b.p.length+(i===3077?3:i===2752?1:0),i);
  assert.ok(s.stats[0][1]<s.stats[1][1]&&s.stats[0][2]>s.stats[1][2]);
  samples+=s.stats[0][0];before+=s.stats[0][1];after+=s.stats[1][1];
}
assert.deepEqual([attic,regular,samples,before,after],[7,14,26432,4377,13970]);
console.log({houses:ids.length,attic,regular,samples,before,after});
