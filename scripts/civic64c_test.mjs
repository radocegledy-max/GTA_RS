import {millBoards,millFilms,millFascia} from '../src/engine/premisesBoards67.js';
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
  [2802,['1_4','1_5','0_5'],[3,6,8,9,11]]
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
  for(const j of edges){
    const [x,z]=b.p[j],[a,c]=b.p[(j+1)%b.p.length],len=Math.hypot(a-x,c-z);
    const dx=(a-x)/len,dz=(c-z)/len,edge=id+'_'+j;
    const wall=cloud.map(([u,v,y,r])=>[(u-x)*dx+(v-z)*dz,(v-z)*dx-(u-x)*dz,y,r])
      .filter(([u,v])=>u>0&&u<len&&v> -2.55&&v<4.2);
    const check=(u,y,material,depth)=>{
      const ray=new THREE.Ray(new V(x+dx*u-dz*.52,base+y,z+dz*u+dx*.52),new V(dz,0,-dx));
      let distance=1.5,key=null,color=null;
      for(const {t,key:k,color:hex} of tris){
        const hit=ray.intersectTriangle(...t,true,new V());
        if(hit&&ray.origin.distanceTo(hit)<distance){distance=ray.origin.distanceTo(hit);key=k;color=hex;}
      }
      const message=[edge,u,y,key,distance].join(' ');
      assert.equal(key,material,message);
      if(depth!==undefined)assert.ok(Math.abs(distance-.52-depth)<.002,message);
      return color;
    };
    if(j===3||j===6){
      check(4.59,1.66,'plasterClean');
      check(5.74,2.1,'plasterClean');
      if(j===3){
        check(5.74,4.87,null);
        const at=(u,v)=>[x+dx*u-dz*v,z+dz*u+dx*v];
        const [cx,cz]=at(.42,2.34);
        assert.ok(grid.contains(cx,cz));
        assert.ok(!grid.contains(...at(-.52,1.94)));
        for(const [u,v] of [[-.52,1.94],[-1.4,-3.6]]){
          const [x,z]=at(u,v);
          assert.ok(Math.abs(grid.ceilingAlong({x,z},{x,z})-base-2.89)<.001);
          const ray=new THREE.Ray(new V(x,base+1.9,z),new V(0,1,0));
          assert.ok(tris.some(({t})=>{
            const p=ray.intersectTriangle(...t,false,new V());
            return p&&p.y-base>2.87&&p.y-base<3.12;
          }));
        }
        const [fx,fz]=at(.42,2.50);
        assert.ok(Math.hypot(millFascia.x-fx,millFascia.z-fz)<.001);
        assert.ok(Math.abs(dem.heightAt(fx,fz)+millFascia.yOff-base-3.12)<.001);
        check(4.66,1.52,'plasterClean',.32);
        for(const [j,s] of millBoards.entries()){
          const u=j?4.67:1.64,v=j?-.18:.045;
          assert.ok(Math.hypot(s.x-x-dx*u+dz*v,s.z-z-dz*u-dx*v)<.001);
          assert.ok(Math.abs(dem.heightAt(s.x,s.z)+s.yOff-base-(j?1.53:1.84))<.001);
          assert.ok(Math.abs(s.rotY-Math.atan2(-dz,dx))<.001);
          assert.equal(s.title,j?'CAFE':'');assert.ok(!s.imageData);
        }
        assert.ok(wall.filter(([a,b,y])=>a>1&&a<9&&Math.abs(b)<.58&&y>2.95&&y<3.51).length>45);
      }
    }
    if(j===8){
      check(3.54,8.94,'sashPane',.166);
      check(8.42,5.62,'sashPane',.166);
      check(20.24,5.62,'plasterClean',0);
      check(20.24,9.43,'sashPane',.166);
      check(16.74,2.23,'sashPane',.166);
      check(18.53,6.77,'anthraciteMetal');
      assert.ok(wall.filter(([a,b,y])=>a>6&&a<22&&b>.03&&y>6.58&&y<7).length>30);
    }
    if(j===9){
      check(11.62,1.2,'plasterClean',0);
      for(const u of [8.78,9.64])check(u,6.03,'plasterClean',-.46);
      check(9.22,6.03,'plasterClean',0);
      check(16.62,2.04,'sashPane',.166);
      check(19.14,2.04,'sashPane',.166);
      check(7.86,2.39,'sashPane',.285);
      check(7.86,6.3,'sashPane',.166);
      check(19.22,6.3,'plasterClean',0);
      for(const mid of [13.28,16.55,19.84]){
        check(mid-.32,5.17,'plasterClean',.1335);
        check(mid+.32,8.87,'sashPane',.166);
      }
      check(16.52,11.27,'anthraciteMetal');
      check(15.71,12.37,'plasterClean',0);
      check(3.2,10.88,'plasterClean',0);
      assert.ok(wall.filter(([a,b,y])=>a>16&&a<17&&Math.abs(b)<.44&&y>12.85&&y<13.45).length>7);
    }
    if(j===11){
      for(const [m,s] of millFilms.entries()){
        const u=[1.38,6.79,9.94,13.07][m],v=[-.18,-.195,-.215,-.2][m];
        assert.ok(Math.hypot(s.x-x-dx*u+dz*v,s.z-z-dz*u-dx*v)<.001);
        assert.ok(Math.abs(dem.heightAt(s.x,s.z)+s.yOff-base-1.22)<.001);
        check(u,1.24,'plasterClean',-v+.013);
      }
      check(4.27,.59,'plasterClean',0);
      check(4.27,2.34,'sashPane',.245);
      check(4.27,1.36,'sashPane',.245);
      check(1.61,1.36,'plasterClean',.193);
      check(16.71,1.57,'sashPane',.58);
      check(13.45,4.79,'sashPane',.225);
      check(6.43,9.26,'sashPane',.19);
    }
    console.log(edge,wall.length,'SRF1 returns');
  }
  assert.equal(b.surveyRidge,13.38);
  const F=tris.filter(q=>q.key.includes('roof'));
  const solar=tris.filter(q=>q.key==='plasterClean'&&q.color===new THREE.Color(.045,.084,.109).getHexString()&&q.t.every(p=>p.y-base>10.77));
  assert.equal(solar.length,184*2);
  // One roof layer only. Ray checks are deliberately off the triangle seams.
  const [x,z]=b.p[6],[a,c]=b.p[7],L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L;
  const roof=(u,v)=>{
    const ray=new THREE.Ray(new V(x+(u-6.485)*dx-(v-23.609)*dz,base+20,z+(u-6.485)*dz+(v-23.609)*dx),new V(0,-1,0));
    const hits=F.map(({t})=>ray.intersectTriangle(...t,true,new V())).filter(Boolean);
    assert.equal(hits.length,1,[u,v,hits.length]);
    return hits[0].y-base;
  };
  for(const [u,v,h] of [[11,18,3.36],[3.1,22.64,3.36],[34,21,3.36],[35.9,1,13.3],[44,1,11.68],
    [51.9,17,10.81],[19.9,7.63,13.38],[18,2.48,10.75],[18,12.8,10.41]]){
    const y=roof(u,v);
    assert.ok(Math.abs(y-h)<.12,[u,v,h,y]);
  }
  for(const {t} of solar){
    const p=t[0].clone().add(t[1]).add(t[2]).multiplyScalar(1/3);
    const h=roof((p.x-x)*dx+(p.z-z)*dz+6.485,(p.z-z)*dx-(p.x-x)*dz+23.609);
    assert.ok(p.y-base>h+.03&&p.y-base<h+.21,[p.y-base,h]);
  }
}
