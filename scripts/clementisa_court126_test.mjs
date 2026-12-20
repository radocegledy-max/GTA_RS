import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {DemField} from '../src/engine/dem.js';
import {renderSportsPitch90} from '../src/engine/sportsCourts90.js';

const read=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const dem=new DemField(read('rimavska-sobota-dem'));
const grid=new SpatialCollisionGrid(),builder=new BucketBuilder();
const court=read('rimavska-sobota-osm').parks[9];
assert.ok(renderSportsPitch90(court,court.p,builder,dem,null,grid));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshBasicMaterial({side:THREE.DoubleSide})});
const meshes=builder.buildMeshes(mats,false,true),caster=new THREE.Raycaster();
function sample(x,z){
  caster.set(new THREE.Vector3(x,25,z),new THREE.Vector3(0,-1,0));
  const hits=caster.intersectObject(meshes,true);
  assert.ok(hits.length,[x,z]);
  const {point,face,object}=hits[0];
  return {y:point.y-dem.heightAt(x,z),tone:object.geometry.attributes.color.getX(face.a)};
}
function local(x,z,a){
  const c=Math.cos(a*Math.PI/180),s=Math.sin(a*Math.PI/180);
  return (u,v)=>[x+u*c-v*s,z+v*c+u*s];
}
const ring=local(-1566.129,-35.742,42.218);
for(const [x,z] of [[-1561.30,-41.06],[-1574.68,-43.5],[-1557.58,-27.99],[-1570.06,-29.62]]){
  assert.ok(grid.resolve({x,z},.12).hit);
  const {y,tone}=sample(x,z);
  assert.ok(y>.95&&y<1.10&&tone<.10,[x,z,y,tone]);
}
for(const [u,v] of [[0,0],[0,6.6],[0,7.18],[0,7.6]]){
  const [x,z]=ring(u,v);
  assert.ok(!grid.contains(x,z)&&!grid.resolve({x,z},.48).hit);
  assert.ok(sample(x,z).y<.12);
}
// Each of the four rounded corners is solid for the car, with the
// trimmed-off corner accessible from the outside.
for(const su of [-1,1])for(const sv of [-1,1]){
  const [x,z]=ring(su*9.75,sv*5.39);
  assert.ok(grid.resolve({x,z},.16).hit);
  assert.ok(sample(x,z).y>.95);
  const [X,Z]=ring(su*11.54,sv*7.18);
  assert.ok(!grid.resolve({x:X,z:Z},.8).hit);
}
const p=local(-1550.55,-78.16,43.668);
for(const [lines,t,vertical] of [
  [[-16.76,-13.12,-9.54,-5.9,-2.24,1.4,5.34,8.94,12.56,16.36],.2,true],
  [[12.16,15.68,19.28,22.76,26.36],41.03,true],
  [[-2.03,2.95],.27,false],[[39.34,44.54],18.06,false]
]){
  for(const s of lines){
    const read=n=>sample(...(vertical?p(n,t):p(t,n)));
    const joint=read(s);
    assert.ok(joint.tone<.2&&joint.y>0&&joint.y<.11,[s,t]);
    assert.ok(read(s+.37).tone>.31&&read(s-.37).tone>.31);
  }
}
console.log('Clementisa. Two concrete courts, 19 slab joints, curved boards, usable pedestrian gate.');
