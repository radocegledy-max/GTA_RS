import {wallCamera} from '../src/engine/wallComparison.js';
import * as THREE from 'three';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const data=k=>JSON.parse(readFileSync(new URL('../public/data/'+k+'.json',import.meta.url)));
const originals=new Map(data('rs-buildings-3d').map(b=>[b.i,b]));
const atlas=data('rs-scan-facades'),photos=new Set(atlas.photoKeys);
let checked=0,withPhoto=0;
for(const [key,rect] of Object.entries(atlas.facades)){
  const [id,edge]=key.split('_').map(Number),b=originals.get(id);
  const [i,left,low,right,high]=rect;
  assert.ok(atlas.atlases[i] && left>=0 && right<=1 && low>=0 && high<=1 && high>low && right>left,key);
  if(!b || id===2795)continue;
  const view=wallCamera(b,edge);
  assert.ok(view?.aspect>0,key);
  for (const k of [0,1]) for(const j of [0,1]){
    const [x,z]=b.p[(edge+k)%b.p.length];
    const v=new THREE.Vector3(x,b.yg+.14+j*b.h,z).project(view.camera);
    assert.ok(Math.abs(v.x-(2*k-1))<1e-6 && Math.abs(v.y-(2*j-1))<1e-6 && Math.abs(v.z)<1,key);
  }
  ++checked;
  if(photos.has(key))++withPhoto;
}
assert.ok(checked>4200 && withPhoto>1900);
console.log({checked,withPhoto});
