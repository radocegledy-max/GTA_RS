import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {prepareHurbanova60} from '../src/engine/hurbanova60.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),raw=read('rimavska-sobota-osm').buildings;
const dem=new DemField(read('rimavska-sobota-dem')),scan=read('rs-scan-facades');
const old=structuredClone(models.find(b=>b.i===5057));
const oldMap=structuredClone(raw[5057]);
const edited=structuredClone(old);
edited.p[0][0]+=.3;
prepareHurbanova60([edited],raw,dem);
assert.ok(!edited.hurban60);
assert.deepEqual(raw[5057],oldMap);
addOutbuildings(models,raw,dem);
useMeasuredHeights(models,read('rs-bu'),scan.facades,read('rs-height-estimates'));
const blocks=models.filter(b=>b.hurban60);
assert.equal(blocks.length,1);
const [b]=blocks;
const clone=structuredClone(b);
prepareHurbanova60([b],raw,dem);
assert.deepEqual(b,clone);
assert.equal(b.i,5057);
assert.equal(b.p.length,4);
assert.equal(b.r,'roofTerra');
assert.equal(b.garageEntry,3);
assert.deepEqual(b.buFootprint,old.p);
assert.deepEqual(b.p,raw[5057].p);
assert.deepEqual(raw[5057].buFootprint,oldMap.p);
const parcel=read('rs-parcels').find(q=>q.id==='852422_1058/3.C');
assert.deepEqual(parcel.rings[0].slice(0,-1).reverse(),b.p);
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];
  return a+(x*v-z*u)*.5;
},0));
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k})});
const base=b.yg+.14;
let max=0,gate=0,low=0;
const triangles=[],collisions=[];
const collect=(name,p)=>{
  assert.ok(p.flat().every(Number.isFinite));
  const peak=Math.max(...p.map(v=>v[1]-3.89));
  max=Math.max(max,peak);
  if(/^(rs_)?roof/.test(name)&&p.length===3){
    const xy=p.map(([x,,z])=>[x,z]);
    assert.ok(area(xy)>.001);
    triangles.push(xy);
    if(Math.abs(peak-3.87)<1e-5)low++;
  }
  if(p.length===4&&Math.abs(peak-3.18)<1e-5&&
      Math.hypot(p[1][0]-p[0][0],p[1][2]-p[0][2])>3&&p[0][1]<4.9)gate++;
};
const builder={addQuad(k,a,b,c,d){collect(k,[a,b,c,d]);},
  addTri(k,a,b,c){collect(k,[a,b,c]);},addPanel(k,p){collect(k,p);}};
buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){collisions.push(p);}},scan);
assert.deepEqual(collisions,[b.p]);
assert.equal(triangles.length,13);
assert.equal(low,2);
assert.equal(gate,1);
assert.ok(Math.abs(triangles.reduce((s,t)=>s+area(t),0)-area(b.p))<1e-5);
assert.ok(Math.abs(area(b.p)-141.7821)<.001);
assert.ok(Math.abs(max-7.51)<1e-5);
assert.ok(Math.abs(base+b.surveyRidge-3.89-max)<1e-5);
console.log('5057, roof area',area(b.p),'peak',max,'gate',gate,'low triangles',low);
if(process.argv.includes('--report'))console.log(JSON.stringify({b,base,triangles,top:max+3.89-base}));
