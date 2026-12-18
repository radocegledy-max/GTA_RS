import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {terminal58,prepareIndustrial58,renderPlatforms58,renderIndustrialFace58,renderIndustrialRoof58} from '../src/engine/industrial58.js';

const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const scan=get('rs-scan-facades'),all=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem'));
const original=new Map(all.map(b=>[b.i,structuredClone(b.p)]));
useMeasuredHeights(all,get('rs-bu'),scan.facades,get('rs-height-estimates'));
const blocks=new Map(all.map(b=>[b.i,b]));
const mats=new Proxy({},{get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;

const rect=([x,z,w,d,a])=>[[-1,-1],[-1,1],[1,1],[1,-1]].map(([i,j])=>[
  x+(i*w*Math.cos(a)+j*d*Math.sin(a))/2,z+(-i*w*Math.sin(a)+j*d*Math.cos(a))/2
]);
function disjoint(p,q){
  const outside=(r,s)=>r.some(([x,z],i)=>{
    const [u,v]=r[(i+1)%r.length];
    return s.every(([a,c])=>(u-x)*(c-z)-(v-z)*(a-x)>0);
  });
  return outside(p,q)||outside(q,p);
}
const islands=terminal58.islands.map(rect),buses=terminal58.buses.map(([x,z,a])=>rect([x,z,11.2,2.7,a]));
buses.forEach((p,i)=>{
  for(const q of [...islands,...buses.slice(0,i)])assert.ok(disjoint(p,q),'bus '+i);
});
for(const [id,h,top,n] of [
  [3114,5.46,5.46,7],[3115,5.57,5.57,16],[4322,4.99,12.58,1],
  [3857,6.2,11.39,1],[2803,3.72,7.91,1],[3051,6.73,10.36,1],[2075,8.19,13.07,1]
]){
  const b=blocks.get(id),copy=structuredClone(b),bus=b.c==='canopy';
  const base=bus?b.y0:b.yg+.14;
  prepareIndustrial58([b]);
  assert.deepEqual(b,copy);
  assert.deepEqual(b.p,original.get(id));
  assert.equal(b.h,h);
  assert.ok(b.industrial58,'not prepared '+id);
  let high=-Infinity,covered=0,ceilings=0,polygons=0,direct=true;
  const collect=(k,p)=>{
    assert.ok(p.flat().every(Number.isFinite));
    high=Math.max(high,...p.map(q=>q[1]-base));
    if(k.toLowerCase().includes((bus?'roofFlatWhite':b.r).toLowerCase()))covered+=area(p.map(([x,,z])=>[x,z]));
    if(direct&&p.length<=4){
      const [x,y,z]=p.map(q=>new THREE.Vector3(...q));
      assert.ok(y.sub(x).cross(z.sub(x)).length()>1e-8,'degenerate '+id);
    }
  };
  const grid={
    addCeiling(p,y){assert.deepEqual(p,b.p);assert.ok(Math.abs(y-base-h+1.17)<1e-6);ceilings++;},
    addPolygon(p){
      if(bus){
        assert.ok(Math.abs(area(p)-.37**2)<1e-6);
        for(const q of buses)assert.ok(disjoint(p,q),'post in a bus');
        assert.ok(!disjoint(p,islands[id-3114]),'post off island');
      }
      polygons++;
    }
  };
  const builder={addQuad(k,...p){collect(k,p.slice(0,4));},addTri(k,...p){collect(k,p.slice(0,3));},
    addPanel(k,p){collect(k,p);}};
  assert.equal(renderPlatforms58(b,builder,dem,grid),bus);
  assert.equal(renderIndustrialRoof58(b,builder,base+h,(...p)=>collect(b.r,p)),id===4322);
  assert.equal(renderIndustrialFace58(b,7,builder,base),id===4322);
  const check=()=>{
    assert.ok(Math.abs(high-top)<.02,id+' roof height '+high);
    if(bus||id===4322||(!direct&&id===2803))assert.ok(Math.abs(covered-area(b.p))<.003,id+' roof area '+covered+'/'+area(b.p));
    if(bus||!direct)assert.equal(polygons,n,id+' collider');
    assert.equal(ceilings,bus?1:0);
  };
  check();
  direct=false;high=-Infinity;covered=ceilings=polygons=0;
  buildLoD3Buildings([b],dem,mats,builder,grid,scan);
  check();
}
console.log('Seven sites verified, including station clearances, 23 pillars, roof silhouettes and original outlines.');
