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
addTrzna125(models,raw,dem);
assert.equal(models.length,original);
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
const scan=fitFronts(models,survey,()=>{}),V=THREE.Vector3;

import {addTrzna125} from '../src/engine/trzna125.js';
import records from '../src/data/trzna125.json' with {type:'json'};
for(const r of records){
  const pair=read('rs-buildings-3d').filter(q=>q.i===2727);pair.push({i:2721,p:structuredClone(records[1].old),c:'garage',h:2.6});
  const fresh=pair.find(q=>q.i===r.i),osm=read('rimavska-sobota-osm').buildings;
  fresh.p[0][0]+=.09;
  addTrzna125(pair,osm);
  assert.ok(pair.every(q=>q.trzna125===undefined));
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
  if(id===2727)assert.deepEqual(raw[id].p,p);
  assert.equal(b.zbgis,id===2727?rec.ref:undefined);
  assert.equal(b.estimate.source,'scan');
  assert.equal(b.c,id===2727?'house':'ancillary');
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
  if(id===2727){
    ray(2,2.51,1.66,'plasterClean',-.35);
    ray(2,3.21,3.8,'plasterClean',-.076);
    ray(4,.59,1.68,'plasterClean',-.69);
    ray(4,.68,2.78,'winGlassModern',-.69);
    ray(7,1.47,2.46,'winGlassModern',-.34);
    const step=h=>{
      const a=at(4,.80,1.2,h);
      return 1.2-new THREE.Raycaster(a,new V(0,-1,0)).intersectObject(scene,true)[0].distance;
    };
    for(const [v,h] of [[-.12,.87],[.2,.67],[.52,.47]])assert.ok(Math.abs(step(v)-h)<.003);
  }else{
    assert.equal(b.attachedTo,2727);
    assert.equal(b.r,'roofTerra');
    assert.equal(panels.length,2);
    ray(0,1.06,1.7,'plasterClean',0);
  }
  report.push({id,p,base,roof,ground:rec.ground});
}
if(process.argv.includes('--report'))console.log(JSON.stringify(report));
else console.log('Tržná 988/21: original IDs, street gable, red door, recessed entry, rear section and both collision rings.');
