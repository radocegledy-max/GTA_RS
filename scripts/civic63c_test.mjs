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
for(const [id,tiles,edges] of [
  [2396,['-6_0','-7_0'],[6]], [4501,['-8_-4','-8_-3','-7_-3'],[4,3,28]]
]){
  const b=models.find(q=>q.i===id),before=structuredClone(b),base=b.yg+.14;
  const bucket=new BucketBuilder(),grid=new SpatialCollisionGrid(),tris=[],cloud=[];
  buildLoD3Buildings([b],dem,mats,bucket,grid,survey);
  assert.deepEqual(b,before);
  for(const [key,q] of bucket.buckets){
    assert.ok(q.pos.every(Number.isFinite));
    for(let k=0;k<q.idx.length;k+=3)
      tris.push({key,color:new THREE.Color().fromArray(q.col,q.idx[k]*3).getHexString(),t:[0,1,2].map(j=>new V().fromArray(q.pos,3*q.idx[k+j]))});
  }
  const xs=b.p.map(q=>q[0]),zs=b.p.map(q=>q[1]);
  const x0=Math.min(...xs)-2,x1=Math.max(...xs)+2,z0=Math.min(...zs)-2,z1=Math.max(...zs)+2;
  for(const name of tiles){
    const data=gunzipSync(asset('scan-tiles/t_'+name+'.srf.gz'));
    assert.equal(data.toString('ascii',0,4),'SRF1');
    const size=data.readUInt32LE(4);
    const [X,Y,Z]=[0,1,2].map(j=>{
      const lo=data.readFloatLE(8+j*4),step=data.readFloatLE(20+j*4)/65535;
      let val=0;
      return k=>lo+((val=(val+data.readUInt16LE(36+2*(j*size+k)))&65535)*step);
    });
    for(let k=0;k<size;k++){
      const x=X(k)-bx,z=Z(k)-bz,y=Y(k)-base;
      if(x>x0&&x<x1&&z>z0&&z<z1&&y>0&&y<11)cloud.push([x,z,y,data[36+6*size+k]]);
    }
  }
  for(const j of edges){
    const [x,z]=b.p[j],[a,c]=b.p[(j+1)%b.p.length],len=Math.hypot(a-x,c-z);
    const dx=(a-x)/len,dz=(c-z)/len,edge=id+'_'+j;
    const wall=cloud.map(([u,v,y,r])=>[(u-x)*dx+(v-z)*dz,(v-z)*dx-(u-x)*dz,y,r])
      .filter(([u,v])=>u>0&&u<len&&v> -2.55&&v<3);
    const check=(u,y,material,depth)=>{
      const ray=new THREE.Ray(new V(x+dx*u-dz*1.35,base+y,z+dz*u+dx*1.35),new V(dz,0,-dx));
      let distance=Infinity,key=null,color=null;
      for(const {t,key:k,color:hex} of tris){
        const hit=ray.intersectTriangle(...t,true,new V());
        if(hit&&ray.origin.distanceTo(hit)<distance){distance=ray.origin.distanceTo(hit);key=k;color=hex;}
      }
      const message=[edge,u,y,key,distance].join(' ');
      assert.equal(key,material,message);
      if(depth!==undefined)assert.ok(Math.abs(distance-1.35-depth)<.002,message);
      return color;
    };
    if(edge==='2396_6'){
      for(const mid of [.54,4.36,9.43,15.28,23.8,29.52,33.41]){
        check(mid,5.63,'winGlassModern',1.99);
        const points=wall.filter(([u,v,y])=>Math.abs(u-mid)<.79&&v>-2.25&&v< -1.5&&y>4.4&&y<6.45);
        assert.ok(points.length>11,'missing upper ribbon '+mid);
      }
      for(const mid of [1.71,7.98,14.06,20.04,26.03,32.01])check(mid,5.62,'plasterClean',1.84);
      for(const mid of [4.57,11.44,21.28,24.21])check(mid,1.3,'winGlassModern',2.29);
      for(const mid of [27.14,28.46,30.82,33.28])assert.equal(check(mid,1.75,'plasterClean',2.29),'c81e31');
      const inside=(u,d)=>grid.contains(x+u*dx-d*dz,z+u*dz+d*dx);
      for(const [u,d] of [[4.04,.72],[6.23,.72],[9.93,.76],[12.19,.76],[20.11,1.32],[23.28,1.32],[26.43,1.32]]){
        assert.ok(inside(u,d));
        const post=wall.filter(([a,v,y])=>Math.abs(a-u)<.28&&Math.abs(v-d)<.64&&y>.54&&y<2.8);
        assert.ok(post.length>3,'post '+u+' has '+post.length);
      }
      for(const mid of [5.1,10.95,21.2,24.25])assert.ok(inside(mid,.46)&&!inside(mid,1.8));
      for(const mid of [2.83,6.99,13.83,29.61])assert.ok(!inside(mid,.74));
    }else if(edge==='4501_4'){
      for(const [u,y,colour] of [[4.12,6.55,'8070aa'],[8.86,6.41,'c83230'],
        [6.43,5.09,'f8d633'],[6.28,4.12,'e87539'],[8.29,1.44,'449344'],
        [3.83,2.25,'286ab5'],[7.06,3.8,'f8d633']]){
        assert.equal(check(u,y,'plasterClean'),colour);
      }
      assert.ok(wall.filter(([u,v,y,r])=>u>6.2&&u<9.5&&Math.abs(v)<.4&&y>6.42&&y<7.2&&r>154).length>=19);
    }else if(edge==='4501_3'){
      assert.equal(check(1.81,1.36,'plasterClean'),'eb985a');
      assert.equal(check(1.81,5.36,'plasterClean'),'b23f44');
    }else if(edge==='4501_28'){
      assert.equal(check(5.58,.85,'plasterClean',-.178),'d4ac38');
    }
    console.log(edge,wall.length,'returns');
  }
}
