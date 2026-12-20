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
const scan=fitFronts(models,survey,()=>{}),V=THREE.Vector3;

import {prepareDobsinskeho119} from '../src/engine/dobsinskeho119.js';
import surveyed from '../src/data/house-openings.json' with {type:'json'};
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

for(const id of [3086,3127]){
  const b=models.find(q=>q.i===id),base=b.yg+.14,p=structuredClone(b.p);
  assert.equal(b.rf.m,'flat');
  assert.equal(b.r,'roofFlatWhite');
  assert.ok(Math.abs(base+b.h+.72)<.00001);
  const legacy=structuredClone(b);
  delete legacy.roof46;
  delete legacy.sectionEave;
  delete legacy.surveyRidge;
  legacy.rf={m:'hip'};
  for(const change of [m=>m.p[0][0]+=.08,m=>m.h+=.07,m=>m.zbgis=true,m=>m.rf.m='flat']){
    const stale=structuredClone(legacy);
    change(stale);
    prepareDobsinskeho119([stale]);
    assert.equal(stale.roof46,undefined);
  }
  const {scene,panels,roof,rings}=render(b);
  assert.deepEqual(p,b.p);
  assert.deepEqual(rings,[p]);
  assert.equal(roof.length,2);
  assert.ok(roof.flat().every(([,y])=>Math.abs(y+.64)<.00001));
  const at=(edge,s,h,d)=>{
    const [x,z]=p[edge],[a,c]=p[(edge+1)%p.length],L=Math.hypot(a-x,c-z);
    return new V(x+(a-x)*s/L-(c-z)*d/L,base+h,z+(c-z)*s/L+(a-x)*d/L);
  };
  const ray=(edge,s,h,d=.65)=>{
    const start=at(edge,s,h,d),normal=at(edge,s,h,0).sub(start).normalize();
    return new THREE.Raycaster(start,normal).intersectObject(scene,true)[0];
  };
  if(id===3086){
    for(const x of [1.32,2.7,4.7,5.62,7.44,9.21]){
      assert.ok(Math.abs(ray(0,x,1.66).distance-1.13)<.001);
      assert.ok(Math.abs(ray(0,x,2.63).distance-.65)<.001);
      assert.equal(ray(0,x,3.55)?.object.material.name,'plasterClean');
    }
    assert.ok(Math.abs(ray(0,5.12,1.49).distance-.97)<.001);
    for(const [l,y,r,t] of surveyed['3086_2'][1]){
      const hit=ray(2,l+.62*(r-l),y+.38*(t-y));
      assert.equal(hit?.object.material.name,'winGlassModern');
      assert.ok(Math.abs(hit.distance-.81)<.003);
      assert.equal(ray(2,l+.62*(r-l),3.72)?.object.material.name,'plasterClean');
    }
    assert.equal(panels.filter(q=>q.length===12).length,1);
    // The existing ochre cladding beside the side door must survive.
    assert.ok(Math.abs(ray(3,4.01,2.34).distance-.524)<.003);
  }else{
    assert.ok(Math.abs(ray(0,1.58,1.29).distance-.625)<.001);
    assert.ok(Math.abs(ray(0,3.78,1.82).distance-.47)<.001);
    assert.ok(Math.abs(ray(1,.856,3.13).distance-.51)<.001);
    assert.ok(panels.every(q=>q.length===4));
    assert.equal(ray(0,3.21,3.85)?.object.material.name,'plasterClean');
    assert.equal(ray(1,3.13,1.12)?.object.material.name,'plasterClean');
  }
  report.push({id,p,base,h:b.h});
}
if(process.argv.includes('--report'))console.log(JSON.stringify(report));
else console.log('P. Dobšinského: joined roof caps, two recessed gates, two high windows, cabinet and ladder.');
