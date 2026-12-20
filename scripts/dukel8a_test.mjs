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

const b=models.find(q=>q.i===2834),base=b.yg+.14,p=structuredClone(b.p);
assert.equal(b.h,4.64);
assert.equal(b.estimate.source,'scan');
assert.equal(b.rf.hipInset,3.64);
for(let pass=0;pass<2;pass++){
  useMeasuredHeights([b],read('rs-bu'),survey.facades,read('rs-height-estimates'));
  assert.equal(b.h,4.64);
  assert.equal(b.rf.hipInset,3.64);
  assert.equal(b.h+b.rise,7.21);
}
function render(model){
  const builder=new BucketBuilder(),rings=[],panels=[],roof=[];
  const tri=builder.addTri.bind(builder),panel=builder.addPanel.bind(builder);
  builder.addTri=(key,a,b,c,...args)=>{
    if(key==='rs_roofTerra')roof.push([a,b,c]);
    tri(key,a,b,c,...args);
  };
  builder.addPanel=(key,P,...args)=>{
    if(key==='plasterClean')panels.push(P);
    panel(key,P,...args);
  };
  const instances=buildLoD3Buildings([model],dem,mats,builder,{addPolygon(q){rings.push(q);},addCircle(){}},scan);
  const scene=builder.buildMeshes(mats);
  scene.add(instances);
  scene.updateMatrixWorld(true);
  return {scene,panels,roof,rings};
}
const {roof,rings}=render(b);
assert.deepEqual(rings,[p]);
assert.equal(roof.length,6);
assert.ok(Math.abs(Math.max(...roof.flat().map(v=>v[1]))-base-7.21)<.001);
const old=structuredClone(b);
old.h=3.53;
delete old.rf.hipInset;
delete old.rise;
delete old.surveyRidge;
delete old.estimate;
const legacy=render(old).roof;
assert.equal(legacy.length,6);
if(process.argv.includes('--report'))console.log(JSON.stringify({p,base,roof,legacy}));
