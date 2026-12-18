import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {prepareServices49} from '../src/engine/services49.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {DemField} from '../src/engine/dem.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';

const read=n=>JSON.parse(file(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
const survey=read('rs-scan-facades'),bu=read('rs-bu');
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,bu,survey.facades,read('rs-height-estimates'));
assert.equal(models.filter(b=>b.services49).length,4);
for(const [id,peak,windows,entries] of [[2360,8.83,23,1],[2364,8.96,47,1],[2811,13.06,10,2]]){
  const b=models.find(q=>q.i===id),before=structuredClone(b);
  prepareServices49([b]);
  assert.deepEqual(b,before);
  let glass=0,doors=0,high=-Infinity,caps=0;
  const rings=[];
  const point=([x,y,z])=>{assert.ok(Number.isFinite(x+y+z));high=Math.max(high,y-b.yg-.14);};
  buildLoD3Buildings([b],dem,mats,{
    addPanel(k,p){p.forEach(point);},
    addQuad(k,a,c,d,e){[a,c,d,e].forEach(point);glass+=+(k==='winGlassModern');doors+=+(k==='shopGlass');caps+=+(k==='roofFlatWhite');},
    addTri(k,a,c,d){[a,c,d].forEach(point);}
  },{addPolygon(p){rings.push(p);}},survey);
  assert.deepEqual(rings[0],id===2811?b.p:(id===2360?[14,15,20,1]:[4,5,14,15]).map(k=>b.p[k]));
  assert.equal(rings.length,1);
  assert.ok(Math.abs(high-peak)<.001);
  assert.deepEqual([caps,glass,doors],[id===2811?0:1,windows,entries]);
  console.log({id,high,glass,doors});
}

// Retain the original shop and its collisions under the paired stacks.
function shop(enabled){
  const b={...models.find(q=>q.i===2312),services49:enabled};
  const caps=[],rings=[],walls=[];
  buildLoD3Buildings([b],dem,mats,{
    addPanel(k){walls.push(k);},
    addQuad(k,a,c,d,e){
      if(Math.min(a[1],c[1],d[1],e[1])<b.yg+b.h)walls.push(k);
      if(a[1]===c[1]&&c[1]===d[1]&&d[1]===e[1]&&a[1]>b.yg+b.h+2.49)
        caps.push(+(a[1]-b.yg-.14).toFixed(2));
    },
    addTri(){}
  },{addPolygon(p){rings.push(p);}},survey);
  return {rings,walls,caps};
}
const {rings,walls,caps}=shop(true),original=shop(false);
assert.deepEqual(rings,original.rings);
assert.deepEqual(walls,original.walls);
assert.equal(caps.filter(t=>t===6.45).length,2);
assert.equal(caps.filter(t=>t===6.2).length,2);
