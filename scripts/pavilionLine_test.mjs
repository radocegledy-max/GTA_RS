import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {BucketBuilder,SpatialCollisionGrid,buildRimavskaSobotaCity} from '../src/engine/city.js';
import {DemField} from '../src/engine/dem.js';
import {addPavilionLine,nearPavilionPost,pavilionSpan} from '../src/engine/pavilionLine.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const asset=k=>file(new URL('../public/'+k,import.meta.url));
const read=k=>JSON.parse(asset('data/'+k+'.json'));
const models=read('rs-buildings-3d'),survey=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
const [bx,bz]=read('rs-wall-alignment').registration.bias;
const data=gunzipSync(asset('scan-tiles/t_-7_7.srf.gz'));
assert.equal(data.toString('ascii',0,4),'SRF1');
const size=data.readUInt32LE(4);
const [X,Y,Z]=[0,1,2].map(j=>{
  const lo=data.readFloatLE(8+j*4),step=data.readFloatLE(20+j*4)/65535;
  let val=0;
  return k=>lo+((val=(val+data.readUInt16LE(36+2*(j*size+k)))&65535)*step);
});
const posts=[[-515.07,608.59],[-510.55,629.21]];
const ticks=new Set(),counts=[new Set(),new Set()];
let wire=0;
for(let k=0;k<size;k++){
  const x=X(k)-bx,z=Z(k)-bz,y=Y(k)-.16;
  const [u,h]=pavilionSpan(z);
  if(z>580&&z<629&&Math.abs(z-608.5)>1&&Math.abs(x-u)<.16&&Math.abs(y-h)<.12){
    ticks.add(Math.floor(z));wire++;
  }
  posts.forEach(([a,c],j)=>{
    if(Math.hypot(x-a,z-c)<.22)counts[j].add(Math.floor(y+5.04));
  });
}
assert.ok(wire>=220&&ticks.size>=40,[wire,ticks.size]);
assert.ok(counts[0].size>=7&&counts[1].size>=8);
const builder=new BucketBuilder(),grid=new SpatialCollisionGrid();
addPavilionLine(builder,grid,dem);
const mesh=builder.buckets.get('anthraciteMetal');
assert.ok(mesh.pos.every(Number.isFinite));
for(const [x,z] of posts){
  assert.ok(nearPavilionPost(x,z)&&grid.contains(x,z));
  assert.ok(grid.resolve({x:x-.5,z},.65).hit);
  assert.ok(!grid.contains(x+.3,z));
}
const [mx,my,mz]=pavilionSpan(613.88);
assert.ok(!grid.contains(mx,mz)&&!nearPavilionPost(mx,mz));
assert.ok(my>2.36&&my<2.44);
// Cast through the actual wire at three stations. The roof remains separate.
for(const z of [584,613.88,626.1]){
  const [x,y]=pavilionSpan(z),v=THREE.Vector3;
  const ray=new THREE.Ray(new v(x,y+1,z),new v(0,-1,0));
  let hits=0;
  for(let i=0;i<mesh.idx.length;i+=3){
    const t=[0,1,2].map(j=>new v().fromArray(mesh.pos,mesh.idx[i+j]*3));
    const q=ray.intersectTriangle(...t,true,new v());
    if(q&&Math.abs(q.y-y)<.04)hits++;
  }
  assert.ok(hits>0,z);
}
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
const blocks=models.filter(b=>[3032,3039].includes(b.i));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
globalThis.document={createElement:()=>({getContext:()=>({
  createRadialGradient:()=>({addColorStop(){}}),fillRect(){}
})})};
try{
  const {colliderGrid}=buildRimavskaSobotaCity(new THREE.Scene(),{roads:[],buildings:[]},dem,mats,[],blocks,{...survey,surveyViews:{}});
  for(const [x,z] of posts)assert.ok(colliderGrid.contains(x,z));
}finally{delete globalThis.document;}
console.log('Pavilion span and both steel posts',wire,ticks.size);
