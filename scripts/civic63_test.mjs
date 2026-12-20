import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {buildRimavskaSobotaCity,BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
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
  [2397,['-6_0','-6_1'],[7]], [2485,['6_0','6_1'],[0,1,3]], [2457,['0_-2'],[8,9]]
]){
  const b=models.find(q=>q.i===id),before=structuredClone(b),base=b.yg+.14;
  const bucket=new BucketBuilder(),grid=new SpatialCollisionGrid(),tris=[],cloud=[];
  buildLoD3Buildings([b],dem,mats,bucket,grid,survey);
  assert.deepEqual(b,before);
  for(const [key,q] of bucket.buckets){
    assert.ok(q.pos.every(Number.isFinite));
    for(let k=0;k<q.idx.length;k+=3)
      tris.push({key,t:[0,1,2].map(j=>new V().fromArray(q.pos,3*q.idx[k+j]))});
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
      .filter(([u,v])=>u>0&&u<len&&v> -2&&v<3);
    const check=(u,y,material,depth)=>{
      const ray=new THREE.Ray(new V(x+dx*u-dz*1.35,base+y,z+dz*u+dx*1.35),new V(dz,0,-dx));
      let distance=Infinity,key=null;
      for(const {t,key:k} of tris){
        const hit=ray.intersectTriangle(...t,true,new V());
        if(hit&&ray.origin.distanceTo(hit)<distance){distance=ray.origin.distanceTo(hit);key=k;}
      }
      const message=[edge,u,y,key,distance].join(' ');
      assert.equal(key,material,message);
      if(depth!==undefined)assert.ok(Math.abs(distance-1.35-depth)<.002,message);
    };
    if(edge==='2397_7'){
      for(const u of [7.26,10.29,13.33,16.34,19.38,27.83]){
        const mid=u>25?5.62:6.42;
        check(u+.24,mid,'winGlassModern',.15);
        assert.ok(wall.filter(([t,v,y,r])=>Math.abs(t-u)<1.07&&Math.abs(v)<.37&&Math.abs(y-mid)<.55&&r<140).length>=4);
      }
      check(10.47,1.42,'winGlassModern',.15);
      for(const u of [20.51,25.19]){
        check(u,1.43,'plasterClean',.15);
        check(u-.87,1.43,'plasterClean',-.009);
      }
      check(23.41,6.11,'plasterClean',0);
    }else if(edge==='2485_0'){
      for(const u of [2.03,5.13,8.23,11.33,14.43,17.53]){
        check(u+.29,5.01,'sashPane',.28);
        check(u+.29,2.26,'sashPane',u===17.53?.285:.28);
        check(u+1.55,5.39,'plasterClean',0);
        const bar=wall.filter(([t,v,y])=>Math.abs(t-u)<1.32&&v>.25&&v<.87&&Math.abs(y-6.41)<.13);
        assert.ok(bar.length>=13,'2485_0 upper transom '+u);
      }
    }else if(edge==='2485_1'){
      for(const u of [2.75,8.75,14.75,20.75,26.75]){
        for(const y of [2.66,6.41]){
          for(const d of [-1.95,-.65,.65,1.95])check(u+d,y,'sashPane',.23);
          check(u+3,y,'plasterClean',0);
          const below=wall.filter(([t,v,h])=>Math.abs(t-u)<2.53&&Math.abs(h-y)<.54&&
            v-.011*t>-.24&&v-.011*t<.06);
          assert.ok(below.length>=24,'2485_1 inset '+u+' '+y+' '+below.length);
        }
        check(u,4.4,'plasterClean',0);
      }
    }else if(edge==='2485_3'){
      for(const u of [8.26,11.41,14.67,17.49,20.09])check(u+.22,2.93,'sashPane',.166);
      for(const u of [8.26,11.41,14.67,17.49,20.75,23.56])check(u+.2,6.41,'sashPane',.166);
      check(24.43,6.41,'sashPane',.166);
      check(25.33,6.41,'plasterClean');
      assert.ok(wall.filter(([t,v,y,r])=>t>23.1&&t<24.94&&v<.12&&v>-.3&&y>5.85&&y<7.13&&r<110).length>20);
      check(22.65,2.22,'sashPane',.285);
      const points=wall.filter(([u,v,y])=>u>20.65&&u<24.65&&y>3.74&&y<5.19&&v>1.3&&v<2.42);
      assert.ok(points.length>130);
      const crown=tris.filter(({t})=>t.some(p=>Math.abs(p.y-base-4.74)<.01&&
        Math.abs((p.x-x)*dx+(p.z-z)*dz-22.64)<.01&&Math.abs((p.z-z)*dx-(p.x-x)*dz-2.21)<.01));
      assert.ok(crown.length>0);
    }else if(id===2457){
      const end=j===8;
      for(const u of end?[3.49,7.54]:[1.83,3.92,7.29,10.06,13.22])check(u+.18,3.42,'winGlassModern',.14);
      for(const u of end?[1.63,3.58,7.54]:[7.44,10.12,13.54]){
        check(u+.12,1.34,'winGlassModern',.14);
        assert.ok(wall.filter(([t,v,y,r])=>Math.abs(t-u)<.48&&Math.abs(v)<.25&&Math.abs(y-1.31)<.31&&r<131).length>=4);
      }
      if(end)for(const u of [3.91,6.28])check(u,7.14,'winGlassModern',-.063);
      else {
        check(15.71,2.47,'shopGlass',.21);
        check(15.38,1.10,'plasterClean',-.035);
        check(15.38,.94,'plasterClean',-.25);
        check(11.22,4.05,'plasterClean',-.511);
        check(5.80,1.89,'plasterClean',-.071);
        check(14.2,3.14,'plasterClean',-.14);
      }
    }
    console.log(edge,wall.length,'returns');
  }
}

// The crown is rendered as vegetation in the court, not a second storey.
// Exercise the real instanced mesh, including its seeded tilt and scale.
const scene=new THREE.Scene();
const ctx = new Proxy({measureText:()=>({width:90}),createRadialGradient:()=>({addColorStop(){}})},
  {get:(target,key)=>target[key]??(()=>{})});
globalThis.document = {createElement:()=>({getContext:()=>ctx})};
buildRimavskaSobotaCity(scene,{buildings:[],roads:[],parks:[],waterways:[],railways:[]},dem,mats);
const root=scene.getObjectByName('RS_City_Root');
const trunks=root.children.find(q=>q.material===mats.treeBark);
const leaves=root.children.find(q=>q.material===mats.treeLeafCard);
const M=new THREE.Matrix4(),tree=[];
for(let i=0;i<trunks.count;i++){
  trunks.getMatrixAt(i,M);
  const pos=new THREE.Vector3().setFromMatrixPosition(M);
  if(Math.hypot(pos.x-8,pos.z+133.19)<4)tree.push(i);
}
assert.equal(tree.length,1);
const points=[];
for(let i=tree[0]*8;i<(tree[0]+1)*8;i++){
  leaves.getMatrixAt(i,M);
  for(let j=0;j<4;j++)points.push(new V().fromBufferAttribute(leaves.geometry.attributes.position,j).applyMatrix4(M));
}
const box=new THREE.Box3().setFromPoints(points);
console.log('Kuzmányho',box.min.toArray(),box.max.toArray());
const datum=models.find(q=>q.i===2457).yg+.14;
assert.ok(box.max.y-datum>15.88&&box.max.y-datum<16.79);
assert.ok(box.min.y-datum>5.66);
assert.ok(box.min.x>3.1&&box.max.x<12.54&&box.min.z> -138.8&&box.max.z< -127.3);
