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
  [2577,['5_5','6_5'],[28,30]],
  [2827,['-2_6','-2_7','-1_6','-1_7'],[2,11,18,23]]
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
      const start=j===28?3.94:.54;
      const ray=new THREE.Ray(new V(x+dx*u-dz*start,base+y,z+dz*u+dx*start),new V(dz,0,-dx));
      let distance=Infinity,key=null,color=null;
      for(const {t,key:k,color:hex} of tris){
        const hit=ray.intersectTriangle(...t,true,new V());
        if(hit&&ray.origin.distanceTo(hit)<distance){distance=ray.origin.distanceTo(hit);key=k;color=hex;}
      }
      const message=[edge,u,y,key,distance].join(' ');
      assert.equal(key,material,message);
      if(depth!==undefined)assert.ok(Math.abs(distance-start-depth)<.002,message);
      return color;
    };
    const median=(rows,column)=>rows.map(q=>q[column]).sort((a,b)=>a-b)[Math.floor(rows.length/2)];
    if(j===28){
      const front=wall.filter(([u,v,h])=>u<6.54&&v>3.02&&v<3.58&&h>.78&&h<1.90);
      assert.ok(front.length>=50&&Math.abs(median(front,1)-3.31)<.05);
      const at=(u,v)=>[x+dx*u-dz*v,z+dz*u+dx*v];
      for(const u of [.31,3.54,6.42]){
        assert.ok(grid.contains(...at(u,3.24)));
        assert.ok(!grid.contains(...at(u,3.48)));
        check(u,.75,'plasterClean',-3.31);
        check(u,1.73,'plasterClean',-3.31);
        check(u,1.99,'plasterClean',-3.66);
        check(u,3.13,'plasterClean',0);
        check(u,5.51,'plasterClean',0);
      }
      for(const [s,t,h] of [[.18,.61,2.36],[3.2,3.7,2.04]]){
        const roof=wall.filter(([u,v,y])=>u>.16&&u<6.54&&v>s&&v<t&&y>1.91&&y<2.48);
        assert.ok(roof.length>=12&&Math.abs(median(roof,2)-h)<.01,[s,roof.length]);
        const v=(s+t)/2,[X,Z]=at(3.21,v);
        const ray=new THREE.Ray(new V(X,base+20,Z),new V(0,-1,0));
        let height=-Infinity;
        for(const {t} of tris){
          const hit=ray.intersectTriangle(...t,true,new V());
          if(hit)height=Math.max(height,hit.y-base);
        }
        assert.ok(Math.abs(height-h)<.03,[v,height]);
      }
    }else if(j===30){
      const layer=(a,b)=>wall.filter(([u,v,h])=>u>.1&&u<3.1&&v>-.72&&v<.42&&h>a&&h<b);
      const panel=layer(3.3,4.76);
      assert.ok(panel.length>60);
      for(const [a,b,d] of [[1.05,2.52,.16],[5.67,7.12,.20]]){
        const glass=layer(a,b),y=(a+b)/2;
        assert.ok(glass.length>60&&Math.abs(median(panel,1)-median(glass,1)-d)<.04);
        for(const u of [.53,1.25,1.91,2.64])check(u,y,'winGlassModern',d);
        for(const u of [.89,1.58,2.27])check(u,y,'trimWhite',d-.032);
      }
      check(1.2,4.17,'plasterClean',0);
      check(1.2,8.43,'plasterClean',0);
    }else if(j===2){
      const posts=[1.74,4.74,7.77,10.72,13.61,16.42];
      // Pass 24. The 25 mm/m skew is against the cadastral edge.
      const upper=wall.filter(([u,v,y])=>y>12.42&&y<13.12&&Math.abs(v+.025*u-.9)<.55);
      for(const post of posts){
        const n=upper.filter(([u])=>Math.abs(u-post)<.3).length;
        assert.ok(n>=2,[edge,post,n]);
        check(post,8.02,'plasterClean',0);
      }
      for(let k=1;k<posts.length;k++){
        const mid=(posts[k-1]+posts[k])/2;
        for(const y of [4.51,6.09]){
          check(mid,y,'trimWhite',.208);
          for(const d of [-.61,.61])check(mid+d,y,'winGlassModern',.24);
        }
        check(mid,8.02,'winGlassModern',.24);
        for(const y of [3.03,5.26,7.22,8.91])check(mid,y,'plasterClean');
      }
    }else if(j===11){
      const posts=[1.13,2.82,4.53,6.46,8.29,10.05,11.76,15.77,17.55,19.37,21.21,23,24.76,26.83];
      const median=points=>points.map(([u,v])=>v+.014*u).sort((a,b)=>a-b)[Math.floor(points.length/2)];
      const band=wall.filter(([u,v,y])=>u>2&&u<20&&y>9.52&&y<10.35&&v>-.21&&v<.63);
      assert.ok(band.length>60,band.length);
      for(const y of [3.68,6.92]){
        const glass=wall.filter(([u,v,h])=>u>2&&u<20&&Math.abs(h-4.72-y)<.68&&v>-.21&&v<.38);
        const depth=median(band)-median(glass);
        assert.ok(glass.length>28&&Math.abs(depth-.30)<.075,[depth,glass.length]);
        for(const post of posts){
          check(post,y,'trimWhite',.268);
          for(const d of [-.31,.31])check(post+d,y,'winGlassModern',.30);
        }
        for(const x of [.12,13.74,27.54])check(x,y,'plasterClean',0);
      }
      for(const post of posts.slice(0,12)){
        check(post,5.14,'plasterClean');
        if(post===11.76)continue; // no surviving returns on this narrow post in the reduced tile
        const n=wall.filter(([u,v,y])=>Math.abs(u-post)<.23&&v>-.21&&v<.38&&
          ((y>7.72&&y<9.21)||(y>10.84&&y<12.25))).length;
        assert.ok(n>=1,[edge,post,n]);
      }
    }else if(j===18){
      const ribbon=wall.filter(([u,v,y])=>u>6.04&&u<8.88&&y>3.44&&y<4.17&&v>.25&&v<.6);
      assert.ok(ribbon.length>18,ribbon.length);
      for(const mid of [6.45,7.51,8.48])check(mid,3.77,'winGlassModern',.36);
      check(5.41,3.77,'plasterClean');
      check(9.46,3.77,'plasterClean');
      check(8.46,4.32,'plasterClean');
      for(const mid of [4.93,8.03,11.14])check(mid-.36,8.02,'winGlassModern',.29);
    }else{
      const recess=wall.filter(([u,v,y])=>u>32.2&&u<35.3&&y>6.22&&y<7.7&&v<-.33&&v>-.88);
      assert.ok(recess.length>12,recess.length);
      for(const mid of [.96,3.87,6.96,9.87,12.96,15.87,18.96,21.87,24.96,27.87])
        for(const y of [2.4,7.26])check(mid,y,'winGlassModern',.33);
      check(33.88,7.28,'winGlassModern',.33);
      check(33.88,2.42,'plasterClean');
      check(14.86,8.03,'plasterClean',-.315);
      for(const mid of [1.79,5.57,7.79,11.57,13.79,17.57,19.79,23.57,25.79,29.57,32.08])
        check(mid,4.31,'plasterClean',-.316);
      check(2.83,4.31,'plasterClean',0);
      // The glass is recessed. A white crossbar in the lower third
      // used to obscure the reflection in all of these upper lights.
      for(const mid of [3.87,9.87,15.87,21.87]){
        check(mid,7.14,'winFrameDark',.277);
        check(mid,6.11,'winGlassModern',.33);
        for(const offset of [-.46,.46])check(mid+offset,6.72,'winFrameDark',.298);
      }
      check(19.25,4.72,'plasterClean',-.395);
      check(19.25,5.28,'plasterClean',0);
      const stack=cloud.map(([u,v,y])=>[(u-x)*dx+(v-z)*dz,(v-z)*dx-(u-x)*dz,y])
        .filter(([u,v,y])=>u>15.8&&u<17.5&&v> -4.3&&v< -2.6&&y>10.9&&y<12.6);
      const cap=stack.filter(([u,v,y])=>y>12.25);
      assert.ok(stack.length>=150&&cap.length>=18,stack.length);
      assert.ok(Math.abs(median(cap,2)-12.37)<.02);
      check(16.72,11.53,'plasterClean',2.83);
      check(16.72,12.31,'plasterClean',2.74);
    }
    console.log(edge,wall.length,'SRF1 returns');
  }
}
