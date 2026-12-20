import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {SpatialCollisionGrid, BucketBuilder} from '../src/engine/city.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
const survey=read('rs-scan-facades');
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
const near=(x,z,label)=>assert.ok(Math.abs(x-z)<.00001,label+' '+x+' vs '+z);
import {equipmentFrame56} from '../src/engine/civicEquipment56.js';
const V=THREE.Vector3;
for(const [id,mast,structure] of [[1,15.46,8.6],[3301,15.8,10.83],[2774,18.64,10.91]]){
  const b=models.find(q=>q.i===id),base=b.yg+.14,before=structuredClone(b);
  const builder=new BucketBuilder(),grid=new SpatialCollisionGrid();
  const max=[-Infinity,-Infinity];
  let antenna=0;
  builder.antennaPass=value=>antenna=Number(value);
  const add=builder.addTri.bind(builder);
  builder.addTri=(k,a,c,d,...args)=>{
    max[antenna]=Math.max(max[antenna],a[1]-base,c[1]-base,d[1]-base);
    add(k,a,c,d,...args);
  };
  buildLoD3Buildings([b],dem,mats,builder,grid,survey);
  assert.deepEqual(b,before);
  assert.equal(antenna,0);
  near(max[1],mast,id+' aerial');
  near(max[0],structure,id+' roof');
  if(id!==1)continue;
  const triangles=[];
  for(const [key,q] of builder.buckets){
    assert.ok(q.pos.every(Number.isFinite));
    assert.ok(q.nrm.every(Number.isFinite));
    for(let i=0;i<q.idx.length;i+=3)triangles.push({
      key,p:[0,1,2].map(j=>new V().fromArray(q.pos,3*q.idx[i+j]))
    });
  }
  function ray(origin,direction){
    const ray=new THREE.Ray(origin,direction);
    return triangles.flatMap(({key,p})=>{
      const hit=ray.intersectTriangle(...p,false,new V());
      return hit?[{key,hit,t:hit.distanceTo(origin)}]:[];
    }).sort((a,b)=>a.t-b.t)[0];
  }
  const [x,z]=b.p[9],[a,c]=b.p[10],L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L;
  const at=(u,h,d)=>new V(x+dx*u-dz*d,base+h,z+dz*u+dx*d);
  const front=new V(dz,0,-dx);
  for(const u of [2.67,7.88,13.14,17.59,22.1,27.28]){
    const pane=ray(at(u+.32,6.42,5),front);
    assert.equal(pane.key,'winGlassModern');
    near(pane.t,5-(u>10&&u<20?0:3.1)+.124,'reveal '+u);
  }
  for(const u of [5.04,9.90,19.65,24.52]){
    const p=at(u,1,2.4);
    assert.ok(grid.contains(p.x,p.z));
  }
  for(let i=0;i<6;i++){
    const u=2.6+i*4.87;
    const inside=at(u,1,.6),entry=at(u,1,2.37);
    assert.ok(grid.contains(inside.x,inside.z));
    assert.ok(!grid.contains(entry.x,entry.z));
    const gate=ray(at(u,1.12,3.8),front);
    assert.ok([1.24,1.25].some(d=>Math.abs(gate.t-3.8+d)<.00001),'gate '+i);
    near(grid.ceilingAlong(at(u,1,2.85),at(u,1,2.1)),base+4.23,'roof '+i);
  }
  const probe=(i,u,h)=>{
    const [X,Z]=b.p[i],[U,V]=b.p[i+1],len=Math.hypot(U-X,V-Z);
    const a=(U-X)/len,d=(V-Z)/len;
    const hit=ray(new THREE.Vector3(X+a*u-2*d,base+h,Z+d*u+2*a),new THREE.Vector3(d,0,-a));
    return {key:hit.key,offset:2-hit.t};
  };
  for(const u of [1.73,3.47,5.3,7.0,9.43])for(const h of [1.35,3.23,6.78]){
    const q=probe(7,u,h);
    assert.equal(q.key,'plasterClean');
    assert.ok(Math.abs(q.offset-.036*u-.02)<.03);
  }
  for(const [u,h,key,depth] of [[1.63,1.28,'shopGlass',.33],[2.74,1.28,'shopGlass',.33],
    [1.87,2.57,'winGlassModern',.31],[1.09,6.73,'winGlassModern',.25],
    [2.29,6.73,'winGlassModern',.25],[1.83,6.73,'plasterClean',0],[2.18,3.53,'plasterClean',0]]){
    const q=probe(8,u,h);
    assert.equal(q.key,key,[u,h,q.key]);
    assert.ok(Math.abs(q.offset+depth-(.939-.056*u))<.015,[u,h,q.offset]);
  }
  for(const [i,u,d] of [[7,6,.22],[8,1.82,.83]]){
    const [x,z]=b.p[i],[a,c]=b.p[i+1],L=Math.hypot(a-x,c-z);
    const hit=v=>grid.contains(x+((a-x)*u-(c-z)*v)/L,z+((c-z)*u+(a-x)*v)/L);
    assert.ok(hit(d-.07)&&!hit(d+.19),'return collision '+i);
  }
  const f=equipmentFrame56(b,6);
  const fromAbove=(u,v)=>ray(new V(f.x+f.dx*u-f.dz*v,base+12,f.z+f.dz*u+f.dx*v),new V(0,-1,0));
  for(const v of [14.85,34.36]){
    near(fromAbove(18.47,v).hit.y,base+4.98,'deck');
    near(fromAbove(11,v).hit.y,base+8.26,'surrounding roof');
    for(const u of [15.51,21.43])for(const offset of [-1.24,1.24]){
      const sky=fromAbove(u,v+offset);
      assert.equal(sky.key,'winGlassModern');
      near(sky.hit.y,base+5.32,'skylight');
    }
  }
}
console.log('Verified Okružná gantry, piers, collision, glazing, recessed roof sections and separate aerial bounds on 1, 2774 and 3301');
