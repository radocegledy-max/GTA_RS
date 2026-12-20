import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {BucketBuilder,SpatialCollisionGrid,buildRimavskaSobotaCity} from '../src/engine/city.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {streetProfile,applyRoadFits} from '../src/engine/roadFits.js';
import {addSkolskaLines99,skolskaLines99,nearSkolskaLamp99,skolskaSpan99} from '../src/engine/skolskaLine99.js';

const read=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),survey=read('rs-scan-facades'),osm=read('rimavska-sobota-osm');
const dem=new DemField(read('rimavska-sobota-dem'));
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
const blocks=models.filter(q=>[2598,2601,2603,2629,2634].includes(q.i));
const features=skolskaLines99(blocks);
assert.deepEqual(features,{lamps:true,roof:true});
assert.equal(skolskaLines99(blocks.filter(q=>q.c==='house')),null);
assert.deepEqual(skolskaLines99(blocks.filter(q=>q.i!==2603)),{lamps:true,roof:false});
const builder=new BucketBuilder(),grid=new SpatialCollisionGrid();
addSkolskaLines99(builder,grid,dem,features);
for(const key of ['anthraciteMetal','streetPole','streetLampBulb']){
  const mesh=builder.buckets.get(key);
  assert.ok(mesh.pos.length>0&&mesh.pos.every(Number.isFinite));
}
const posts=[[299.56,387.24],[322.58,403.68]];
applyRoadFits(osm);
for(const [x,z] of posts){
  assert.ok(nearSkolskaLamp99(x,z)&&grid.contains(x,z));
  assert.ok(grid.resolve({x:x-.5,z},.65).hit);
  assert.ok(!grid.contains(x+.3,z));
  for(const rd of osm.roads){
    const [,width,,,car]=streetProfile(rd);
    if(!car)continue;
    for(let j=1;j<rd.p.length;j++){
      const [a,c]=rd.p[j-1],[u,v]=rd.p[j],dx=u-a,dz=v-c;
      const t=Math.max(0,Math.min(1,((x-a)*dx+(z-c)*dz)/(dx*dx+dz*dz||1)));
      const d=Math.hypot(a+t*dx-x,c+t*dz-z);
      assert.ok(d>width/2+.11,'pole overlaps road '+rd.n);
    }
  }
}
const lines=Array.from({length:4},(_,i)=>Array.from({length:241},(_,j)=>skolskaSpan99(i,j/240)));
const mesh=builder.buckets.get('anthraciteMetal');
for(const [i,p]of lines.entries()){
  const v=THREE.Vector3;
  for(const [x,y,z]of p.slice(2,-2))assert.ok(!grid.contains(x,z)&&y-dem.heightAt(x,z)>4);
  for(const j of [24,120,216]){
    const [x,y,z]=p[j],ray=new THREE.Ray(new v(x,y+.10,z),new v(0,-1,0));
    let hit=false;
    for(let k=0;k<mesh.idx.length;k+=3){
      const t=[0,1,2].map(m=>new v().fromArray(mesh.pos,mesh.idx[k+m]*3));
      const q=ray.intersectTriangle(...t,false,new v());
      if(q&&Math.abs(q.y-y)<.031)hit=true;
    }
    assert.ok(hit,'missed wire '+i);
  }
}
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
globalThis.document={createElement:()=>({getContext:()=>({
  createRadialGradient:()=>({addColorStop(){}}),fillRect(){},fillText(){}
})})};
try{
  const {colliderGrid}=buildRimavskaSobotaCity(new THREE.Scene(),{roads:[],buildings:[]},dem,mats,[],blocks,{...survey,surveyViews:{}});
  for(const [x,z] of posts)assert.ok(colliderGrid.contains(x,z));
}finally{delete globalThis.document;}
console.log('Verified four suspended spans and two measured street lights outside car lanes.');
if(process.argv.includes('--report'))console.log(JSON.stringify({lines,posts}));
