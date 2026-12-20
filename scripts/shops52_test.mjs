import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {prepareShops52,renderShopRoof52} from '../src/engine/shops52.js';

const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const scan=get('rs-scan-facades'),all=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem'));
const original=new Map(all.map(b=>[b.i,structuredClone(b.p)]));
useMeasuredHeights(all,get('rs-bu'),scan.facades,get('rs-height-estimates'));
const blocks=new Map(all.map(b=>[b.i,b]));
const mats=new Proxy({},{get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
const tops={942:14.48,1796:4,2559:14.36,4051:13.23,4086:28.38};
for(const id of [942,1796,2559,3049,3310,4051,4086]){
  const b=blocks.get(id),base=b.yg+.14,copy=structuredClone(b);
  prepareShops52([b]);
  assert.deepEqual(b,copy);
  assert.deepEqual(b.p,original.get(id));
  if(tops[id]){
    assert.equal(b.estimate.source,'scan');
    assert.equal(b.surveyRidge,tops[id]);
  }else assert.equal(b.calibrated,true);
  let high=-Infinity,covered=0,lights=0,direct=true,accessory=false,tip=-Infinity;
  const collect=(k,p)=>{
    assert.ok(p.flat().every(Number.isFinite));
    if(accessory)tip=Math.max(tip,...p.map(q=>q[1]-base));
    else high=Math.max(high,...p.map(q=>q[1]-base));
    if(k==='glassCurtain')lights++;
    if(k.includes('roof')||k.includes('Roof'))covered+=area(p.map(([x,,z])=>[x,z]));
    if(direct&&p.length===3){
      const [x,y,z]=p.map(q=>new THREE.Vector3(...q));
      assert.ok(y.sub(x).cross(z.sub(x)).length()>1e-8,'degenerate '+id);
    }
  };
  const builder={antennaPass(on){assert.notEqual(on,accessory);accessory=on;},addTri(k,a,c,d){collect(k,[a,c,d]);},addQuad(k,a,c,d,e){collect(k,[a,c,d,e]);},addPanel(k,p){collect(k,p);}};
  const replaces=renderShopRoof52(b,builder,base+b.h);
  if(replaces)assert.ok(Math.abs(covered-area(b.p))<.003,id+' roof area '+covered+'/'+area(b.p));
  if(id===3049)assert.ok(lights>=2);
  let collisions=0;
  high=-Infinity;covered=0;direct=false;tip=-Infinity;
  buildLoD3Buildings([b],dem,mats,builder,{addPolygon(){collisions++;}},scan);
  assert.equal(accessory,false);
  if(id===4086)assert.equal(tip,35);
  assert.ok(Math.abs(high-(tops[id]??b.h+.42))<.02,id+' dispatch '+high);
  assert.ok(Math.abs(covered-area(b.p))<.003,id+' roof area '+covered+'/'+area(b.p));
  assert.equal(collisions,1,id+' collider');
}
console.log('Roof coverage, elevations and colliders checked on seven premises.');
