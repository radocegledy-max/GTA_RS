import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {prepareYards50,renderYard50,renderYardRoof50} from '../src/engine/yards50.js';

const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const scan=get('rs-scan-facades'),all=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem'));
const original=new Map(all.map(b=>[b.i,structuredClone(b.p)]));
useMeasuredHeights(all,get('rs-bu'),scan.facades,get('rs-height-estimates'));
const blocks=new Map(all.map(b=>[b.i,b]));
const mats=new Proxy({},{get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
const tops={1872:4.87,2565:8.99,3832:8.18,4355:13.13};
const plans=['942_4','942_7','1401_0','1401_2','2803_12','2803_11','3832_3','3872_1','3872_3'];
let faces=0;
for(const id of new Set([...Object.keys(tops),...plans.map(key=>key.split('_')[0])])){
  const top=tops[id];
  const b=blocks.get(+id),base=b.yg+.14,copy=structuredClone(b);
  prepareYards50([b]);
  assert.deepEqual(b,copy);
  assert.deepEqual(b.p,original.get(+id));
  if(top){
    assert.equal(b.estimate.source,'scan');
    assert.equal(b.surveyRidge,top,id+' top');
  }
  let highest=-Infinity,coverage=0,glazing=0;
  const builder={
    addTri(k,a,c,d){
      assert.ok([a,c,d].flat().every(Number.isFinite));
      if(!k.includes('roof'))return;
      highest=Math.max(highest,a[1],c[1],d[1]);
      coverage+=area([a,c,d].map(([x,,z])=>[x,z]));
    },
    addQuad(k,a,c,d,e){
      assert.ok([a,c,d,e].flat().every(Number.isFinite));
      if(k==='sashPane'||k==='winGlassModern'||k==='garageWall')glazing++;
      if(k.includes('roof'))highest=Math.max(highest,a[1],c[1],d[1],e[1]);
    },
    addPanel(k,p){assert.ok(p.flat().every(Number.isFinite));},
  };
  if(top){
    assert.ok(renderYardRoof50(b,builder,base+b.h,b.r));
    assert.ok(Math.abs(coverage-area(b.p))<.003,id+' roof area '+coverage+' / '+area(b.p));
    assert.ok(Math.abs(highest-base-top)<.02,id+' roof top '+(highest-base)+' / '+top);
  }
  for(let i=0;i<b.p.length;i++){
    const expected=plans.includes(id+'_'+i);
    assert.equal(renderYard50(b,i,builder,base,dem),expected);
    if(expected)faces++;
  }
  let collisions=0,expected=glazing;
  glazing=0;highest=-Infinity;coverage=0;
  buildLoD3Buildings([b],dem,mats,builder,{addPolygon(){collisions++;}},scan);
  if(top)assert.ok(Math.abs(highest-base-top)<.02,id+' dispatch '+highest);
  assert.ok(glazing>=expected,id+' lost glazing '+glazing+' / '+expected);
  assert.equal(collisions,1,id+' collider');
}
console.log({roofs:Object.keys(tops).length,faces});
