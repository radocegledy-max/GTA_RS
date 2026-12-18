import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {prepareWorkshops48,renderWorkshop48,renderWorkshopRoof48} from '../src/engine/workshops48.js';
const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const scan=get('rs-scan-facades'),all=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem'));
const original=new Map(all.map(b=>[b.i,structuredClone(b.p)]));
useMeasuredHeights(all,get('rs-bu'),scan.facades,get('rs-height-estimates'));
const blocks=new Map(all.map(b=>[b.i,b]));
const mats=new Proxy({},{get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
const tops={483:9.33,1121:6.69,3846:7.56,3893:5.42,4099:8.94,4203:4.77,5570:6.52};
const gateColor=new THREE.Color("#356694").toArray();
let faces=0;
for(const [id,top] of Object.entries(tops)){
  const b=blocks.get(+id),base=b.yg+.14,copy=structuredClone(b);
  prepareWorkshops48([b]);
  assert.deepEqual(b,copy);
  assert.deepEqual(b.p,original.get(+id));
  assert.equal(b.estimate.source,'scan');
  assert.equal(b.surveyRidge,top,id+' top');
  let highest=-Infinity,coverage=0,glazing=0,caps=0,blue=0;
  const builder={
    addTri(k,a,c,d){
      assert.ok([a,c,d].flat().every(Number.isFinite));
      if(!k.includes('roof'))return;
      if(k==='roofBitumen'&&Math.min(a[1],c[1],d[1])>base+6.32)caps++;
      highest=Math.max(highest,a[1],c[1],d[1]);
      coverage+=area([a,c,d].map(([x,,z])=>[x,z]));
    },
    addQuad(k,a,c,d,e,u0,u1,u2,u3,n,col){
      if(col&&gateColor.every((v,i)=>v===col[i]))blue++;
      assert.ok([a,c,d,e].flat().every(Number.isFinite));
      if(k==='sashPane'||k==='winGlassModern'||k==='garageWall')glazing++;
      if(k.includes('roof'))highest=Math.max(highest,a[1],c[1],d[1],e[1]);
    },
    addPanel(k,p){assert.ok(p.flat().every(Number.isFinite));},
  };
  assert.ok(renderWorkshopRoof48(b,builder,base+b.h,b.r));
  assert.ok(Math.abs(coverage-area(b.p))<.003,id+' roof area '+coverage+' / '+area(b.p));
  assert.ok(Math.abs(highest-base-top)<.02,id+' roof top '+(highest-base)+' / '+top);
  for(let i=0;i<b.p.length;i++){
    const expected=['4203_3','3893_2','3846_9'].includes(id+'_'+i);
    assert.equal(renderWorkshop48(b,i,builder,base,dem),expected);
    if(expected)faces++;
  }
  if(b.i===5570)assert.equal(caps,10,'five ridge caps');
  if(b.i===4203)assert.equal(blue,8,'seven double gates and one narrow leaf');
  let collisions=0,expected=glazing;
  glazing=0;highest=-Infinity;coverage=0;
  buildLoD3Buildings([b],dem,mats,builder,{addPolygon(){collisions++;}},scan);
  assert.ok(Math.abs(highest-base-top)<.02,id+' dispatch '+highest);
  assert.ok(glazing>=expected,id+' lost glazing '+glazing+' / '+expected);
  assert.equal(collisions,1,id+' collider');
}
console.log({heights:Object.keys(tops).length,faces});
