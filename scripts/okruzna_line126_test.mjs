import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {BucketBuilder,SpatialCollisionGrid,buildRimavskaSobotaCity} from '../src/engine/city.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {streetWidthAt,streetProfile,applyRoadFits} from '../src/engine/roadFits.js';
import {addOkruznaLine126,hasOkruznaLine126,nearOkruznaPost126,okruznaSpan126} from '../src/engine/okruznaLine126.js';

const read=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),survey=read('rs-scan-facades'),osm=read('rimavska-sobota-osm');
const dem=new DemField(read('rimavska-sobota-dem'));
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
const blocks=models.filter(q=>q.i===1694);
assert.ok(blocks.some(hasOkruznaLine126));
assert.equal(hasOkruznaLine126({...blocks[0],h:8}),false);
const builder=new BucketBuilder(),grid=new SpatialCollisionGrid();
addOkruznaLine126(builder,grid,dem);
for(const key of ['anthraciteMetal','streetPole']){
  const mesh=builder.buckets.get(key);
  assert.ok(mesh.pos.length>0&&mesh.pos.every(Number.isFinite));
}
const posts=[[-1070.744,908.524],[-1081.068,940.636]];
const source=osm.roads[141].p;
applyRoadFits(osm);
const rd=osm.roads[141];
assert.equal(rd.sourceP,source);
assert.deepEqual(rd.p[0],source[0]);
assert.deepEqual(rd.p.at(-1),source.at(-1));
assert.equal(streetWidthAt(rd,-1068.79,908.52,5.2),3.15);
assert.equal(streetWidthAt(rd,...rd.p.at(-1),5.2),5.2);
for(const [x,z] of posts){
  assert.ok(nearOkruznaPost126(x,z)&&grid.contains(x,z));
  assert.ok(grid.resolve({x:x-.5,z},.65).hit);
  assert.ok(!grid.contains(x+.3,z));
  for(const rd of osm.roads){
    const [,width,,,car]=streetProfile(rd);
    if(!car)continue;
    for(let j=1;j<rd.p.length;j++){
      const [a,c]=rd.p[j-1],[u,v]=rd.p[j],dx=u-a,dz=v-c;
      const t=Math.max(0,Math.min(1,((x-a)*dx+(z-c)*dz)/(dx*dx+dz*dz||1)));
      const d=Math.hypot(a+t*dx-x,c+t*dz-z);
      assert.ok(d>streetWidthAt(rd,a+t*dx,c+t*dz,width)/2+.14,'pole overlaps road '+rd.n);
    }
  }
}
const lines=Array.from({length:2},(_,i)=>Array.from({length:241},(_,j)=>okruznaSpan126(i,j/240)));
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
console.log('Verified both Okružná runs and supports, the narrow road and vehicle clearance.');
if(process.argv.includes('--report'))console.log(JSON.stringify({lines,posts}));
