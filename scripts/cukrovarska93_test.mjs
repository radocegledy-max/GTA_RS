import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const asset=k=>file(new URL('../public/'+k,import.meta.url));
const read=k=>JSON.parse(asset('data/'+k+'.json'));
const models=read('rs-buildings-3d'),bu=read('rs-bu'),survey=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
const [bx,bz]=read('rs-wall-alignment').registration.bias;
useMeasuredHeights(models,bu,survey.facades,read('rs-height-estimates'));
const V=THREE.Vector3;
const wash=read('rimavska-sobota-osm').pois.find(p=>p.kind==='car_wash'&&p.name==='Bubble bay');
for(const [id,tile] of [[4232,'-12_-4'],[4233,'-13_-4']]){
  const b=models.find(q=>q.i===id),before=structuredClone(b),base=b.yg+.14;
  const bucket=new BucketBuilder(),grid=new SpatialCollisionGrid(),tris=[],cloud=[];
  buildLoD3Buildings([b],dem,mats,bucket,grid,survey);
  assert.deepEqual(b,before);
  assert.equal(b.c,'commercial');
  const [[x,z],[a,c]]=b.p,span=Math.hypot(a-x,c-z),dx=(a-x)/span,dz=(c-z)/span;
  const at=(u,v,h=0)=>new V(x+u*dx+v*dz,base+h,z+u*dz-v*dx);
  const local=(X,Z)=>[(X-x)*dx+(Z-z)*dz,(X-x)*dz-(Z-z)*dx];
  const contains=(u,v)=>{const p=at(u,v);return grid.contains(p.x,p.z);};
  const data=gunzipSync(asset('scan-tiles/t_'+tile+'.srf.gz'));
  assert.equal(data.toString('ascii',0,4),'SRF1');
  const size=data.readUInt32LE(4);
  const [X,Y,Z]=[0,1,2].map(j=>{
    const lo=data.readFloatLE(8+j*4),step=data.readFloatLE(20+j*4)/65535;
    let val=0;
    return k=>lo+((val=(val+data.readUInt16LE(36+2*(j*size+k)))&65535)*step);
  });
  for(let k=0;k<size;k++){
    const [u,v]=local(X(k)-bx,Z(k)-bz),h=Y(k)-base;
    if(u>-.8&&u<span+1.6&&v>-.7&&v<6.9&&h>.25&&h<7.5)
      cloud.push([u,v,h,data[36+6*size+k],data[36+8*size+k]]);
  }
  let high=-Infinity;
  for(const [key,q] of bucket.buckets){
    assert.ok(q.pos.every(Number.isFinite));
    assert.ok(!['shopGlass','winGlassModern','sashPane'].includes(key),id);
    for(let i=1;i<q.pos.length;i+=3)high=Math.max(high,q.pos[i]-base);
    for(let k=0;k<q.idx.length;k+=3)
      tris.push({key,color:new THREE.Color().fromArray(q.col,q.idx[k]*3).getHexString(),
        t:[0,1,2].map(j=>new V().fromArray(q.pos,3*q.idx[k+j]))});
  }
  assert.ok(Math.abs(high-b.h)<.001,[id,high,b.h]);
  const first=(p,d)=>{
    const ray=new THREE.Ray(p,d);
    let distance=Infinity,color;
    for(const tri of tris){
      const hit=ray.intersectTriangle(...tri.t,true,new V());
      if(hit&&hit.distanceTo(p)<distance){distance=hit.distanceTo(p);color=tri.color;}
    }
    return {distance,color};
  };
  const clear=(start,end,h)=>{
    const p=at(...start,1.19),q=at(...end,1.19);
    const dir=q.clone().sub(p).normalize();
    assert.equal(first(p,dir).distance,Infinity,[id,start]);
    assert.ok(Math.abs(grid.ceilingAlong(p,q)-base-h)<1e-5);
    for(let j=0;j<=100;j++){
      const point=p.clone().lerp(q,j/100);
      assert.ok(!grid.contains(point.x,point.z));
      assert.ok(!grid.resolve(point,.97).hit,[id,start,j]);
      assert.ok(base+h-dem.surfaceAt(point.x,point.z)>2.24);
    }
  };
  if(id===4232){
    clear([-2,2.4],[15.64,2.4],2.39);
    for(const u of [1.73,5.08,8.05,11.27]){
      const blue=cloud.filter(([x,v,y,r,b])=>Math.abs(x-u)<1&&Math.abs(v-4.9)<.39&&y>2.3&&y<4.6&&b>r+33);
      assert.ok(blue.length>35,[u,blue.length]);
      assert.equal(first(at(u,6,1.98),new V(-dz,0,dx)).color,'537baa');
      assert.ok(contains(u,4.77));
    }
  }else{
    const [s,t]=local(wash.x,wash.z);
    assert.ok(s>0&&s<span&&t>0&&t<6.6);
    for(const u of [.71,5.72,10.73,13.51,18.55]){
      const post=cloud.filter(([x,v,h])=>Math.abs(x-u)<.42&&v>.1&&v<6.1&&h>1.1&&h<3.52);
      assert.ok(post.length>70,[u,post.length]);
      assert.ok(contains(u,.21)&&contains(u,6.21)&&contains(u,3.2));
    }
    assert.ok(contains(12.05,2.8));
    for(const u of [3.2,8.2,16.02])clear([u,-1.7],[u,8],3.2);
  }
  console.log(id,cloud.length,'registered returns, open passages, solid partitions and camera limits');
}
