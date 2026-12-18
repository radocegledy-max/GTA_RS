import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {prepareWorkshop56,renderWorkshopFace56,renderWorkshopRoof56,renderWorkshopDetails56} from '../src/engine/workshop56.js';

const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const scan=get('rs-scan-facades'),all=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem'));
const original=new Map(all.map(b=>[b.i,structuredClone(b.p)]));
useMeasuredHeights(all,get('rs-bu'),scan.facades,get('rs-height-estimates'));
const blocks=new Map(all.map(b=>[b.i,b]));
const mats=new Proxy({},{get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;

import {renderWorkshopRoof48} from '../src/engine/workshops48.js';
const decks=[],edges=new Map();
for(const [id,h,ridge,peak,faces] of [
  [4089,3.15,11.25,11.25,[[0,1,4],[1,0,0],[3,1,10]]],
  [4092,3.14,11.08,11.08,[[0,1,10],[2,0,0]]],
  [5070,5.54,8.81,9.86,[[3,12,23]]],
  [4206,5.6,6.84,8.418,[[5,10,48]]],
  [5295,3.92,6.12,8.01,[]]
]){
  const b=blocks.get(id),base=b.yg+.14,copy=structuredClone(b);
  prepareWorkshop56([b]);
  assert.deepEqual(b,copy);
  assert.deepEqual(b.p,original.get(id));
  assert.equal(b.h,h);
  assert.equal(b.surveyRidge,ridge);
  const isHall=id===4089||id===4092;
  edges.set(id,[]);
  let high=-Infinity,covered=0,glass=0,holes=0,direct=true;
  const collect=(k,p)=>{
    assert.ok(p.flat().every(Number.isFinite));
    high=Math.max(high,...p.map(q=>q[1]-base));
    if(k==='winGlassModern')glass++;
    if(k.toLowerCase().includes('roofbitumen')){
      covered+=area(p.map(([x,,z])=>[x,z]));
      if(isHall&&direct){decks.push(...p);edges.get(id).push(...p);}
    }
    if(direct&&p.length<=4){
      const [x,y,z]=p.map(q=>new THREE.Vector3(...q));
      assert.ok(y.sub(x).cross(z.sub(x)).length()>1e-8,'degenerate '+id);
    }
  };
  const builder={addTri(k,a,c,d){collect(k,[a,c,d]);},addQuad(k,a,c,d,e){collect(k,[a,c,d,e]);},
    addPanel(k,p){holes+=(p.length-4)/4;collect(k,p);}};
  assert.equal(renderWorkshopRoof56(b,builder,base+b.h,b.r),isHall);
  renderWorkshopDetails56(b,builder,base);
  if(isHall)assert.equal(glass,76);
  function check(){
    assert.ok(Math.abs(high-peak)<.02,id+' roof height '+high);
    if(isHall)assert.ok(Math.abs(covered-area(b.p))<.003,id+' roof area '+covered+'/'+area(b.p));
  }
  for(const [edge,n,p] of faces){
    holes=glass=0;
    assert.ok(renderWorkshopFace56(b,edge,builder,base));
    assert.equal(holes,n);
    assert.equal(glass,p);
  }
  for(let i=0;i<b.p.length;i++)if(b.f[i]&1)assert.equal(renderWorkshopFace56(b,i,builder,base),false);
  check();
  let collisions=0;
  high=-Infinity;covered=0;direct=false;glass=0;holes=0;
  buildLoD3Buildings([b],dem,mats,builder,{addPolygon(){collisions++;}},scan);
  check();
  assert.ok(glass>=faces.reduce((s,f)=>s+f[2],isHall?76:0));
  assert.equal(collisions,1,id+' collider');
}
const heights=new Set(decks.map(([,y])=>y.toFixed(2)));
assert.deepEqual(heights,new Set(['7.98','13.58']));
const other=blocks.get(4099);
edges.set(4099,[]);
renderWorkshopRoof48(other,{addTri(key,...points){
  if(key===other.r)edges.get(4099).push(...points.slice(0,3));
}},other.yg+.14+other.h,other.r);
for(const [x,z,id,next] of [[-776.3338,-903.4798,4089,4092],[-791.6596,-922.0899,4092,4099]]){
  for(const height of [7.98,13.58]){
    function seam(i){
      const p=edges.get(i).find(([u,h,v])=>Math.hypot(u-x,h-height,v-z)<.001);
      assert.ok(p,i+' section stop at '+height);
      return p;
    }
    const a=seam(id),b=seam(next);
    assert.ok(a.every((v,i)=>Math.abs(v-b[i])<1e-6),'open section at '+id);
  }
}
console.log('Five workshops: 2 stepped decks, 4 lanterns, 5 stacks, 25 openings, 5 collision rings checked.');
