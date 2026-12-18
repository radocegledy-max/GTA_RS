import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {prepareMarkusaRoofs58} from '../src/engine/markusaRoofs58.js';
import {streetHouseOpenings} from '../src/engine/streetHouses.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
const scan=read('rs-scan-facades');
const blocks=models.filter(b=>[5107,5112,5116].includes(b.i));
const before=structuredClone(blocks.map(b=>b.p));
useMeasuredHeights(models,read('rs-bu'),scan.facades,read('rs-height-estimates'));
assert.deepEqual(blocks.map(b=>b.p),before);
assert.deepEqual(models.filter(b=>b.markusaRoof58).map(b=>b.i),[5107,5112,5116]);
const copy=structuredClone(blocks);
prepareMarkusaRoofs58(blocks);
assert.deepEqual(blocks,copy);
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];
  return a+(x*v-z*u)*.5;
},0));
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k})});
for(const b of blocks){
  const base=b.yg+.14;
  let max=0,deck=0,terrace=0,panels=0,collisions=0,windows=0;
  const collect=(name,p)=>{
    assert.ok(p.flat().every(Number.isFinite));
    const a=area(p.map(([x,,z])=>[x,z]));
    const peak=Math.max(...p.map(v=>v[1]-base));
    if(/^(rs_)?roof/.test(name) && p.length===3){
      assert.ok(a>.00001,b.i+' degenerate roof triangle');
      deck+=a;
      if(peak<5)terrace+=a;
    }
    if(name==='winGlassModern')windows++;
    max=Math.max(max,peak);
  };
  const builder={addQuad(k,a,b,c,d){collect(k,[a,b,c,d]);},
    addTri(k,a,b,c){collect(k,[a,b,c]);},addPanel(k,p){panels++;collect(k,p);}};
  buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){assert.deepEqual(p,b.p);collisions++;}},scan);
  console.log({id:b.i,max,deck,terrace,panels,windows});
  assert.equal(collisions,1);
  assert.ok(Math.abs(deck-area(b.p))<1e-5,b.i+' '+deck+' vs '+area(b.p));
  assert.ok(Math.abs(max-({5107:9.69,5112:9.05,5116:8.42})[b.i])<.001);
  assert.equal(windows,({5107:6,5112:11,5116:1})[b.i]);
  if(b.i===5116){
    assert.ok(terrace>27&&terrace<30);
    assert.equal(streetHouseOpenings(b,0,10.02,()=>.38).length,8);
  }else assert.equal(terrace,0);
}
