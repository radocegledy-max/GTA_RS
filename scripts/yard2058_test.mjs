import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {fitFronts} from '../src/engine/photoGeometry.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {BucketBuilder} from '../src/engine/city.js';
import {DemField} from '../src/engine/dem.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';

const read=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),survey=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
import {addOutbuildings} from "../src/engine/outbuildings.js";
addOutbuildings(models,read("rimavska-sobota-osm").buildings,dem);
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
const scan=fitFronts(models,survey,()=>{});

const b=models.find(q=>q.i===2058),base=b.yg+.14,p=structuredClone(b.p);
for(let pass=0;pass<2;pass++){
  useMeasuredHeights([b],read('rs-bu'),survey.facades,read('rs-height-estimates'));
  assert.equal(b.h,3.24);
  assert.equal(b.estimate.source,'scan');
  assert.equal(b.surveyRidge,3.66);
}
const builder=new BucketBuilder(),rings=[];
const scene=buildLoD3Buildings([b],dem,mats,builder,{addPolygon(q){rings.push(q);},addCircle(){}},scan);
scene.add(builder.buildMeshes(mats));
scene.updateMatrixWorld(true);
assert.deepEqual(rings,[p]);
const [x,z]=p[0],dx=p[1][0]-x,dz=p[1][1]-z,L=Math.hypot(dx,dz);
const normal=new THREE.Vector3(-dz/L,0,dx/L);
for(const [u,level,recess] of [[.16,1.9,0],[1.3,1.97,.10],[2.04,2.52,0],
  [2.91,2.22,0],[3.22,.84,0],[4.37,1.94,.12],[5.3,2.58,0],[5.5,.9,.12],[6.15,1.66,0]]){
  const at=new THREE.Vector3(x+u*dx/L,base+level,z+u*dz/L).addScaledVector(normal,1);
  const hits=new THREE.Raycaster(at,normal.clone().negate()).intersectObject(scene,true);
  assert.ok(Math.abs(hits[0]?.distance-1-recess)<.001,[u,level,hits[0]?.distance]);
}
const max=new THREE.Box3().setFromObject(scene).max.y-base;
assert.ok(Math.abs(max-3.66)<.01,max);
const ref=JSON.parse(file(new URL('../src/data/wall-reviews.json',import.meta.url)))['2058_0'];
assert.equal(ref.image,'1776946280.110954.jpg');
assert.ok(ref.base<2&&ref.top>3.67&&ref.left*L<.28&&ref.right*L>5.5);
if(process.argv.includes('--report'))console.log(JSON.stringify({p,base}));
