import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {prepareCukrovarska59} from '../src/engine/cukrovarska59.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),raw=read('rimavska-sobota-osm').buildings;
const dem=new DemField(read('rimavska-sobota-dem')),scan=read('rs-scan-facades');
const original=structuredClone(models.find(b=>b.i===4189).p);
addOutbuildings(models,raw,dem);
useMeasuredHeights(models,read('rs-bu'),scan.facades,read('rs-height-estimates'));
assert.deepEqual(models.filter(b=>b.cukrovarska59).map(b=>b.i),[4189]);
const b=models.find(q=>q.i===4189);
const copy=structuredClone(b);
prepareCukrovarska59([b],raw,dem);
assert.deepEqual(copy,b);
assert.deepEqual(b.buFootprint,original);
assert.deepEqual(b.p,raw[4189].p);
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];
  return a+(x*v-z*u)*.5;
},0));
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k})});
const base=b.yg+.14;
let max=0,structure=0,aerial=false,panels=0,deck=0,pitched=0,collisions=0,windows=0;
const tris=[];
const collect=(name,p)=>{
  assert.ok(p.flat().every(Number.isFinite));
  const q=p.map(([x,,z])=>[x,z]);
  const peak=Math.max(...p.map(v=>v[1]+2.81));
  if(/^(rs_)?roof/.test(name) && p.length===3){
    assert.ok(area(q)>.00001,b.i+' degenerate roof triangle');
    deck+=area(q);pitched++;tris.push(q);
  }
  if(name==='winGlassModern')windows++;
  if(!aerial)structure=Math.max(structure,peak);
  max=Math.max(max,peak);
};
const builder={antennaPass(v){aerial=v;},addQuad(k,a,b,c,d){collect(k,[a,b,c,d]);},
  addTri(k,a,b,c){collect(k,[a,b,c]);},addPanel(k,p){panels++;collect(k,p);}};
buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){assert.deepEqual(p,b.p);collisions++;}},scan);
console.log({id:b.i,structure,max,base,panels,pitched,windows,deck,plan:area(b.p),collisions});
assert.equal(collisions,1);
assert.ok(!aerial);
assert.ok(Math.abs(max-10.73)<1e-5);
assert.ok(Math.abs(structure-8.65)<1e-5);
assert.ok(Math.abs(deck-area(b.p))<1e-5);
assert.ok(Math.abs(deck-123.24)<.01);
assert.equal(pitched,19);
assert.equal(panels,1);
assert.equal(windows,4);
const adjacent=models.find(q=>q.i===5921);
for(const [x,z] of b.p.slice(2,4))
  assert.ok(adjacent.p.some(([u,v])=>Math.hypot(u-x,v-z)<.00001));
if(process.argv.includes('--report'))console.log(JSON.stringify({triangles:tris,b}));
