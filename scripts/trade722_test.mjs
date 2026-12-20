import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const read=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const city=read('rs-buildings-3d'),scan=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
useMeasuredHeights(city,read('rs-bu'),scan.facades,read('rs-height-estimates'));
import {gunzipSync} from 'node:zlib';
const b=city.find(b=>b.i===3322),base=b.yg+.14,before=structuredClone(b);
const queue=new BucketBuilder(),grid=new SpatialCollisionGrid();
buildLoD3Buildings([b],dem,mats,queue,grid,scan);
assert.deepEqual(b,before);
const model=queue.buildMeshes(mats,false,true),ray=new THREE.Raycaster();
const cloud=[],[bx,bz]=read('rs-wall-alignment').registration.bias;
for(const name of ['6_0','6_1','7_0','7_1']){
  const data=gunzipSync(file(new URL('../public/scan-tiles/t_'+name+'.srf.gz',import.meta.url)));
  assert.equal(data.toString('ascii',0,4),'SRF1');
  const size=data.readUInt32LE(4);
  const [X,Y,Z]=[0,1,2].map(j=>{
    const lo=data.readFloatLE(8+j*4),step=data.readFloatLE(20+j*4)/65535;
    let v=0;
    return k=>lo+((v=(v+data.readUInt16LE(36+2*(j*size+k)))&65535)*step);
  });
  for(let k=0;k<size;k++){
    const x=X(k)-bx,z=Z(k)-bz,y=Y(k)-base;
    if(x>520&&x<582&&z>72&&z<129&&y>-.5&&y<10)cloud.push([x,z,y,data[36+6*size+k]]);
  }
}
function section(i,j=i+1){
  const [x,z]=b.p[i],[a,c]=b.p[j],len=Math.hypot(a-x,c-z),dx=(a-x)/len,dz=(c-z)/len;
  const frame=cloud.map(([u,v,y,r])=>[(u-x)*dx+(v-z)*dz,(v-z)*dx-(u-x)*dz,y,r]);
  const part=(l,h,d,e,s,t)=>frame.filter(([u,v,y])=>u>l&&u<h&&v>d&&v<e&&y>s&&y<t);
  const pt=(u,d,y=0)=>new THREE.Vector3(x+dx*u-dz*d,base+y,z+dz*u+dx*d);
  const wall=(u,y,key,depth)=>{
    ray.set(pt(u,3,y),new THREE.Vector3(dz,0,-dx));
    const hit=ray.intersectObject(model,true)[0],msg=[i,u,y,hit?.object.material.name,hit?.distance].join(' ');
    assert.equal(hit?.object.material.name,key,msg);
    assert.ok(Math.abs(hit.distance-3-depth)<.002,msg);
  };
  const top=(u,d,y)=>{
    ray.set(pt(u,d,11),new THREE.Vector3(0,-1,0));
    const first=ray.intersectObject(model,true)[0]?.point.y-base;
    assert.ok(Math.abs(first-y)<.002,[i,u,d,first].join(' '));
  };
  return {part,pt,wall,top};
}
const median=(q,i)=>q.map(a=>a[i]).sort((a,b)=>a-b)[Math.floor(q.length/2)];
const front=section(1,4),porch=section(2),rear=section(6);
for(const u of [5.74,13.61,16.33])front.wall(u,2.52,'shopGlass',.22);
for(const u of [1.73,11.44,17.33])front.wall(u,7.11,'winGlassModern',u<2?.24:.23);
for(const u of [.79,6.52,12.55]){
  const pier=porch.part(u-.25,u+.25,.05,.79,1.12,4.14);
  assert.ok(pier.length>=12&&Math.abs(median(pier,0)-u)<.13,u+' posts '+pier.length);
  front.wall(u,2.01,'plasterClean',-2.09);
}
for(const u of [2.83,7.48,11.98,15.92]){
  front.top(u,1.77,4.76);
  front.top(u,-1,8.18);
}
const slab=porch.part(3.43,17.81,-1.47,0,.1,1.22);
const path=porch.part(4.21,7.89,1.19,3.8,-.4,.51);
assert.ok(slab.length>280&&path.length>65);
assert.ok(Math.abs(median(slab,2)-median(path,2)-.96)<.03);
const fields=[5.92,11.89,17.92,23.87,29.89];
let columns=0,bays=0;
for(const u of fields){
  const pier=rear.part(u-.36,u+.36,-1,-.16,1.25,3.73);
  assert.ok(pier.length>=11&&Math.abs(median(pier,0)-u)<.13,u+' posts '+pier.length);
  columns+=pier.length;
  rear.wall(u,2.15,'plasterClean',.35);
  const p=rear.pt(u,-.50);assert.ok(grid.contains(p.x,p.z));
  assert.ok(grid.resolve(rear.pt(u,.21),.86).hit);
}
for(const u of [3.31,9.12,15.14,21.14,27.14,33]){
  const room=rear.part(u-2.17,u+2.17,-3.24,-2.21,1.22,3.79);
  const lip=rear.part(u-2.17,u+2.17,-.55,.52,4.01,4.86);
  assert.ok(room.length>14&&lip.length>15,u+' points '+room.length+' '+lip.length);
  const offset=median(lip,1)-median(room,1);
  assert.ok(Math.abs(offset-2.61)<.14,u+' measured setback '+offset);
  bays+=room.length;
  rear.wall(u,2.24,'plasterClean',2.61);
  const p=rear.pt(u,-1.18);assert.ok(!grid.contains(p.x,p.z)&&!grid.resolve(p,.95).hit);
  const inside=rear.pt(u,-2.84);
  assert.ok(grid.contains(inside.x,inside.z));
  assert.equal(grid.ceilingAlong(p,inside),base+4.04);
}
for(const u of [1,2.5,4.7]){
  section(7,10).top(u,3.1,4.59);
  section(7,10).top(u,-.85,8.18);
}
for(const j of [7,8,9]){
  const wing=section(j).part(.45,5.2,-.92,.94,1.3,7.99);
  assert.ok(wing.length>190&&wing.filter(p=>p[2]>5.53).length<10);
}
console.log('Rožňavská 722/27',slab.length,path.length,columns,bays);
