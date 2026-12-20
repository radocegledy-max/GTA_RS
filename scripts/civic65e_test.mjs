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
  [1616,['-8_10','-9_10'],[0,3]]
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
      const offset=j===3?.85:.54;
      const ray=new THREE.Ray(new V(x+dx*u-dz*offset,base+y,z+dz*u+dx*offset),new V(dz,0,-dx));
      let distance=Infinity,key=null,color=null;
      for(const {t,key:k,color:hex} of tris){
        const hit=ray.intersectTriangle(...t,true,new V());
        if(hit&&ray.origin.distanceTo(hit)<distance){distance=ray.origin.distanceTo(hit);key=k;color=hex;}
      }
      const message=[edge,u,y,key,distance].join(' ');
      assert.equal(key,material,message);
      if(depth!==undefined)assert.ok(Math.abs(distance-offset-depth)<.002,message);
      return color;
    };
    const pos=(u,d)=>[x+dx*u-dz*d,z+dz*u+dx*d];
    if(j===0){
      const L=wall.filter(([u,v,y])=>u>1&&u<35&&v>-.35&&v<.35&&y>3.37&&y<3.83);
      assert.ok(L.length>=60,L.length);
      for(const mid of [4,12,19,26,32]){
        const count=(b,t)=>wall.filter(([u,v,y])=>Math.abs(mid-u)<2.8&&y>b&&y<t&&Math.abs(v+1.14)<.22).length;
        assert.ok(count(2.1,3.38)>=16&&count(3.9,4.52)>=9,[mid,count(2.1,3.38),count(3.9,4.52)]);
        assert.ok(grid.contains(...pos(mid,-1.45)));
        assert.ok(!grid.contains(...pos(mid,-.71)));
        // At the same U the first surface changes only at the canopy.
        const depth=1.16-.05*mid/len;
        for(const y of [2.67,4.18])check(mid,y,'plasterClean',depth);
        check(mid,3.57,'plasterClean',depth-1.22);
      }
      assert.equal(grid.ceilings.length,1);
      assert.ok(Math.abs(grid.ceilings[0].y-base-3.50)<.002);
    }else{
      const R=wall.filter(([u,v,y])=>Math.abs(u-12.20)<.18&&v>-1.9&&v<-.32&&y>2.1&&y<3.2);
      assert.ok(R.length>=10,R.length);
      // The window axes use the original start of this return.
      for(const u of [5.12,6.61,10.09])check(u-.23,3.06,'winGlassModern',.15);
      for(const [mid,w] of [[5.21,.84],[6.61,1.01],[10.09,1.16]]){
        const dark=wall.filter(([u,v,h,r])=>Math.abs(u-mid)<w/2&&v>-.35&&v<.18&&h>2.27&&h<3.41&&r<180);
        assert.ok(dark.length>=25,[mid,dark.length]);
        for(const sign of [-1,1]){
          check(mid+sign*(w/2-.10),3.12,'winGlassModern',.15);
          check(mid+sign*(w/2+.06),3.12,'plasterClean',0);
        }
      }
      const fixture=wall.filter(([u,v,h])=>u>11.05&&u<11.84&&v>.05&&v<1&&h>3.54&&h<4);
      assert.ok(fixture.length>=12&&fixture.some(([,v])=>v>.62));
      check(11.44,3.73,'plasterClean',-.64);
      check(11.44,3.46,'plasterClean',-.045);
      check(11.44,4.01,'plasterClean',0);
      const points=cloud.map(([u,v,y])=>[(u-x)*dx+(v-z)*dz,(v-z)*dx-(u-x)*dz,y]);
      for(const [mid,d,peak,n] of [[11.67,.64,5.91,15],[11.73,18.85,5.27,3]]){
        const post=points.filter(([u,v,h])=>Math.abs(u-mid)<.21&&Math.abs(v+d)<.21&&h>4.72&&h<6.12);
        assert.ok(post.length>=n&&Math.abs(Math.max(...post.map(p=>p[2]))-peak)<.17,[mid,post.length]);
        check(mid+.03,peak-.03,'anthraciteMetal',d-.06);
      }
    }
    console.log(edge,'survey and canopy clearance OK');
  }
}
