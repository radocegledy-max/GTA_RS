import {readFileSync} from 'node:fs';
import {MeshStandardMaterial} from 'three';
import assert from 'node:assert/strict';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {prepareYard64,renderYard64} from '../src/engine/yard64.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const raw=read('rimavska-sobota-osm').buildings,mats=new Proxy({},
  {get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
const b=models.find(q=>q.i===3079),original=structuredClone(b.p),map=structuredClone(raw[b.i].p);
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
const stale=structuredClone(b);stale.p[2][0]+=.3;
prepareYard64([stale],raw,dem);
assert.ok(!stale.yard64);
addOutbuildings(models,raw,dem);
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
assert.deepEqual(b.buFootprint,original);
assert.deepEqual(raw[b.i].buFootprint,map);
assert.deepEqual(raw[b.i].p,b.p);
assert.ok(Math.abs(area(b.p)-25.8895)<.001);
assert.ok(Math.abs(area(original)-53.26)<.001);
assert.equal(renderYard64({...b,h:5}),false);
assert.equal(renderYard64({...b,p:original}),false);
assert.equal(b.estimate.source,'scan');
const prior=structuredClone(b);
prepareYard64([b],raw,dem);
assert.deepEqual(b,prior);
const roofs=[],rings=[];
let quads=0;
buildLoD3Buildings([b],dem,mats,{
  addPanel(){assert.fail('unexpected window');},
  addQuad(k,a,c,d,e){
    assert.equal(k,'plasterClean');quads++;
    assert.ok([a,c,d,e].flat().every(Number.isFinite));
  },
  addTri(k,a,c,d){
    assert.equal(k,'roofBitumen');
    roofs.push([a,c,d]);
  }
},{addPolygon:p=>rings.push(p)});
assert.deepEqual(rings,[b.p]);
assert.equal(roofs.length,2);
assert.equal(quads,26);
const levels=roofs.flat().map(p=>p[1]-b.yg-.14);
assert.ok(Math.abs(Math.max(...levels)-4.07)<.001&&Math.abs(Math.min(...levels)-3.89)<.001);
const covered=roofs.reduce((s,t)=>s+area(t.map(([x,,z])=>[x,z])),0);
assert.ok(Math.abs(covered-area(b.p))<.001);
console.log({parcel:area(original),model:area(b.p),covered,quads});
