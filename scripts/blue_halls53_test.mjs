import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {prepareBlueHalls53,renderBlueHalls53} from '../src/engine/blueHalls53.js';

const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const scan=get('rs-scan-facades'),all=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem'));
const original=new Map(all.map(b=>[b.i,structuredClone(b.p)]));
useMeasuredHeights(all,get('rs-bu'),scan.facades,get('rs-height-estimates'));
const blocks=new Map(all.map(b=>[b.i,b]));
const mats=new Proxy({},{get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
const tops={3943:7.43,3995:4.99};
for(const id of [3943,3995]){
  const b=blocks.get(id),base=b.yg+.14,copy=structuredClone(b);
  prepareBlueHalls53([b]);
  assert.deepEqual(b,copy);
  assert.deepEqual(b.p,original.get(id));

  assert.equal(b.estimate.source,'scan');
  assert.equal(b.surveyRidge,tops[id]);

  if(id===3943)assert.deepEqual(b.blueHallBays53[4].map(q=>[q.l,q.r]),[[6.12,7.44],[8.49,9.54],[10.13,11.1]]);
  let high=-Infinity,covered=0,direct=true,front=0;
  const collect=(k,p)=>{
    assert.ok(p.flat().every(Number.isFinite));
    high=Math.max(high,...p.map(q=>q[1]-base));
    if(direct&&k===b.r){
      const w=p.map(([x,y,z])=>[.8*(x+1679.1)+.6*(z+357.6),y]);
      const ridge=id===3943?4.5:5.25,pitch=id===3943?.288:.356;
      if(w.every(([x])=>x>=ridge-.001)){
        front++;
        for(const [x,y] of w)assert.ok(Math.abs((base+tops[id]-y)-(x-ridge)*pitch)<.006);
      }else assert.ok(w.every(([x])=>x<=ridge+.001));
    }
    if(k.includes('roof')||k.includes('Roof'))covered+=area(p.map(([x,,z])=>[x,z]));
    if(direct&&p.length===3){
      const [x,y,z]=p.map(q=>new THREE.Vector3(...q));
      assert.ok(y.sub(x).cross(z.sub(x)).length()>1e-8,'degenerate '+id);
    }
  };
  const builder={addTri(k,a,c,d){collect(k,[a,c,d]);},addQuad(k,a,c,d,e){collect(k,[a,c,d,e]);},addPanel(k,p){collect(k,p);}};
  const replaces=renderBlueHalls53(b,builder,base+b.h,b.r,b.hallFinish53.rgb);
  assert.ok(replaces&&front>=2);
  assert.ok(Math.abs(covered-area(b.p))<.003,id+' roof area '+covered+'/'+area(b.p));
  let collisions=0;
  high=-Infinity;covered=0;direct=false;
  buildLoD3Buildings([b],dem,mats,builder,{addPolygon(){collisions++;}},scan);
  assert.ok(Math.abs(high-tops[id])<.02,id+' dispatch '+high);
  assert.ok(Math.abs(covered-area(b.p))<.003,id+' roof area '+covered+'/'+area(b.p));
  assert.equal(collisions,1,id+' collider');
}
console.log('Roof coverage, elevations and colliders checked on two halls.');
