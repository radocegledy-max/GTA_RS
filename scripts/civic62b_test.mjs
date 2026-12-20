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
  [6,['-11_13'],[3,5,15]], [3301,['8_8'],[0,2,3,4]], [3311,['8_8'],[3,5]], [3668,['6_-1','7_-1'],[0]]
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
      .filter(([u,v])=>u>0&&u<len&&v>(id===6&&j===3?-4.5:-2)&&v<3);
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
    if(edge==='6_3'){
      // In between the uprights, a ray at eye level crosses the
      // gallery and first touches the wall on p2 -> p5.
      const offset=([X,Z])=>[(X-x)*dx+(Z-z)*dz,(Z-z)*dx-(X-x)*dz];
      const [u0,d0]=offset(b.p[2]),[u1,d1]=offset(b.p[5]);
      for(const u of [1.71,4.81,7.97,10.81]){
        const back=-d0+(d0-d1)*(u-u0)/(u1-u0);
        check(u,6.42,'plasterClean',back);
        check(u,5.08,'plasterClean',0);
        assert.ok(wall.filter(([t,v,h])=>Math.abs(t-u)<.95&&v< -3.64&&h>6&&h<7.2).length>22);
      }
      for(const u of [.43,3.34,6.32,9.34,12.27]){
        check(u,6.11,'anthraciteMetal',.0225);
        assert.ok(wall.filter(([t,v,h])=>Math.abs(t-u)<.24&&Math.abs(v)<.28&&h>5.5&&h<7.25).length>=6);
      }
      for(const u of [3.51,9.29]){
        check(u,2.52,'garageWall',.55);
        assert.ok(wall.filter(([t,v,h])=>Math.abs(t-u)<1.43&&v<-.28&&v>-.61&&h>.25&&h<3.27).length>138);
      }
      const top=(u,d)=>{
        const ray=new THREE.Ray(new V(x+dx*u-dz*d,base+13,z+dz*u+dx*d),new V(0,-1,0));
        let height=-Infinity;
        for(const {t} of tris){
          const q=ray.intersectTriangle(...t,true,new V());
          if(q)height=Math.max(height,q.y-base);
        }
        return height;
      };
      for(const d of [-.49,-1.34,-2.05]){
        const h=7.61-.30*d;
        assert.ok(Math.abs(top(8.86,d)-h)<.002);
        assert.ok(wall.filter(([,v,y])=>Math.abs(v-d)<.16&&Math.abs(y-h)<.21).length>35);
      }
      assert.ok(Math.abs(top(5.43,-2.14)-10.23)<.002);
      assert.ok(Math.abs(top(5.09,-2.77)-10.89)<.002);
      assert.ok(wall.filter(([u,v,h])=>u>4.8&&u<6&&v< -1.46&&v> -2.96&&h>9.45).length>=49);
    }else if(edge==='6_5'){
      for(const [y,d] of [[2.28,.76],[6.68,.35]]){
        for(const u of [1.05,2.27,3.71,4.91])check(u,y,'winGlassModern',d);
        for(const u of [1.68,3.04,4.38])check(u,y,'trimWhite',d-.032);
      }
    }else if(edge==='6_15'){
      // Four-light rear bays. Check all 32 lights, 24 mullions and
      // four sections of the continuous band between the two floors.
      for(const [l,...row] of [[.28,1.54,2.93,4.09,5.55],[6.22,7.33,8.69,10.02,11.27],
        [12.26,13.27,14.67,16.01,17.26],[18.29,19.26,20.64,22.01,23.57]]){
        const r=row.at(-1),center=(l+r)/2;
        check(center,4.34,'plasterClean',0);
        for(const [y,depth] of [[2.3,.77],[6.59,.30]]){
          const inset=wall.filter(([u,v,h])=>u>l+.51&&u<r-.49&&Math.abs(h-y)<1.1&&Math.abs(v+depth)<.27);
          assert.ok(inset.length>=12,[l,y,inset.length]);
          row.forEach((u,k)=>{
            check(((k?row[k-1]:l)+u)/2,y,'winGlassModern',depth);
            if(k<3)check(u,y,'trimWhite',depth-.032);
          });
        }
      }
      for(const u of [5.87,11.72,17.81])check(u,6.12,'plasterClean',0);
    }else if(edge==='3301_0'){
      for(const y of [5.94,8.86]){
        check(1.37,y,'winGlassModern',.34);
        check(.48,y,'plasterClean',0);
        const recess=wall.filter(([u,v,h])=>u>.74&&u<2.1&&v<-.05&&v>-.72&&Math.abs(y-h)<.96);
        assert.ok(recess.length>=2,[edge,y,recess.length]);
      }
    }else if(edge==='3301_2'){
      for(const u of [1.59,4.58,7.66,10.65,13.62,16.63,19.64,22.64,25.65,28.67]){
        check(u+.28,8.52,'winGlassModern',.14);
        check(u+.28,5.08,'winGlassModern',.14);
        check(u+.28,6.14,'plasterClean');
        assert.ok(wall.filter(([t,v,y])=>Math.abs(t-u)<1.07&&v<-.1&&v>-.7&&y>7.72&&y<9.01).length>=8);
      }
      for(const u of [3.92,10.95,28.31])check(u+.2,1.31,'shopGlass',.21);
    }else if(edge==='3301_3'){
      for(const u of [1.53,4.04,6.54,9.02,11.52])check(u+.19,2.77,'winGlassModern',.15);
      for(const y of [5.47,9.02]){
        check(6.76,y,'winGlassModern',.15);
        check(4.2,y,'plasterClean');
      }
      check(10.215,3.055,'anthraciteMetal');
      assert.ok(wall.filter(([u,v,y])=>u>9.68&&u<10.77&&v>.25&&v<1.38&&y>2.42&&y<10.4).length>175);
    }else if(edge==='3301_4'){
      for(const u of [1.73,4.78,7.89,10.91])check(u+.2,5.63,'winGlassModern',.15);
      for(const u of [1.73,4.78,7.89])check(u+.2,9.07,'winGlassModern',.15);
      check(10.99,9.07,'plasterClean');
      const points=(l,r,s,t,d,e)=>wall.filter(([u,v,y])=>u>l&&u<r&&y>s&&y<t&&v>d&&v<e);
      for(const u of [7.16,10.17]){
        const jamb=points(u-.1,u+.65,1.30,3.35,-.65,-.25);
        assert.ok(jamb.length>=7&&jamb.some(q=>q[2]<1.6)&&jamb.some(q=>q[2]>3.2));
        for(const y of [1.73,2.63])check(u,y,'shopGlass',.35);
      }
      for(const u of [13.03,14.53,16.07,17.55]){
        assert.ok(points(u-.42,u+.51,2.28,3.47,-.61,-.11).length>=2);
        check(u,2.86,'winGlassModern',.15);
        check(u,1.72,'plasterClean',0);
      }
      for(const u of [13.14,16.38])check(u,5.76,'winGlassModern',.15);
      for(const u of [10.11,13.13,16.12])check(u,9.15,'winGlassModern',.15);
      const front=points(18.47,24.49,8.78,10.4,.72,1.16).map(p=>p[1]).sort((a,b)=>a-b);
      assert.ok(front.length>60&&Math.abs(front[Math.floor(front.length/2)]-.94)<.04);
      for(const u of [19.14,20.54,21.94,23.34]){
        check(u,7.83,'winGlassModern',-.62);
        check(u,6.1,'plasterClean',-.94);
      }
      for(const u of [19.14,21.94])check(u,4.63,'winGlassModern',-.62);
      assert.ok(points(18.6,24.14,7.1,8.55,.24,.71).length>20);
      assert.ok(points(18.6,22.58,3.76,4.98,.24,.71).length>=8);
      const inside=(u,d)=>grid.contains(x+u*dx-dz*d,z+u*dz+dx*d);
      assert.ok(inside(19,.87)&&!inside(19,1.01)&&!inside(17.84,.87)&&!inside(24.75,.87));
    }else if(id===3311){
      // A single sloping deck spans the two contrasting canopies.
      assert.equal(b.rf.m,'flat');
      assert.equal(b.r,'roofBitumen');
      assert.equal(b.surveyRidge,4.18);
      const cap=j===3?4.06:4.50;
      const roof=wall.filter(([u,v,y])=>u>.6&&u<12.3&&v>-.48&&v<.33&&Math.abs(y-cap)<.08);
      assert.ok(roof.length>=32,[edge,roof.length]);
      const top=(u,d)=>{
        const ray=new THREE.Ray(new V(x+u*dx-dz*d,base+7,z+u*dz+dx*d),new V(0,-1,0));
        let height=-Infinity;
        for(const {t} of tris){
          const pt=ray.intersectTriangle(...t,false,new V());
          if(pt)height=Math.max(height,pt.y-base);
        }
        return height;
      };
      if(j===3){
        for(const v of [.25,2.4,5.9])
          assert.ok(Math.abs(top(6.51,-v)-3.74-.44*v/6.5)<.004);
        for(const u of [2.57,9.41])check(u,1.24,'shopGlass',u<4?.21:.25);
        for(const u of [1.04,3.43,4.73,5.6,10.30])check(u,2.54,'winGlassModern',u<8?.21:.25);
        const inside=(u,d)=>grid.contains(x+u*dx-dz*d,z+u*dz+dx*d);
        for(const [u,d] of [[1.73,2.12],[4.59,2.12],[8.52,1.65],[12.44,1.65]]){
          const posts=wall.filter(([a,b,h])=>Math.abs(a-u)<.23&&Math.abs(b-d)<.22&&h>2.01&&h<2.82);
          assert.ok(posts.length>=3,[u,posts.length]);
          assert.ok(inside(u,d));
        }
        for(const [l,r,d,peak] of [[1.30,4.86,2.51,2.69],[8.37,12.51,1.97,3.74]]){
          const eave=wall.filter(([a,b,h])=>a>l&&a<r&&Math.abs(b-d)<.20&&h>2.72&&h<4.34);
          assert.ok(eave.length>=30,[edge,l,eave.length]);
          assert.ok(Math.abs(top((l+r)/2,d-.015)-peak)<.01);
          // The two lower steps continue 27 and 35 cm past the eaves.
          const stepEnd=l<2?2.78:2.32,mid=(l+r)/2;
          assert.ok(inside(mid,stepEnd-.01)&&!inside(mid,stepEnd+.01));
          assert.ok(Math.abs(top(mid,stepEnd-.01)-.44/3)<.001);
        }
        assert.ok(!inside(6.59,.77));
      }else{
        for(const u of [7.03,8.60,10.19,11.76]){
          check(u,2.37,'winGlassModern',.24);
          const recessed=wall.filter(([a,v,h])=>Math.abs(a-u)<.47&&v<-.05&&v>-.48&&h>2.12&&h<3.36);
          assert.ok(recessed.length>=5,[edge,u,recessed.length]);
        }
        check(5.35,2.08,'plasterClean',0);
      }
    }else if(edge==='3668_0'){
      for(const [a,c,count,y] of [[.008,.392,12,2.69],[.536,.992,14,2.69],[.008,.992,30,6.3]])
        for(let i=0;i<count;i++)check(len*(a+(i+.5)*(c-a)/count),y,'winGlassModern',.124);
      check(21.42,1.92,'shopGlass',.124);
      const inside=(u,d)=>grid.contains(x+u*dx-d*dz,z+u*dz+d*dx);
      assert.ok(inside(21.91,2.86)&&!inside(21.91,3.33));
      assert.ok(!inside(17.92,2.86)&&!inside(24.77,2.86));
      for(const y of [.72,3.6]){
        const plane=wall.filter(([u,v,t])=>u>18.3&&u<24.3&&v>.81&&v<2.77&&Math.abs(t-y)<.09);
        assert.ok(plane.length>75);
      }
      for(const [a,c] of [[1.94,3.37],[5.6,7.11]]){
        const pane=wall.filter(([,v,t])=>t>a&&t<c&&v>.1&&v<.55);
        assert.ok(pane.length>500);
      }
    }
    console.log(edge,wall.length,'returns');
  }
}
