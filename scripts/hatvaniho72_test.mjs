import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {createHekschov,HEKSCHOV_EAVE} from '../src/engine/hekschov.js';
import {DemField} from '../src/engine/dem.js';

const dem=new DemField(JSON.parse(readFileSync(new URL('../public/data/rimavska-sobota-dem.json',import.meta.url))));
const mats=new Proxy({},{get:(m,k)=>m[k]??=new THREE.MeshStandardMaterial({name:k})});
for(const scale of [1,1.08]){
  const home=createHekschov(dem,mats,HEKSCHOV_EAVE*scale);
  home.updateMatrixWorld(true);
  function ray(d,y){
    const contact=home.localToWorld(new THREE.Vector3(-.4-.073*d,y,-d));
    const direction=new THREE.Vector3(1,0,-.073).normalize().applyQuaternion(home.quaternion);
    const origin=contact.clone().addScaledVector(direction,-1.25);
    const hit=new THREE.Raycaster(origin,direction,0,2.1).intersectObject(home,true)[0];
    assert.ok(hit,'Missing street surface '+d+','+y);
    return {material:hit.object.material.name,depth:1.25-hit.distance};
  }
  const axes=[3.74,7.64,9.64,12.95,16.04,18.04,21.39,25.19,29.14,33.05,37.05];
  for(const d of axes){
    const pane=ray(d+.22,7.22);
    assert.match(pane.material,/^HK_(night|glass|mirror|slate)$/,String(d));
    assert.ok(pane.depth<-.12);
    const ledge=ray(d,11.3);
    assert.ok(Math.abs(ledge.depth-.56)<.01);
    if([3.74,9.64,16.04,29.14].includes(d))continue;
    assert.match(ray(d+.21,2.86).material,/^HK_(night|glass|mirror|slate)$/);
  }
  for(const d of [4.1,6.55,11.3])assert.ok(ray(d,2.38).depth>=-.005);
  assert.equal(ray(3.74,2.51).material,'HK_yellow');
  assert.equal(ray(9.64,2).material,'HK_slate');
  assert.equal(ray(9.64,3).material,'HK_base');
  assert.equal(ray(16.04+.21,1).material,'HK_glass');
  assert.equal(ray(16.04+.21,3.55).material,'HK_mirror');
  assert.equal(ray(29.14+.52,2.4).material,'HK_glass');
  for(const d of [3.74,12.95,25.19,29.14,33.05])
    assert.equal(ray(d,9.56).material,'HK_chalk');
  console.log('I. Hatvaniho 2',{scale,upstairs:axes.length,streetDoors:2,portals:1});
}
