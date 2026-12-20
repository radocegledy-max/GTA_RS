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
const raw=read('rimavska-sobota-osm').buildings;
addOutbuildings(models,raw,dem);
const original=models.length;
addTolsteho133(models,raw,dem);
assert.equal(models.length,original);
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
const scan=fitFronts(models,survey,()=>{}),V=THREE.Vector3;

import {addTolsteho133} from '../src/engine/tolsteho133.js';
import records from '../src/data/tolsteho133.json' with {type:'json'};
for(const r of records){
  const fresh=read('rs-buildings-3d').find(q=>q.i===r.i),osm=read('rimavska-sobota-osm').buildings;
  fresh.p[0][0]+=.09;
  addTolsteho133([fresh],osm);
  assert.equal(fresh.tolsteho133,undefined);
}
const report=[];
function render(model){
  const builder=new BucketBuilder(),rings=[],panels=[],roof=[];
  const tri=builder.addTri.bind(builder),panel=builder.addPanel.bind(builder);
  builder.addTri=(key,a,b,c,...args)=>{
    if(args[5]===true&&args[3]?.[1]===1)roof.push([a,b,c]);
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

for(const rec of records){
  const id=rec.i,b=models.find(q=>q.i===id),base=b.yg+.14,p=structuredClone(b.p);
  assert.equal(models.filter(q=>q.i===id).length,1);
  assert.deepEqual(p,rec.p);
  assert.deepEqual(raw[id].p,p);
  assert.equal(b.zbgis,rec.ref);
  assert.equal(b.estimate.source,'scan');
  assert.equal(b.c,'house');
  assert.equal(b.r,'roofTerra');
  assert.deepEqual(b.roofFinish44.rgb,[1.191,3.066,4.613]);
  assert.deepEqual(b.buFootprint,rec.official);
  const {scene,panels,roof,rings}=render(b);
  assert.deepEqual(p,b.p);
  assert.deepEqual(rings,[rec.ground]);
  assert.equal(roof.length,rec.section.t.length);
  assert.ok(Math.abs(Math.max(...roof.flat().map(([,h])=>h-base))-b.surveyRidge)<.001);
  const at=(edge,s,h,d)=>{
    const [x,z]=rec.body[edge],[a,c]=rec.body[(edge+1)%rec.body.length],L=Math.hypot(a-x,c-z);
    return new V(x+(a-x)*s/L-(c-z)*d/L,base+h,z+(a-x)*d/L+(c-z)*s/L);
  };
  const ray=(edge,s,h,mat,depth)=>{
    const start=at(edge,s,h,1.75),normal=at(edge,s,h,0).sub(start).normalize();
    const hit=new THREE.Raycaster(start,normal).intersectObject(scene,true)[0];
    assert.equal(hit?.object.material.name,mat,[id,edge,s,h,hit?.object.material.name].join('/'));
    assert.ok(Math.abs(hit.distance-(1.75-depth))<.004,[id,edge,s,h,hit.distance,depth].join('/'));
  };
  for(const [u,d] of [[1.31,.12],[2.93,.11],[5.98,.13],[7.55,.19],[10.15,.20]])
    ray(0,u,2.68,'winGlassModern',-d);
  ray(1,1.44,2.58,'winGlassModern',-.16);
  ray(1,5.16,6.01,'plasterClean',-1.04);
  ray(7,1.64,1.63,'plasterClean',-.32);
  for(const [u,y,d] of [[3.97,5.22,.21],[7.57,3.69,.15],[7.61,5.37,.15]])
    ray(9,u,y,'winGlassModern',-d);
  for(const u of [.56,2.39,4.63,7.05,9.24])ray(0,u,2.60,'plasterClean',0);
  for(const u of [1.50,3.33,8.45])ray(3,u,2.78,'plasterClean',0);
  for(const u of [.33,3.66])ray(7,u,2.24,'plasterClean',0);
  for(const [u,d,h] of [[5.14,-2.77,8.50],[10.47,-2.21,8.72],[10.43,-5.90,11.05]]){
    const a=at(9,u,13,d);
    const top=new THREE.Raycaster(a,new V(0,-1,0)).intersectObject(scene,true)[0];
    assert.ok(Math.abs(13-top.distance-h)<.003);
  }
  report.push({id,p,base,roof,ground:rec.ground});
}
if(process.argv.includes('--report'))console.log(JSON.stringify(report));
else console.log('Tolstého 522/18, full house, roof windows, recessed terrace, garage and mast.');
