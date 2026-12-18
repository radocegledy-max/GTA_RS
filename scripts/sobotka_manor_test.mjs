// node scripts/sobotka_manor_test.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DemField} from '../src/engine/dem.js';
import {addSobotka} from '../src/engine/sobotka.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {MeshStandardMaterial} from 'three';

const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const dem=new DemField(read('rimavska-sobota-dem'));
const models=[],raw=[];
addSobotka(models,raw,dem);
const manor=models.find(b=>b.i===6139),p=structuredClone(manor.p),flags=manor.f.slice();
const survey=read('rs-bu');
useMeasuredHeights(models,survey,{});
const before=structuredClone(manor);
useMeasuredHeights(models,survey,{});
assert.deepEqual(manor,before);
assert.deepEqual(manor.p,p);
assert.deepEqual(manor.f,flags);
assert.deepEqual(manor.f,[]);
assert.deepEqual(manor.p,raw[6139].p);
assert.equal(manor.p.length,24);
assert.equal(manor.buFootprint.length,7);
assert.deepEqual(read('rs-building-parcels')[6139],['852422_2889/2.C','852422_2889/5.C']);
assert.equal(manor.c,'historic');
assert.equal(manor.calibrated,true);

const mats=new Proxy({},{get:(cache,name)=>cache[name]??=new MeshStandardMaterial({name})});
const area=ring=>Math.abs(ring.reduce((a,[x,z],i)=>{
  const [x1,z1]=ring[(i+1)%ring.length];
  return a+x*z1-x1*z;
},0))/2;
assert.ok(Math.abs(area(manor.p)-825.78)<.01);
assert.ok(Math.abs(area(manor.buFootprint)-1125)<1);
const key=(a,b)=>[a.join(','),b.join(',')].sort().join('|');
for(const delta of [0,1.35]){
  const edited={...manor,h:manor.h+delta};
  const colliders=[],edges=new Map(),eaves=[];
  let peak=-Infinity,projected=0,windows=0;
  function collect(material,...points){
    assert.ok(points.flat().every(Number.isFinite));
    peak=Math.max(peak,...points.map(p=>p[1]));
    if(material==='sashPane')windows++;
    if(material==='roofSoffit'&&points[2][1]>points[1][1])eaves.push(points[3]);
    if(material!=='roofTerra')return;
    const footprint=area(points.map(([x,,z])=>[x,z]));
    assert.ok(footprint>1e-5);
    projected+=footprint;
    for(const [i,a] of points.entries()){
      const edge=key(a,points[(i+1)%3]);
      edges.set(edge,(edges.get(edge)??0)+1);
    }
  }
  const builder={addQuad:(k,a,b,c,d)=>collect(k,a,b,c,d),addTri:(k,a,b,c)=>collect(k,a,b,c)};
  buildLoD3Buildings([edited],dem,mats,builder,{addPolygon:p=>colliders.push(p)});
  assert.deepEqual(colliders,[manor.p]);
  assert.ok(Math.abs(peak-manor.y0-.14-survey[6139].h-delta)<1e-6);
  assert.ok(windows>0);
  assert.equal(eaves.length,manor.p.length);
  assert.ok(Math.abs(projected-area(eaves.map(([x,,z])=>[x,z])))<1e-6);
  // Only eaves belong to one triangle. Every ridge and valley joins two.
  for(const [i,a] of eaves.entries()){
    const edge=key(a,eaves[(i+1)%eaves.length]);
    assert.equal(edges.get(edge),1);
    edges.delete(edge);
  }
  for(const [edge,count] of edges)assert.equal(count,2,edge);
}
console.log('Sobôtka 24 · footprint, BU height, roof seams and edited height OK');
