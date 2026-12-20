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
addOkruzna123(models,raw,dem);
assert.equal(models.length,original);
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
const scan=fitFronts(models,survey,()=>{}),V=THREE.Vector3;

import {addOkruzna123} from '../src/engine/okruzna123.js';
import records from '../src/data/okruzna123.json' with {type:'json'};
for(const r of records){
  const pair=read('rs-buildings-3d').filter(q=>q.i===1710||q.i===1711);
  const fresh=pair.find(q=>q.i===r.i),osm=read('rimavska-sobota-osm').buildings;
  fresh.p[0][0]+=.09;
  addOkruzna123(pair,osm);
  assert.ok(pair.every(q=>q.okruzna123===undefined));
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
  assert.equal(b.zbgis,id===1710?rec.ref:undefined);
  assert.equal(b.estimate.source,'scan');
  assert.equal(b.c,'house');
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
    const start=at(edge,s,h,2.77),normal=at(edge,s,h,0).sub(start).normalize();
    const hit=new THREE.Raycaster(start,normal).intersectObject(scene,true)[0];
    assert.equal(hit?.object.material.name,mat,[id,edge,s,h,hit?.object.material.name].join('/'));
    assert.ok(Math.abs(hit.distance-(2.77-depth))<.004,[id,edge,s,h,hit.distance,depth].join('/'));
  };
  if(id===1710){
    ray(2,3.54,2.48,'winGlassModern',-.12);
    ray(2,2.22,5.86,'winGlassModern',-.17);
    ray(2,2.13,3.61,'plasterClean',1.85);
    ray(4,1.63,2.55,'winGlassModern',-.30);
    ray(4,1.63,5.65,'winGlassModern',-.29);
    const step=h=>{
      const a=at(2,3.41,2.1,h);
      return 2.1-new THREE.Raycaster(a,new V(0,-1,0)).intersectObject(scene,true)[0].distance;
    };
    assert.ok(Math.abs(step(.94)-1.19)<.002);
    assert.ok(step(1.81)<1.19&&step(3.84)<step(1.81));
  }else{
    assert.equal(b.r,'roofTerra');
    ray(2,1.81,1.22,'winGlassModern',-.34);
    ray(2,4.76,1.32,'winGlassModern',-.37);
    ray(2,1.21,4.05,'winGlassModern',-.31);
    ray(2,4.67,4.05,'winGlassModern',-.35);
    ray(2,4.95,4.05,'plasterClean',-.305);
    ray(2,2.15,2.36,'plasterClean',1.24);
  }
  report.push({id,p,base,roof,ground:rec.ground});
}
if(process.argv.includes('--report'))console.log(JSON.stringify(report));
else console.log('Okružná: two roofs, timber balconies, stepped landing, eight apertures and two cadastral outlines.');
