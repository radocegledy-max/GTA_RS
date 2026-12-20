import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {BucketBuilder,SpatialCollisionGrid,buildRimavskaSobotaCity} from '../src/engine/city.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {streetProfile,applyRoadFits} from '../src/engine/roadFits.js';
import {addKupelnaLine96,kupelnaSpan96,nearKupelnaPost96,hasKupelnaLine96} from '../src/engine/kupelnaLine96.js';

const read=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),survey=read('rs-scan-facades'),osm=read('rimavska-sobota-osm');
const dem=new DemField(read('rimavska-sobota-dem'));
const b=models.find(q=>q.i===2757);
assert.ok(hasKupelnaLine96(b));
assert.ok(!hasKupelnaLine96({...b,p:b.p.slice(1)}));
const builder=new BucketBuilder(),grid=new SpatialCollisionGrid();
addKupelnaLine96(builder,grid,dem);
const mesh=builder.buckets.get('anthraciteMetal');
assert.ok(mesh.pos.every(Number.isFinite));
const posts=[[149.87,444.64],[169.76,455.20],[197.42,470.98]];
applyRoadFits(osm);
for(const [x,z] of posts){
  assert.ok(nearKupelnaPost96(x,z)&&grid.contains(x,z));
  assert.ok(grid.resolve({x:x-.5,z},.65).hit);
  assert.ok(!grid.contains(x+.3,z));
  for(const rd of osm.roads){
    const [,width,,,car]=streetProfile(rd);
    if(!car)continue;
    for(let j=1;j<rd.p.length;j++){
      const [a,c]=rd.p[j-1],[u,v]=rd.p[j],dx=u-a,dz=v-c;
      const t=Math.max(0,Math.min(1,((x-a)*dx+(z-c)*dz)/(dx*dx+dz*dz||1)));
      const d=Math.hypot(a+t*dx-x,c+t*dz-z);
      assert.ok(d>width/2+.115,'pole overlaps road '+rd.n);
    }
  }
}
assert.equal(kupelnaSpan96(0,11),null);
assert.equal(kupelnaSpan96(1,43),null);
const extension=Array.from({length:6},(_,i)=>Array.from({length:301},(_,j)=>kupelnaSpan96(i+1,11.5+j*.1)));
const lines=Array.from({length:7},(_,i)=>Array.from({length:201},(_,j)=>kupelnaSpan96(i,-10.5+j*.1)));
for(const [i,p] of [...lines,...extension].entries()){
  const v=THREE.Vector3;
  for(const [x,y,z] of p){
    assert.ok(!grid.contains(x,z)&&y-dem.heightAt(x,z)>4);
  }
  for(const j of [25,100,175]){
    const [x,y,z]=p[j],ray=new THREE.Ray(new v(x,y+.10,z),new v(0,-1,0));
    let hit=false;
    for(let k=0;k<mesh.idx.length;k+=3){
      const t=[0,1,2].map(m=>new v().fromArray(mesh.pos,mesh.idx[k+m]*3));
      const q=ray.intersectTriangle(...t,true,new v());
      if(q&&Math.abs(q.y-y)<.031)hit=true;
    }
    assert.ok(hit,'missed wire '+i);
  }
}
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
// Check roof clearance on actual meshes, including the two clipped ends.
const bucket=new BucketBuilder(),buildings=new SpatialCollisionGrid();
buildLoD3Buildings(models.filter(o=>o.i===2758||o.i===2753),dem,mats,bucket,buildings,survey);
assert.ok(!buildings.contains(...posts[2]));
const meshes=Array.from(bucket.buckets.values(),q=>{
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(q.pos,3));
  g.setIndex(q.idx);
  return new THREE.Mesh(g,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
});
for(const line of extension){
  let min=Infinity;
  for(const [x,y,z] of line){
    const ray=new THREE.Raycaster(new THREE.Vector3(x,20,z),new THREE.Vector3(0,-1,0));
    const q=ray.intersectObjects(meshes,false)[0];
    if(q)min=Math.min(min,y-q.point.y);
  }
  assert.ok(Number.isFinite(min)&&min>.55,min);
}
globalThis.document={createElement:()=>({getContext:()=>({
  createRadialGradient:()=>({addColorStop(){}}),fillRect(){}
})})};
try{
  const {colliderGrid}=buildRimavskaSobotaCity(new THREE.Scene(),{roads:[],buildings:[]},dem,mats,[],[b],{...survey,surveyViews:{}});
  for(const [x,z] of posts)assert.ok(colliderGrid.contains(x,z));
}finally{delete globalThis.document;}
console.log('Verified seven wire profiles plus six extensions and three pavement poles outside car lanes.');
if(process.argv.includes('--report'))console.log(JSON.stringify({lines,extension,posts,roof:b.roof46,base:b.yg+.14}));
