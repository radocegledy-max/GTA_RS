import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {prepareWestGable60} from '../src/engine/westGable60.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),raw=read('rimavska-sobota-osm').buildings;
const dem=new DemField(read('rimavska-sobota-dem')),scan=read('rs-scan-facades');
const old=structuredClone(models.find(b=>b.i===1837));
const oldMap=structuredClone(raw[1837]);
const edited=structuredClone(old);
edited.p[0][0]+=.3;
prepareWestGable60([edited],raw,dem);
assert.ok(!edited.westGable60);
assert.deepEqual(raw[1837],oldMap);
addOutbuildings(models,raw,dem);
useMeasuredHeights(models,read('rs-bu'),scan.facades,read('rs-height-estimates'));
const blocks=models.filter(b=>b.westGable60);
assert.equal(blocks.length,1);
const [b]=blocks;
const clone=structuredClone(b);
prepareWestGable60([b],raw,dem);
assert.deepEqual(b,clone);
assert.equal(b.i,1837);
assert.equal(b.p.length,6);
assert.equal(b.r,'roofTerra');
assert.deepEqual(b.f,[0,0,1,1,0,0]);
assert.deepEqual(b.buFootprint,old.p);
assert.deepEqual(b.p,raw[1837].p);
assert.deepEqual(raw[1837].buFootprint,oldMap.p);
const parcel=read('rs-parcels').find(q=>q.id==='852473_439/4.C');
assert.deepEqual(parcel.buildings,[b.i]);
assert.deepEqual(parcel.stavby.map(q=>q.ref),[b.zbgis]);
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];
  return a+(x*v-z*u)*.5;
},0));
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k})});
const base=b.yg+.14;
let max=0,gables=0;
const triangles=[],collisions=[];
const collect=(name,p)=>{
  assert.ok(p.flat().every(Number.isFinite));
  const peak=Math.max(...p.map(v=>v[1]+3.14));
  max=Math.max(max,peak);
  if(/^(rs_)?roof/.test(name)&&p.length===3){
    const xy=p.map(([x,,z])=>[x,z]);
    assert.ok(area(xy)>.001);
    triangles.push(xy);
  }
  if(p.length===4&&name.includes('plasterClean')&&peak>8.5)gables++;
};
const builder={addQuad(k,a,b,c,d){collect(k,[a,b,c,d]);},
  addTri(k,a,b,c){collect(k,[a,b,c]);},addPanel(k,p){collect(k,p);}};
buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){collisions.push(p);}},scan);
assert.deepEqual(collisions,[b.p]);
assert.equal(triangles.length,6);
assert.equal(gables,5);
assert.ok(Math.abs(triangles.reduce((s,t)=>s+area(t),0)-area(b.p))<1e-5);
assert.ok(Math.abs(area(b.p)-93.55135)<.001);
assert.ok(Math.abs(max-9.19)<1e-5);
assert.ok(Math.abs(base+b.surveyRidge+3.14-max)<1e-5);
console.log('1837, roof area',area(b.p),'peak',max,'gable quads',gables);
if(process.argv.includes('--report'))console.log(JSON.stringify({b,base,triangles,top:max-3.14-base}));
