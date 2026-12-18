import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {preparePavilions48} from '../src/engine/pavilions48.js';
import {DemField} from '../src/engine/dem.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';

const read=n=>JSON.parse(file(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
const survey=read('rs-scan-facades'),bu=read('rs-bu');
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
useMeasuredHeights(models,bu,survey.facades,read('rs-height-estimates'));
assert.equal(models.filter(b=>b.pavilion48).length,2);
for(const [id,peak,windows,entries] of [[1616,4.73,3,0],[3039,4.96,5,1]]){
  const b=models.find(q=>q.i===id),before=structuredClone(b);
  preparePavilions48([b]);
  assert.deepEqual(b,before);
  let glass=0,doors=0,high=-Infinity,caps=0;
  const rings=[];
  const point=([x,y,z])=>{assert.ok(Number.isFinite(x+y+z));high=Math.max(high,y-b.yg-.14);};
  buildLoD3Buildings([b],dem,mats,{
    addPanel(k,p){p.forEach(point);},
    addQuad(k,a,c,d,e){[a,c,d,e].forEach(point);glass+=+(k==='winGlassModern');doors+=+(k==='shopGlass');caps+=+(k==='roofFlatWhite');},
    addTri(k,a,c,d){[a,c,d].forEach(point);}
  },{addPolygon(p){rings.push(p);}},survey);
  assert.deepEqual(b,before);
  if(id===3039)assert.deepEqual(rings[0],b.p);
  else{
    assert.equal(rings[0].length,4);
    assert.deepEqual(rings[0].slice(2),b.p.slice(2));
    for(const [j,d] of [[0,1.16],[1,1.11]]){
      const [x,z]=rings[0][j],[a,c]=b.p[j];
      assert.ok(Math.abs(Math.hypot(x-a,z-c)-d)<1e-5);
    }
  }
  assert.equal(rings.length,id===3039?3:1);
  assert.ok(Math.abs(high-peak)<.001);
  assert.deepEqual([caps,glass,doors],[1,windows,entries]);
  console.log({id,high,glass,doors});
}
