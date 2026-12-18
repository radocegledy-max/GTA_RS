import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {addYardDepot50} from '../src/engine/yardDepot50.js';
const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const scan=get('rs-scan-facades'),all=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem'));
const raw=get('rimavska-sobota-osm').buildings;
const parcel=get('rs-parcels').find(p=>p.id==='852422_2830/15.C');
const ids=[5798,5809,6535];
const linked=get("rs-building-parcels");
for(const i of ids){assert.ok(parcel.buildings.includes(i));assert.deepEqual(linked[i],[parcel.id]);}
addOutbuildings(all,raw,dem);
assert.ok(raw[6535]);
const length=all.length;
addYardDepot50(all,raw,dem);
assert.equal(length,all.length);
useMeasuredHeights(all,get('rs-bu'),scan.facades,get('rs-height-estimates'));
const blocks=all.filter(b=>ids.includes(b.i));
assert.equal(blocks.length,3);
const mats=new Proxy({},{get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const area=p=>p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0)*.5;
let size=0,glazing=0;
for(const b of blocks){
  assert.deepEqual(b.p,raw[b.i].p);
  assert.ok(parcel.stavby.some(a=>a.ref===raw[b.i].zbgis));
  assert.equal(b.estimate.source,'scan');
  assert.ok(area(b.p)<0);
  size+=-area(b.p);
  let roof=0,highest=-Infinity;
  const colliders=[];
  const builder={addPanel(){},addQuad(k,a,c,d,e){
    assert.ok([a,c,d,e].flat().every(Number.isFinite));
    if(k==='winGlassModern')glazing++;
  },addTri(k,a,c,d){
    if(!k.endsWith('roofFlatWhite'))return;
    highest=Math.max(highest,a[1],c[1],d[1]);
    roof+=Math.abs(area([a,c,d].map(([x,,z])=>[x,z])));
  }};
  buildLoD3Buildings([b],dem,mats,builder,{addPolygon:p=>colliders.push(p)},scan);
  assert.deepEqual(colliders,[b.p]);
  assert.ok(Math.abs(roof+area(b.p))<.001,b.i+' roof '+roof);
  assert.ok(Math.abs(highest-(b.i===6535?8.23:6.37))<.001,b.i+' height '+highest);
}
assert.ok(Math.abs(size-Math.abs(area(parcel.rings[0])))<.001);
assert.ok(glazing>=25,glazing);
console.log({ids,size,glazing});
