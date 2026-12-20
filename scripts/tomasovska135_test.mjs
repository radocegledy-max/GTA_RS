import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {fitFronts} from '../src/engine/photoGeometry.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {DemField} from '../src/engine/dem.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';

const read=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
import {wallCamera} from '../src/engine/wallComparison.js';
import views from '../src/data/wall-blends.json' with {type:'json'};
const models=read('rs-buildings-3d'),survey=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
import {addOutbuildings} from "../src/engine/outbuildings.js";
const raw=read('rimavska-sobota-osm').buildings;
const source=structuredClone(models.find(b=>b.i===829));
const old=structuredClone(source);
useMeasuredHeights([old],read('rs-bu'),survey.facades,read('rs-height-estimates'));
addOutbuildings(models,raw,dem);
const original=models.length;
addTomasovska135(models,raw,dem);
assert.equal(models.length,original);
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
const scan=fitFronts(models,survey,()=>{}),V=THREE.Vector3;

import {addTomasovska135} from '../src/engine/tomasovska135.js';
import records from '../src/data/tomasovska135.json' with {type:'json'};
for(const r of records){
  const fresh=read('rs-buildings-3d').find(q=>q.i===r.i),osm=read('rimavska-sobota-osm').buildings;
  fresh.p[0][0]+=.09;
  addTomasovska135([fresh],osm);
  assert.equal(fresh.tomasovska135,undefined);
}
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

  const {camera}=wallCamera(source,6,views['829_6']);
  const px=p=>{const q=new V(...p).project(camera);return [(1+q.x)*203/2,(1-q.y)*76/2];};
  const openings=[[50,91,3,33],[155,196,3,33],[55,88,58,68],[165,196,58,68]];
  const panel=panels.find(P=>P.length===20);
  assert.ok(panel);
  for(const [j,expected] of openings.entries()){
    const points=panel.slice(4+j*4,8+j*4).map(px);
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
    const measured=[Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys)];
    expected.forEach((v,i)=>assert.ok(Math.abs(v-measured[i])<2,'829_6 '+measured));
  }
  ray(3,2.2,2.56,'winGlassModern',-.39);
  ray(3,7.3,2.56,'winGlassModern',-.41);
  ray(3,2.2,.69,'winGlassModern',-.33);
  ray(3,7.7,.69,'winGlassModern',-.29);
  ray(3,4.7,1.26,'plasterClean',.123);
  ray(3,5.7,.72,'plasterClean',.009);
  ray(1,1.05,2.53,'winGlassModern',-.16);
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

  for(let j=0;j<9;j++){
    const p=at(1,1.12,2.75,.62+(j+.5)*2.4/9);
    assert.ok(grid.contains(p.x,p.z));
    vertical(p,1.39-.16*j-2.75,'stair '+j);
  }
  for(const [e,u,d] of [[1,1.25,4.05],[5,.77,1.36]]){
    const p=at(e,u,1.5,d);
    assert.ok(!grid.contains(p.x,p.z));
    const hit=new THREE.Raycaster(p,new V(0,1,0)).intersectObject(scene,true)[0];
    assert.ok(hit&&hit.distance>2.33&&hit.distance<3.41,'covered bay '+e+' '+hit?.distance);
  }
  const [x,z,u,v]=rec.old.slice(6).flat(),L=Math.hypot(u-x,v-z);
  for(const [a,d,h] of [[6.2,-5.36,10.88],[5.74,-5.56,11.47]]){
    const p=new V(x+((u-x)*a-(v-z)*d)/L,base+15,z+((v-z)*a+(u-x)*d)/L);
    vertical(p,h-15,'chimney');
  }
  report.push({id,p,base,roof,ground:rec.ground,before:prior()});
}
if(!process.argv.includes('--report'))console.log('Tomašovská 1220/6, four openings, exterior stair, two open canopies.');
else console.log(JSON.stringify(report));
