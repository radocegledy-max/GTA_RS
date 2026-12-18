import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {prepareMlynska55,renderMlynskaFace55,renderMlynskaRoof55} from '../src/engine/mlynska55.js';

const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const scan=get('rs-scan-facades'),all=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem'));
const original=new Map(all.map(b=>[b.i,structuredClone(b.p)]));
useMeasuredHeights(all,get('rs-bu'),scan.facades,get('rs-height-estimates'));
const blocks=new Map(all.map(b=>[b.i,b]));
const mats=new Proxy({},{get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;

for(const [id,h,ridge,peak,faces] of [
  [2864,5.28,9.56,10.44,[[0,2,3],[7,2,4]]],
  [3129,3.92,4.24,4.24,[[2,3,18],[3,2,8]]],
  [3186,2.88,4.02,6.38,[[1,1,3]]],
  [2024,5.17,13.43,13.43,[[2,6,6]]]
]){
  const b=blocks.get(id),base=b.yg+.14,copy=structuredClone(b);
  prepareMlynska55([b]);
  assert.deepEqual(b,copy);
  assert.deepEqual(b.p,original.get(id));
  assert.equal(b.h,h);
  assert.equal(b.surveyRidge,ridge);
  assert.equal(b.estimate.source,'scan');
  let high=-Infinity,covered=0,glass=0,holes=0,direct=true;
  const collect=(k,p)=>{
    assert.ok(p.flat().every(Number.isFinite));
    high=Math.max(high,...p.map(q=>q[1]-base));
    if(k==='winGlassModern')glass++;
    if(k.toLowerCase().includes('roofflatwhite'))
      covered+=area(p.map(([x,,z])=>[x,z]));
    if(direct&&p.length===3){
      const [x,y,z]=p.map(q=>new THREE.Vector3(...q));
      assert.ok(y.sub(x).cross(z.sub(x)).length()>1e-8,'degenerate '+id);
    }
  };
  const builder={addTri(k,a,c,d){collect(k,[a,c,d]);},addQuad(k,a,c,d,e){collect(k,[a,c,d,e]);},
    addPanel(k,p){holes+=(p.length-4)/4;collect(k,p);}};
  assert.equal(renderMlynskaRoof55(b,builder,base+b.h,b.r),id!==2024);
  function check(){
    assert.ok(Math.abs(high-peak)<.02,id+' roof height '+high);
    if(id!==2024)assert.ok(Math.abs(covered-area(b.p))<.003,id+' roof area '+covered+'/'+area(b.p));
  }
  if(id!==2024)check();
  for(const [edge,n,p] of faces){
    holes=glass=0;
    assert.ok(renderMlynskaFace55(b,edge,builder,base));
    assert.equal(holes,n);
    assert.equal(glass,p);
  }
  let collisions=0;
  high=-Infinity;covered=0;direct=false;glass=0;holes=0;
  buildLoD3Buildings([b],dem,mats,builder,{addPolygon(){collisions++;}},scan);
  check();
  assert.ok(glass>=faces.reduce((s,f)=>s+f[2],0));
  assert.equal(collisions,1,id+' collider');
}
console.log('Mlynská area: 3 roof profiles, 6 facades, 16 openings, 42 panes, 4 colliders checked.');
