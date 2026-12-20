import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {fitFronts} from '../src/engine/photoGeometry.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {DemField} from '../src/engine/dem.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';

const read=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),survey=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
import {addOutbuildings} from "../src/engine/outbuildings.js";
const raw=read('rimavska-sobota-osm').buildings;
const source=structuredClone(models.find(b=>b.i===4066));
const old=structuredClone(source);
useMeasuredHeights([old],read('rs-bu'),survey.facades,read('rs-height-estimates'));
addOutbuildings(models,raw,dem);
const original=models.length;
addPivovarska136(models,raw,dem);
assert.equal(models.length,original);
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
const scan=fitFronts(models,survey,()=>{}),V=THREE.Vector3;

import {addPivovarska136} from '../src/engine/pivovarska136.js';
import records from '../src/data/pivovarska136.json' with {type:'json'};
for(const r of records){
  const fresh=read('rs-buildings-3d').find(q=>q.i===r.i),osm=read('rimavska-sobota-osm').buildings;
  fresh.p[0][0]+=.09;
  addPivovarska136([fresh],osm);
  assert.equal(fresh.pivovarska136,undefined);
}
import originals from '../src/data/house-openings.json' with {type:'json'};
const report=[];
function prior(){
  const faces=[];
  const tri=(key,a,b,c)=>{
    if(/^(rs_)?roof/.test(key)&&key!=='roofSoffit')faces.push([a,b,c]);
  };
  buildLoD3Buildings([old],dem,mats,{
    addTri:tri,addQuad(k,a,b,c,d){tri(k,a,b,c);tri(k,a,c,d);},addPanel(){}
  },{addPolygon(){},addCircle(){},addOrientedBox(){}},scan);
  return faces;
}
function render(model){
  const builder=new BucketBuilder(),rings=[],ceilings=[],panels=[],roof=[];
  const tri=builder.addTri.bind(builder),panel=builder.addPanel.bind(builder);
  builder.addTri=(key,a,b,c,...args)=>{
    if(args[5]===true&&args[3]?.[1]===1)roof.push([a,b,c]);
    tri(key,a,b,c,...args);
  };
  builder.addPanel=(key,P,...args)=>{
    if(key==='plasterClean')panels.push(P);
    panel(key,P,...args);
  };
  const instances=buildLoD3Buildings([model],dem,mats,builder,{addPolygon(q){rings.push(q);},addCircle(){},addCeiling(p,y){ceilings.push([p,y]);}},scan);
  const scene=builder.buildMeshes(mats);
  scene.add(instances);
  scene.updateMatrixWorld(true);
  return {scene,panels,roof,rings,ceilings};
}

for(const rec of records){
  const id=rec.i,b=models.find(q=>q.i===id),base=b.yg+.14,p=structuredClone(b.p);
  assert.equal(models.filter(q=>q.i===id).length,1);
  assert.deepEqual(p,rec.p);
  assert.deepEqual(raw[id].p,p);
  assert.equal(b.zbgis,rec.ref);
  assert.equal(b.estimate.source,'scan');
  assert.equal(b.c,'house');
  assert.deepEqual(b.buFootprint,rec.official);
  const {scene,panels,roof,rings,ceilings}=render(b);
  assert.deepEqual(p,b.p);
  assert.deepEqual(rings,[rec.ground,...rec.posts]);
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



  // The original 4066_3 crop spans the height of the old source
  // model (3.80 m). Preserve its central light, measured again on
  // the registered wall. The other lights have no clear camera crop.
  const [height,[[l,s,r,t]]]=originals['4066_3'];
  const facade=panels.find(q=>q.length===16);
  assert.ok(facade);
  const mid=facade.slice(8,12),levels=mid.map(q=>q[1]-base);
  assert.ok(Math.abs(Math.min(...levels)-s*source.h/height)<.08);
  assert.ok(Math.abs(Math.max(...levels)-t*source.h/height)<.24);
  assert.ok(Math.abs(new V(...mid[0]).distanceTo(new V(...mid[3]))-(r-l))<.08);
  ray(1,1.88,2.77,'winGlassModern',-.15);
  ray(1,6.81,2.77,'winGlassModern',-.22);
  ray(1,10.87,2.77,'winGlassModern',-.17);
  ray(1,5.91,2.77,'plasterClean',.009);
  ray(1,4.78,2.77,'plasterClean',0);
  ray(2,1.33,1.81,'winGlassModern',-.14);
  assert.equal(ceilings.length,8);
  const grid=new SpatialCollisionGrid();
  for(const p of rings)grid.addPolygon(p);
  for(const post of rec.posts){
    const center=post.reduce(([x,z],[a,b])=>[x+a/4,z+b/4],[0,0]);
    assert.ok(grid.contains(...center));
  }
  const vertical=(origin,dy,tag)=>{
    const hit=new THREE.Raycaster(origin,new V(0,Math.sign(dy),0)).intersectObject(scene,true)[0];
    assert.ok(hit&&Math.abs(hit.distance-Math.abs(dy))<.006,[tag,hit?.distance,dy].join('/'));
  };


  const [x,z,u,v]=rec.frame.flat(),L=Math.hypot(u-x,v-z);
  const local=(a,d,y)=>new V(x+((u-x)*a-(v-z)*d)/L,base+y,z+((v-z)*a+(u-x)*d)/L);
  for(const [a,d,h] of [[-1.91,-2.46,9.69],[-1.36,-1.23,9.37]])
    vertical(local(a,d,15),h-15,'vent');
  for(const d of [-1.6,0,1.5,3.8]){
    const p=local(9.18,d,1.60);
    assert.ok(!grid.contains(p.x,p.z));
    vertical(p,4.8505-.206*9.18+.0147*d-.135-1.60,'under lean-to');
  }
  for(const [j,[p,h]] of ceilings.entries()){
    assert.equal(p.length,4);
    if(j)assert.ok(h<ceilings[j-1][1]);
    assert.ok(h>base+2.25);
  }
  report.push({id,p,base,roof,ground:rec.ground,before:prior()});
}
if(!process.argv.includes('--report'))console.log('Pivovarská 173/14, three windows, side entrance and four canopy posts.');
else console.log(JSON.stringify(report));
