import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {BucketBuilder,SpatialCollisionGrid,buildRimavskaSobotaCity} from '../src/engine/city.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {fitFronts} from '../src/engine/photoGeometry.js';
import {streetProfile,applyRoadFits} from '../src/engine/roadFits.js';
import {addSedliackaLines105,hasSedliacka105,nearSedliackaPost105,sedliackaSpan105} from '../src/engine/sedliacka105.js';

const read=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),survey=read('rs-scan-facades'),osm=read('rimavska-sobota-osm');
const dem=new DemField(read('rimavska-sobota-dem'));
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
const blocks=models.filter(q=>[1059,1060].includes(q.i));
assert.ok(hasSedliacka105(blocks));
for(const b of blocks)assert.ok(!hasSedliacka105([b]));
const builder=new BucketBuilder(),grid=new SpatialCollisionGrid();
addSedliackaLines105(builder,grid,dem);
const vertex=THREE.Vector3;
function hits(mesh,x,y,z){
  const ray=new THREE.Ray(new vertex(x,y+.10,z),new vertex(0,-1,0));
  for(let k=0;k<mesh.idx.length;k+=3){
    const t=[0,1,2].map(m=>new vertex().fromArray(mesh.pos,mesh.idx[k+m]*3));
    const q=ray.intersectTriangle(...t,false,new vertex());
    if(q&&Math.abs(q.y-y)<.031)return true;
  }
  return false;
}
for(const key of ['anthraciteMetal','streetPole']){
  const mesh=builder.buckets.get(key);
  assert.ok(mesh.pos.length>0&&mesh.pos.every(Number.isFinite));
}
const posts=[[-1160.97,284.72],[-1153.41,279.36]];
applyRoadFits(osm);
for(const [x,z] of posts){
  assert.ok(nearSedliackaPost105(x,z)&&grid.contains(x,z));
  assert.ok(grid.resolve({x:x-.5,z},.65).hit);
  assert.ok(!grid.contains(x+.3,z));
  for(const rd of osm.roads){
    const [,width,,,car]=streetProfile(rd);
    if(!car)continue;
    for(let j=1;j<rd.p.length;j++){
      const [a,c]=rd.p[j-1],[u,v]=rd.p[j],dx=u-a,dz=v-c;
      const t=Math.max(0,Math.min(1,((x-a)*dx+(z-c)*dz)/(dx*dx+dz*dz||1)));
      const d=Math.hypot(a+t*dx-x,c+t*dz-z);
      assert.ok(d>width/2+.18,'pole overlaps road '+rd.n);
    }
  }
}
const lines=Array.from({length:4},(_,i)=>Array.from({length:241},(_,j)=>sedliackaSpan105(i,j/240)));
const mesh=builder.buckets.get('anthraciteMetal');
for(const [i,p]of lines.entries()){
  for(const [x,y,z]of p.slice(10,-10))assert.ok(!grid.contains(x,z)&&y-dem.heightAt(x,z)>3.8);
  for(const j of [24,120,216])assert.ok(hits(mesh,...p[j]),'missed wire '+i);
}
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
const scan=fitFronts(models,survey,()=>{});
const roof=new BucketBuilder();
buildLoD3Buildings(blocks,dem,mats,roof,new SpatialCollisionGrid(),scan);
const metal=roof.buckets.get('anthraciteMetal');
assert.ok(hits(metal,-1173.5375+.7313537*4.935+.68199836*.45,7.105-3.48,262.3625+.68199836*4.935-.7313537*.45));
const [x,,z]=lines[0][0];
assert.ok(hits(metal,x,6.93-3.48,z));
globalThis.document={createElement:()=>({getContext:()=>({
  createRadialGradient:()=>({addColorStop(){}}),fillRect(){},fillText(){}
})})};
try{
  const {colliderGrid}=buildRimavskaSobotaCity(new THREE.Scene(),{roads:[],buildings:[]},dem,mats,[],blocks,{...survey,surveyViews:{}});
  for(const [x,z] of posts)assert.ok(colliderGrid.contains(x,z));
}finally{delete globalThis.document;}
console.log('Verified Sedliacka 10 flue, service mast, four spans, two posts and carriageway clearances.');
if(process.argv.includes('--report'))console.log(JSON.stringify({lines,posts}));
