import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import measured from '../src/data/west-gates.json' with {type:'json'};
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {addSobotka} from '../src/engine/sobotka.js';
import {DemField} from '../src/engine/dem.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const dem=new DemField(read('rimavska-sobota-dem'));
const layers=read('rs-scan-facades');
const models=[];
addSobotka(models,[],dem);
const sampled=models.filter(b=>measured[b.i+'_'+b.garageEntry]);
assert.equal(sampled.length,78);
const mats=new Proxy({}, {get(target,k){return target[k]??=new THREE.MeshStandardMaterial({name:k})}});
const g=buildLoD3Buildings(sampled,dem,mats,{addQuad(){},addTri(){}},{addPolygon(){}},null);
const mesh=g.children.find(c=>c.material?.name==='gateSteel6');
assert.equal(mesh.count,87);
let m=0;
sampled.forEach(b=>{
  const key=b.i+'_'+b.garageEntry;
  assert.ok(layers.facades[key] && !layers.photoKeys.includes(key));
  assert.equal(b.c,'garage');
  assert.equal(b.f[b.garageEntry]&1,0);
  for(const sample of measured[key]){
    const c=new THREE.Color();
    mesh.getColorAt(m++,c);
    assert.deepEqual(c.convertLinearToSRGB().toArray().map(x=>Math.round(x*255)),sample);
  }
});
