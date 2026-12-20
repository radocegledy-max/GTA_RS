import {canOccupy,vehicleHull} from '../src/engine/drivingCollision.js';
import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {buildRimavskaSobotaCity} from '../src/engine/city.js';
import {DemField} from '../src/engine/dem.js';
import {prepareYard64} from '../src/engine/yard64.js';
const read=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
prepareYard64(models,null,dem);
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
const V=THREE.Vector3;
const scene=new THREE.Scene();
const ctx = new Proxy({measureText:()=>({width:90}),createRadialGradient:()=>({addColorStop(){}})},
  {get:(target,key)=>target[key]??(()=>{})});
globalThis.document = {createElement:()=>({getContext:()=>ctx})};
const {colliderGrid}=buildRimavskaSobotaCity(scene,{buildings:[],roads:[],parks:[],waterways:[],railways:[]},dem,mats);
const root=scene.getObjectByName('RS_City_Root');
const trunks=root.children.find(q=>q.material===mats.treeBark);
const leaves=root.children.find(q=>q.material===mats.treeLeafCard);
const M=new THREE.Matrix4(),stems=[];
for(let i=0;i<trunks.count;i++){
  trunks.getMatrixAt(i,M);
  stems.push(new V().setFromMatrixPosition(M));
}
const rows=JSON.parse(file(new URL('../src/data/garage-trees112.json',import.meta.url)));
assert.equal(rows.length,8);
for(const [id,x,z,height,radius] of rows){
  const at=v=>Math.hypot(v.x-x,v.z-z);
  assert.equal(stems.filter(p=>at(p)<2.6).length,1,id+' duplicate trunk');
  const index=stems.findIndex(p=>at(p)<.001);
  assert.ok(index>=0,id+' missing trunk');
  const shape=colliderGrid.circles.find(p=>at(p)<.001);
  assert.ok(shape&&Math.abs(shape.r-(height+.15)*.30/9.5)<.001,id+' trunk radius');
  const driver=vehicleHull({width:1.9,length:4.7});
  assert.ok(!canOccupy(colliderGrid,x,z,0,driver),id+' car crosses trunk');
  assert.ok(!canOccupy(colliderGrid,x,z,0,null),id+' pedestrian inside trunk');
  const foot={x,z};
  assert.ok(colliderGrid.resolve(foot,.55).hit&&at(foot)>=.55+shape.r-.001);
  const box=new THREE.Box3();
  for(let j=8*index;j<8*index+8;j++){
    leaves.getMatrixAt(j,M);
    // Each unit card needs a finite area in the horizontal projection.
    // Previously two opposite cards regularly collapsed to narrow lines.
    const m=M.elements,area=Math.abs(m[0]*m[6]-m[2]*m[4]);
    assert.ok(area>.35*radius*radius,id+' edge-on canopy card '+j);
    for(let k=0;k<4;k++)box.expandByPoint(new V().fromBufferAttribute(leaves.geometry.attributes.position,k).applyMatrix4(M));
  }
  const ground=dem.heightAt(x,z);
  assert.ok(Math.abs(box.max.y-ground-height)<.01,id+' top');
  assert.ok(box.min.y>ground+3.45&&box.min.y<stems[index].y+(height+.15)*.48,id+' trunk joins crown');
  const span=box.getSize(new V());
  for(const width of [span.x,span.z])assert.ok(width>radius*1.35&&width<radius*2.35,id+' projected width '+width);
}
