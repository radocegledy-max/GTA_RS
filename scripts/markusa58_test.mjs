import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {prepareMarkusa58} from '../src/engine/markusa58.js';
import {streetHouseOpenings} from '../src/engine/streetHouses.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
const scan=read('rs-scan-facades');
const blocks=models.filter(b=>[5300,5299,5094].includes(b.i));
const before=structuredClone(blocks.map(b=>b.p));
useMeasuredHeights(models,read('rs-bu'),scan.facades,read('rs-height-estimates'));
assert.deepEqual(blocks.map(b=>b.p),before);
assert.deepEqual(models.filter(b=>b.markusa58).map(b=>b.i),[5299]);
const copy=structuredClone(blocks);
prepareMarkusa58(blocks);
assert.deepEqual(blocks,copy);
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];
  return a+(x*v-z*u)*.5;
},0));
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k})});
for(const b of blocks){
  const base=b.yg+.14;
  const panes=[];
  let max=0,structure=0,aerial=false,panels=0,deck=0,pitched=0,collisions=0,windows=0;
  const collect=(name,p)=>{
    assert.ok(p.flat().every(Number.isFinite));
    const a=area(p.map(([x,,z])=>[x,z]));
    const peak=Math.max(...p.map(v=>v[1]-base));
    if(/^(rs_)?roof/.test(name) && p.length===3&&b.i===5299){
      assert.ok(a>.00001,b.i+' degenerate roof triangle');
      deck+=a;pitched++;
    }
    if(name==='winGlassModern')windows++;
    if(name==='sashPane')panes.push(p);
    if(!aerial)structure=Math.max(structure,peak);
    max=Math.max(max,peak);
  };
  const builder={antennaPass(v){aerial=v;},addQuad(k,a,b,c,d){collect(k,[a,b,c,d]);},
    addTri(k,a,b,c){collect(k,[a,b,c]);},addPanel(k,p){panels++;collect(k,p);}};
  buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){assert.deepEqual(p,b.p);collisions++;}},scan);
  assert.equal(collisions,1);
  assert.ok(!aerial);
  if(b.i===5299){
    assert.ok(Math.abs(max-7.53)<1e-5);
    assert.ok(Math.abs(deck-area(b.p))<1e-5);
    assert.equal(pitched,5);
    assert.equal(panels,5);
    assert.equal(windows,5);
  }else{
    const warm=b.i===5300;
    const edge=warm?2:0,[x,z]=b.p[edge],[a,c]=b.p[edge+1],len=Math.hypot(a-x,c-z);
    const bays=streetHouseOpenings(b,edge,len,u=>dem.surfaceAt(x+(a-x)*u/len,z+(c-z)*u/len)-base);
    assert.equal(bays.filter(q=>q.kind==='gate').length,1);
    const doors=bays.filter(q=>q.kind==='door');
    assert.equal(doors.length,1);
    assert.ok(Math.abs((doors[0].l+doors[0].r)/2-(warm?9.39:8.71))<.001);
    const setBack=warm?1.47:1.50;
    const glass=panes.filter(pts=>pts.every(([X,,Z])=>
      Math.abs(((Z-z)*(a-x)-(X-x)*(c-z))/len+setBack)<.001));
    assert.equal(glass.length,1);
    assert.ok(Math.abs(max-(warm?19.17:14.74))<.001);
    assert.ok(Math.abs(structure-(warm?10.58:8.8))<.001);
  }
  console.log({id:b.i,structure,max,panels,pitched,windows});
}
