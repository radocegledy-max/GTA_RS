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
addOkruzna121(models,raw,dem);
assert.equal(models.length,original);
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
const scan=fitFronts(models,survey,()=>{}),V=THREE.Vector3;

import {addOkruzna121,prepareOkruzna121} from '../src/engine/okruzna121.js';
import records from '../src/data/okruzna121.json' with {type:'json'};
const fresh=read('rs-buildings-3d').find(q=>q.i===1690);
fresh.p[0][0]+=.09;
prepareOkruzna121([fresh]);
assert.equal(fresh.okruzna121,undefined);
const report=[];
function render(model){
  const builder=new BucketBuilder(),rings=[],panels=[],roof=[];
  const tri=builder.addTri.bind(builder),panel=builder.addPanel.bind(builder);
  builder.addTri=(key,a,b,c,...args)=>{
    if(key.toLowerCase().includes('roof'))roof.push([a,b,c]);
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

for(const id of [1690,6575,1694]){
  const b=models.find(q=>q.i===id),base=b.yg+.14,p=structuredClone(b.p);
  assert.equal(models.filter(q=>q.i===id).length,1);
  const rec=records.find(q=>q.i===id);
  if(rec){
    assert.deepEqual(p,rec.p);
    assert.deepEqual(raw[id].p,p);
    assert.equal(b.zbgis,rec.ref);
    assert.equal(b.estimate.source,'scan');
    assert.equal(b.c,id===1690?'house':'ancillary');
  }
  const {scene,panels,roof,rings}=render(b);
  assert.deepEqual(p,b.p);
  assert.deepEqual(rings,[p]);
  const section=b.cloudRoof90??b.roof46;
  assert.equal(roof.length,section.t.length);
  assert.ok(Math.abs(Math.max(...roof.flat().map(([,h])=>h-base))-b.surveyRidge)<.001);
  const at=(edge,s,h,d)=>{
    const [x,z]=p[edge],[a,c]=p[(edge+1)%p.length],L=Math.hypot(a-x,c-z);
    return new V(x+(a-x)*s/L-(c-z)*d/L,base+h,z+(c-z)*s/L+(a-x)*d/L);
  };
  const ray=(edge,s,h,d=.65)=>{
    const start=at(edge,s,h,d),normal=at(edge,s,h,0).sub(start).normalize();
    return new THREE.Raycaster(start,normal).intersectObject(scene,true)[0];
  };
  if(id===1690){
    assert.equal(base,1.46);
    assert.deepEqual(b.buFootprint,rec.old);
    for(const [e,u,y,d] of [[1,2.77,2.18,.43],[2,6.43,2.21,.34],[2,10.26,2.37,.14]]){
      const hit=ray(e,u,y);
      assert.equal(hit?.object.material.name,'winGlassModern');
      assert.ok(Math.abs(hit.distance-(.65+d))<.003);
    }
    assert.equal(ray(2,1.74,2.21)?.object.material.name,'plasterClean');
  }else if(id===6575){
    assert.equal(b.c,'ancillary');
    assert.deepEqual(b.buFootprint,rec.original);
    assert.equal(ray(0,1.67,2.51)?.object.material.name,'plasterClean');
    assert.equal(panels.length,p.length);
    assert.ok(panels.every(a=>a.length===4));
  }else{
    assert.ok(b.okruznaNeighbor121);
    assert.ok(Math.abs(ray(3,4.96,2.6).distance-.39)<.003);
    assert.equal(ray(3,2.6,2.14)?.object.material.name,'winGlassModern');
    assert.equal(ray(0,5.55,2.1)?.object.material.name,'winGlassModern');
    assert.equal(ray(0,1.54,2.1)?.object.material.name,'plasterClean');
    assert.equal(ray(1,1.24,2.1)?.object.material.name,'plasterClean');
  }
  report.push({id,p,base,h:b.h,roof});
}
if(process.argv.includes('--report'))console.log(JSON.stringify(report));
else console.log('Okružná: BU 695535, extension 2388810, four measured windows, original front and three collision rings.');
