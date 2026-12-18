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
  function ray(x,y){
    const c=Math.cos(.006),s=Math.sin(.006);
    const contact=home.localToWorld(new THREE.Vector3(x*c,y,.37-x*s));
    const direction=new THREE.Vector3(-s,0,-c).applyQuaternion(home.quaternion);
    const origin=contact.clone().addScaledVector(direction,-1.25);
    const hit=new THREE.Raycaster(origin,direction,0,2.1).intersectObject(home,true)[0];
    assert.ok(hit,'Missing street surface '+x+','+y);
    return {material:hit.object.material.name,depth:1.25-hit.distance};
  }
  for(const [x,w] of [[4.12,1.65],[7.01,1.96],[9.79,1.96]]){
    assert.equal(ray(x,.86).material,'HK_base');
    assert.equal(ray(x,1.04).material,'HK_bronze');
    const pane=ray(x+.22,1.51);
    assert.match(pane.material,/^HK_(night|glass|mirror|slate)$/);
    assert.ok(Math.abs(ray(x,.86).depth-pane.depth-.318)<.01);
    assert.equal(ray(x,2.96).material,'HK_rose');
    assert.equal(ray(x,4.21).material,'HK_rose');
    assert.match(ray(x+.17,7.15).material,/^HK_(night|glass|mirror|slate)$/);
    for(const dir of [-1,1]){
      assert.equal(ray(x+dir*(w/2+.24),1.85).material,'HK_shopWall');
      assert.equal(ray(x+dir*(w/2-.05),1.85).material,'HK_iron');
    }
  }
  console.log('Hekschov roh',{scale,shop:3,upstairs:3});
}
