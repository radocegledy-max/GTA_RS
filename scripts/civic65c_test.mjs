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
  [3082,['-5_8','-4_8'],[1,17]]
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
  const x0=Math.min(...xs)-5,x1=Math.max(...xs)+5,z0=Math.min(...zs)-5,z1=Math.max(...zs)+5;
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
      if(x>x0&&x<x1&&z>z0&&z<z1&&y>0&&y<14.5)cloud.push([x,z,y,data[36+6*size+k]]);
    }
  }
  const adjusted={
    2:[b.p[2],[-363.50,682.72]],
    3:[[-363.50,682.72],[-375.98,682.72]],
    4:[[-375.98,682.72],[-376.13,698.30]],
    15:[[-333.1,704.20],[-315.30,704.56]],
    19:[[-332.90,679.4],[-344.7,679.20]]
  };
  assert.ok(grid.contains(-368,683.17));      // old edge 3 was two metres behind
  assert.ok(!grid.contains(-314.30,701.12));  // old east corner reached too far
  assert.ok(grid.contains(-315.7,701.12));
  assert.ok(!grid.contains(-375.2,699.48));
  for(const j of [...edges,2,3,4,15,19]){
    const [[x,z],[a,c]]=adjusted[j]??[b.p[j],b.p[(j+1)%b.p.length]],len=Math.hypot(a-x,c-z);
    const dx=(a-x)/len,dz=(c-z)/len,edge=id+'_'+j;
    const wall=cloud.map(([u,v,y,r])=>[(u-x)*dx+(v-z)*dz,(v-z)*dx-(u-x)*dz,y,r])
      .filter(([u,v])=>u>0&&u<len&&v> -2.55&&v<4.2);
    const check=(u,y,material,depth)=>{
      const ray=new THREE.Ray(new V(x+dx*u-dz*3.2,base+y,z+dz*u+dx*3.2),new V(dz,0,-dx));
      let distance=Infinity,key=null,color=null;
      for(const {t,key:k,color:hex} of tris){
        const hit=ray.intersectTriangle(...t,true,new V());
        if(hit&&ray.origin.distanceTo(hit)<distance){distance=ray.origin.distanceTo(hit);key=k;color=hex;}
      }
      const message=[edge,u,y,key,distance].join(' ');
      assert.equal(key,material,message);
      if(depth!==undefined)assert.ok(Math.abs(distance-3.2-depth)<.002,message);
      return color;
    };
    if(adjusted[j]){
      const near=(l,r,s,t,d,f)=>wall.filter(([u,v,y])=>u>l&&u<r&&y>s&&y<t&&v>d&&v<f).length;
      const supported=near(.02,len-.02,4,5.51,-.22,.19);
      assert.ok(supported>=20,[j,supported]);
      if(j===2||j===3){
        const mids=j===2?[3.84,7.48]:[1.62,4.78,7.79,10.88];
        for(const u of mids){
          assert.ok(near(u-1.22,u+1.22,1.90,3.98,-.53,-.075)>=6,[j,u]);
          for(const d of [-.57,.57]){
            check(u+d,1.36,'winGlassModern',.21);
            check(u+d,1.75,'trimWhite',.157);
            check(u+d,2.24,'winGlassModern',.21);
          }
          check(u,2.24,'trimWhite',.178);
          check(u,.80,'plasterClean',0);
          check(u,3.54,'plasterClean',0);
        }
      }else if(j===4){
        for(const u of [4.77,7.40,10.58])check(u,2.14,'plasterClean',0);
      }else if(j===15){
        assert.ok(near(15.04,17.14,5.9,7.68,-.46,-.08)>=12);
        for(const u of [7.28,10.75,13.43,15.62,16.56])check(u,6.12,'winGlassModern',.15);
        for(const u of [11.77,12.42,14.68])check(u,6.12,'plasterClean',0);
      }else{
        const at=(u,d)=>[x+dx*u-dz*d,z+dz*u+dx*d];
        for(const u of [5.96,7.72]){
          assert.ok(near(u-.17,u+.17,1.16,3.57,.68,1.05)>=5,[u]);
          check(u,1.02,'anthraciteMetal',-.935);
          assert.ok(grid.contains(...at(u,.89)));
        }
        assert.ok(!grid.contains(...at(7.14,.89)));
        check(7.14,1.12,'shopGlass',.12);
        check(7.14,3.01,'anthraciteMetal',-1.08);
        check(8.93,1.82,'winGlassModern',.29);
        assert.ok(near(8.45,9.41,2.07,3.12,-.42,-.17)>=5);
        assert.ok(near(8.45,9.41,2.07,3.12,-.42,-.07)>=10);
        for(const u of [1,1.64]){
          check(u,5.1,'anthraciteMetal',-.237);
          assert.ok(near(u-.18,u+.18,5.72,6.77,.01,.47)>=6);
          assert.ok(near(u-.17,u+.17,6.50,6.78,-.32,-.24)>=1);
        }
      }
      continue;
    }
    // The full-length high strip in SRF1 sits in front of the
    // footprint, but only one end continues down to grade.
    const west=j===1,front=west?1.84:1.98;
    const [left,right]=west?[1.1,11.50]:[8.3,17.92];
    const over=wall.filter(([u,v,y])=>u>left&&u<right&&y>7.90&&y<9.09&&Math.abs(v-front)<.22);
    const setBack=wall.filter(([u,v,y])=>u>left&&u<right&&y>1.22&&y<3.86&&Math.abs(v)<.29);
    const forward=wall.filter(([u,v,y])=>(west?u>12.2:u>1.48&&u<7.64)&&y>1.22&&y<3.74&&Math.abs(v-front)<.31);
    assert.ok(over.length>40&&setBack.length>32&&forward.length>36,[edge,over.length,setBack.length,forward.length]);
    const mid=west?6.41:13.66;
    assert.ok(wall.filter(([u,v,y])=>Math.abs(u-mid)<.42&&v>1.12&&v<1.78&&y>1.18&&y<3.8).length>=4);
    const sample=west?5.76:11.44;
    const pos=(u,d)=>[x+dx*u-dz*d,z+dz*u+dx*d];
    const point=(u,d)=>{const [x,z]=pos(u,d);return {x,z};};
    assert.ok(grid.contains(...pos(mid,1.31)));
    assert.ok(grid.contains(...pos(west?14.16:4.2,1)));
    assert.ok(!grid.contains(...pos(sample,1)));
    assert.ok(!grid.contains(...pos(sample,front+.18)));
    assert.ok(Math.abs(grid.ceilingAlong(point(sample,.5),point(sample,2.52))-base-3.19)<.002);
    check(sample,2.34,'plasterClean',0);
    check(sample,4.05,'plasterClean',-front);
    check(mid,2.21,'plasterClean',-1.59);
    for(const axis of west?[8.17,11.16,14.18,16.84]:[3.42,5.84]){
      check(axis,6.11,'trimWhite',.138-front);
      for(const d of [-.47,.47])check(axis+d,6.11,'winGlassModern',.17-front);
    }
    const [X,Z]=pos(sample,1.34);
    for(const [key,dy,direction] of [['roofSoffit',3.19,1],['roofFlatWhite',8.32,-1]]){
      const ray=new THREE.Ray(new V(X,base+(direction===1?1:13),Z),new V(0,direction,0));
      const hits=tris.filter(t=>t.key===key).map(t=>ray.intersectTriangle(...t.t,true,new V())).filter(Boolean);
      assert.ok(hits.length&&hits.every(p=>Math.abs(p.y-base-dy)<.003),[j,key]);
    }
    console.log(edge,'high / set-back / low facade samples',over.length,setBack.length,forward.length);
  }
}
