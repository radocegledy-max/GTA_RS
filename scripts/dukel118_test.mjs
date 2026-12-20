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
const previousRoof=structuredClone(models.find(q=>q.i===2848).rf);
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
const scan=fitFronts(models,survey,()=>{}),V=THREE.Vector3;

import {prepareDukel118} from '../src/engine/dukel118.js';
import profiles from '../src/data/house-openings59.json' with {type:'json'};
const b=models.find(q=>q.i===2848),base=b.yg+.14,p=structuredClone(b.p);
assert.equal(b.h,3.44);
assert.equal(b.surveyRidge,8.41133);
assert.equal(b.rf.m,'hip');
const legacy=structuredClone(b);
delete legacy.roof46;
delete legacy.sectionEave;
legacy.rf=previousRoof;
legacy.surveyRidge=7.76;
legacy.rise=4.32;
for(const change of [m=>m.p[8][0]+=.08,m=>m.h+=.07,m=>m.zbgis=true,m=>m.rf.m='flat']){
  const stale=structuredClone(legacy);
  change(stale);
  prepareDukel118([stale]);
  assert.equal(stale.roof46,undefined);
}
function render(model){
  const builder=new BucketBuilder(),rings=[],panels=[],roof=[];
  const tri=builder.addTri.bind(builder),panel=builder.addPanel.bind(builder);
  builder.addTri=(key,a,b,c,...args)=>{
    const join=key==='plasterClean'&&model.roof46?.t.some(face=>
      [a,b,c].every(([x,y,z],i)=>{
        const [u,v,h]=model.roof46.v[face[i]];
        return Math.hypot(u-x,v-z,h+base-y)<.00001;
      }));
    if(join||key.toLowerCase().includes('roof'))roof.push([a,b,c]);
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
const {scene,panels,roof,rings}=render(b);
assert.deepEqual(p,b.p);
assert.deepEqual(rings[0],p);

assert.equal(rings.length,1);
assert.equal(roof.length,b.roof46.t.length);
assert.ok(panels.filter(a=>a.length===12).length>=2);
const area=ring=>Math.abs(ring.reduce((a,[x,z],i)=>{
  const [u,v]=ring[(i+1)%ring.length];return a+x*v-z*u;
},0))*.5;
const cells=roof.map(t=>area(t.map(([x,,z])=>[x,z])));
assert.ok(cells.every(a=>a>.000001));
assert.ok(Math.abs(area(p)-cells.reduce((v,a)=>v+a,0))<.0005);
const at=(edge,s,h,d)=>{
  const [x,z]=p[edge],[a,c]=p[(edge+1)%p.length],L=Math.hypot(a-x,c-z);
  return new V(x+(a-x)*s/L-(c-z)*d/L,base+h,z+(c-z)*s/L+(a-x)*d/L);
};
const ray=(edge,s,h,d=.65)=>{
  const start=at(edge,s,h,d),normal=at(edge,s,h,0).sub(start).normalize();
  return new THREE.Raycaster(start,normal).intersectObject(scene,true)[0];
};

const windows=[b.sectionWindows[8][1],profiles['2848_9'].windows];
for(const [e,row]of windows.entries())for(const [j,[l,y,r,t]]of row.entries()){
  const depth=[[.26,.36],[.31,.52]][e][j];
  for(const post of [.27,.74]){
    const hit=ray(8+e,l+post*(r-l),y+.38*(t-y));
    assert.equal(hit?.object.material.name,'winGlassModern',[e,j,post]);
    assert.ok(Math.abs(hit.distance-(.65+depth-.006))<.003);
  }
  assert.equal(ray(8+e,r+.12,(y+t)/2)?.object.material.name,'plasterClean');
  if(e)assert.ok(Math.abs(ray(9,l-.23,(y+t)/2).distance-.611)<.003);
}
const a=-40*Math.PI/180,tx=Math.cos(a),tz=Math.sin(a);
const point=(x,z)=>new V(189.4+x*tx-z*tz,base+11,735.7+x*tz+z*tx);
const top=new THREE.Raycaster(point(5.2,-.37),new V(0,-1,0)).intersectObject(scene,true)[0];
assert.ok(Math.abs(top.point.y-base-9.36)<.002);
const previous=render(legacy);
assert.ok(previous.roof.length>0&&legacy.rf.m==='mansard');
if(process.argv.includes('--report'))console.log(JSON.stringify({p,base,roof,legacy:previous.roof,windows}));
else console.log('Dukel. hrdinov 24: hip and wing, chimney, two side windows, two street windows with masonry surrounds.');
