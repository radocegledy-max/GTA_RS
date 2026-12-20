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
  [5,['-10_13'],[0,1]],
  [6,['-11_13'],[3,5,15]], [3301,['8_8'],[0,2,3,4]], [3311,['8_8'],[3,5]], [3668,['6_-1','7_-1'],[0]],
  [4503,['-8_-5'],[13]],[4504,['-8_-5'],[2]],[4505,['-7_-4'],[3]],
  [4506,['-8_-5','-8_-4','-7_-5','-7_-4'],[1]],
  [1287,['-11_4','-11_5','-10_4','-10_5'],[0,1,2,3]],
  [2910,['3_1'],[1,3,7,9,13,15,25,27]],
  [4801,['-4_-7','-4_-6','-3_-6'],[86,89,93,96]]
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
      if(x>x0&&x<x1&&z>z0&&z<z1&&y>0&&y<(id===4801?16:id===1287?13:id===4503||id===4504?14:11))cloud.push([x,z,y,data[36+6*size+k]]);
    }
  }
  for(const j of edges){
    const [x,z]=b.p[j],[a,c]=b.p[(j+1)%b.p.length],len=Math.hypot(a-x,c-z);
    const dx=(a-x)/len,dz=(c-z)/len,edge=id+'_'+j;
    const wall=cloud.map(([u,v,y,r])=>[(u-x)*dx+(v-z)*dz,(v-z)*dx-(u-x)*dz,y,r])
      .filter(([u,v])=>u>0&&u<len&&v>(id===4503?-5.2:id===6&&j===3?-4.5:-2)&&v<3);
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
    if(edge==='5_0'){
      const piers=[19.3,21.8,24.8,27.8,30.77,33.8,36.98,39.86,42.84,45.75,48.36];
      for(const [k,u] of piers.entries()){
        for(const y of [1.73,5.25,8.85])check(u,y,'plasterClean',0);
        const returns=wall.filter(([x,v,h])=>Math.abs(x-u)<.18&&v>-.21&&v<.16&&
          ((h>4.16&&h<6.08)||(h>7.83&&h<9.70)));
        assert.ok(returns.length>=5,[edge,u,returns.length]);
        if(k===0)continue;
        const l=piers[k-1],m=(u+l)/2;
        for(const [lo,d] of [[1.01,.31],[4.20,.31],[7.88,.29]]){
          const glass=wall.filter(([x,v,h])=>x>l+.3&&x<u-.3&&v>-.56&&v<-.22&&h>lo&&h<lo+1.6);
          assert.ok(glass.length>=4,[edge,m,lo,glass.length]);
          check(m+.19,lo+1.01,'winGlassModern',d);
        }
      }
    }else if(edge==='5_1'){
      for(const [y,h] of [[3.24,4.66],[6.83,8.25]]){
        const guard=wall.filter(([u,v,t])=>u>12.41&&u<13.64&&t>y&&t<y+1.06&&
          Math.abs(v-.75*(u-12.19))<.2);
        assert.ok(guard.length>=15,guard.length);
        check(13.08,y+.61,'plasterClean');
        check(13.08,h,'shopGlass',.45);
        check(9.24,h,'winGlassModern',.38);
      }
      const inside=(u,d)=>grid.contains(x+u*dx-d*dz,z+u*dz+d*dx);
      // A vertical ray through the outer radius crosses two treads.
      const u=15.46,v=1.84;
      const ray=new THREE.Ray(new V(x+u*dx-v*dz,base+10,z+u*dz+v*dx),new V(0,-1,0));
      const steps=tris.filter(({key})=>key==='anthraciteMetal').map(({t})=>
        ray.intersectTriangle(...t,true,new V())?.y).filter(Number.isFinite).map(y=>y-base);
      assert.equal(steps.length,2);
      assert.ok(steps.some(y=>y>1.55&&y<2.1)&&steps.some(y=>y>5.02&&y<5.74),steps);
      assert.ok(inside(15.08,1.2)&&inside(15.08,2.16));
      assert.ok(!inside(15.08,2.44)&&!inside(12.81,1.34));
    }else if(edge==='6_3'){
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
    }else if(edge==='4503_13'){
      assert.deepEqual(survey.facades[edge],[16,.73901,.44214,.91724,.5022]);
      for(const [u,v] of [[2.32,3.31],[2.32,6.99],[2.32,10.81]]){
        check(u,v,'winGlassModern',v>10 ? .45 : .35);
        check(u,v+.63,'plasterClean',0);
        const inset=wall.filter(([x,d,y])=>Math.abs(x-u)<.56&&Math.abs(y-v)<.4&&d<-.13&&d>-.68);
        assert.ok(inset.length>=16,[v,inset.length]);
      }
      for(const u of [5.19,8.66,11.21,16.97]){
        for(const y of [3.16,4.68])check(u+.26,y,'winGlassModern',.35);
      }
      for(const u of [5.20,8.18,11.16,14.18,16.97]){
        for(const y of [6.82,8.41,10.56,12.06]){
          check(u-.55,y,'winGlassModern',y>10 ? .45 : .35);
          check(u+.55,y,'winGlassModern',y>10 ? .45 : .35);
          const inset=wall.filter(([x,d,h])=>Math.abs(x-u)<1.07&&Math.abs(h-y)<.25&&d<-.12&&d>-.85);
          assert.ok(inset.length>=10,[u,y,inset.length]);
        }
      }
      check(13.71,2.36,'shopGlass',4.77);
      check(14.81,4.67,'shopGlass',4.77);
      for(const u of [12.95,15.35]){
        check(u+(u<14?-.23:.23),2.16,'plasterClean',0);
        const jamb=wall.filter(([x,d,y])=>Math.abs(x-u)<.095&&d<-.82&&d> -4.47&&y>1.1&&y<4.71);
        assert.ok(jamb.length>=220,[u,jamb.length]);
      }
      for(const [d,h] of [[.5,.21],[1.22,.381],[2.42,1.066],[3.62,1.75],[4.32,1.75]]){
        const ray=new THREE.Ray(new V(x+14.21*dx+dz*d,base+3,z+14.21*dz-dx*d),new V(0,-1,0));
        let height=-Infinity;
        for(const {t} of tris){
          const q=ray.intersectTriangle(...t,false,new V());
          if(q)height=Math.max(height,q.y-base);
        }
        assert.ok(Math.abs(height-h)<.002,[d,h,height]);
      }
      const slope=wall.filter(([u,v,y])=>u>13.2&&u<15&&v< -1.07&&v> -3.77&&Math.abs(y-.21+1.54*(v+1.07)/2.70)<.19);
      const back=wall.filter(([u,v,y])=>u>13.2&&u<15&&Math.abs(v+4.77)<.12&&y>1.75&&y<4.8);
      assert.ok(slope.length>=90&&back.length>=80,[slope.length,back.length]);
    }else if(edge==='4504_2'){
      for(const u of [3.38,6.34,12.37,15.37,18.37,21.37,24.37,27.37,30.37,33.31]){
        const plane=.095-.009*u;
        check(u,7.36,'plasterClean');
        for(const [y,d] of [[3.31,.45],[11.41,.48]]){
          const inset=wall.filter(([x,v,h])=>Math.abs(x-u)<1.17&&Math.abs(h-y)<.95&&Math.abs(v-plane+d)<.28);
          assert.ok(inset.length>=120,[u,y,inset.length]);
          check(u-1.11,y,'winGlassModern',d);
          check(u+1.11,y,'winGlassModern',d);
          check(u,y,'trimWhite',d-.032);
        }
      }
    }else if(edge==='4505_3'){
      for(const u of [2.97,5.97,8.97,11.97,14.97,17.97]){
        for(const [y,d] of [[3.6,.48],[7.69,.54]]){
          check(u-.49,y,'winGlassModern',d);
          check(u+.49,y,'winGlassModern',d);
        }
      }
      for(const u of [2.97,11.97,14.97,17.97]){
        for(const y of [3.65,7.53]){
          const pane=wall.filter(([x,v,h])=>Math.abs(x-u)<1.07&&Math.abs(h-y)<.93&&Math.abs(v+.93-.011*x+.49)<.26);
          assert.ok(pane.length>=120,[u,y,pane.length]);
        }
      }
      for(const u of [23.93,26.73])check(u+.33,7.93,'winGlassModern',.43);
      for(const u of [23.81,25.06]){
        check(u,2.12,'plasterClean',.43);
        check(u,3.81,'shopGlass',.43);
        const leaf=wall.filter(([x,v,y,r])=>Math.abs(x-u)<.48&&Math.abs(v+1.02)<.18&&y>1.17&&y<3.51&&r>135);
        assert.ok(leaf.length>90,[u,leaf.length]);
      }
      check(27.02,3.29,'winGlassModern',.43);
      check(27.02,2.07,'plasterClean',-.024);
    }else if(edge==='4506_1'){
      for(const u of [1.03,3.68,6.35,9.04,12.65,16.39,19.05,21.72,24.38,27.04]){
        for(const y of [3.95,7.76]){
          check(u-.42,y,'winGlassModern',.14);
          check(u+.42,y,'winGlassModern',.14);
          check(u,y,'trimWhite',.108);
          const pane=wall.filter(([x,v,h])=>Math.abs(x-u)<.79&&Math.abs(h-y)<.8&&Math.abs(v+.11-.012*x+.14)<.09);
          assert.ok(pane.length>=10,[u,y,pane.length]);
        }
      }
      for(const y of [3.95,7.76])check(13.54,y,'winGlassModern',.14);
      check(16.39,1.15,'plasterClean',-.018);
    }else if(id===1287){
      assert.equal(b.h,11.74);
      assert.equal(b.r,'roofFlatWhite');
      const pl=[-.30,.28,0,-.13][j];
      const section=wall.filter(([,v])=>Math.abs(v-pl)<.53);
      const percentile=(list,p)=>list.sort((a,b)=>a-b)[Math.floor(list.length*p)];
      const cap=section.filter(([,v,y])=>y>11.45&&y<13).map(q=>q[2]);
      assert.ok(cap.length>=50);
      if(j===2){
        // A metre with many hits on the same tree or wall should
        // not outweigh a row of sparsely sampled pavement cells.
        const level=(points,pick,minCells)=>{
          const metres=Map.groupBy(points,([u])=>Math.floor(u));
          const cells=[...metres.values()].filter(q=>q.length>=3).map(q=>pick(...q.map(p=>p[2])));
          assert.ok(cells.length>=minCells);
          return percentile(cells,.5);
        };
        const ground=wall.filter(([,v,y])=>v>.83&&v<1.97&&y<1.6);
        const deck=section.filter(([,v,y])=>y>11.45&&y<13);
        const offset=level(ground,Math.min,15);
        assert.ok(Math.abs(level(deck,Math.max,30)-offset-(b.h+.42))<.02);
        const peak=Math.max(...tris.flatMap(({t})=>t.map(p=>p.y-base)));
        assert.ok(Math.abs(peak-12.16)<.001);
      }
      const u=[.18,.75,.24,.6][j];
      for(const [y,n,d] of [
        [6.39,[20,16,20,12][j],[.21,.17,.21,.18][j]],
        [9.92,[20,16,20,12][j],[.18,.15,.20,.18][j]]
      ]){
        for(let a=0;a<n;a++){
          check(u+1.5*a+.75,y,'winGlassModern',d);
          if(a)check(u+1.5*a,y,'trimWhite',d-.032);
        }
      }
      const [x0,x1]=[[27.5,30.23],[.75,18.75],[.40,22.69],[.64,18.67]][j];
      const median=(lo,hi,l=x0,r=x1)=>percentile(section.filter(([x,,y])=>
        x>=l&&x<=r&&y>lo&&y<hi).map(q=>q[1]),.5);
      const pier=median(7.92,8.86);
      assert.ok(pier-median(9.46,10.97)>.10);
      if(j!==3)assert.ok(pier-median(5.85,7.53)>.15);
      if(j===1||j===3){
        assert.ok(pier-median(2.32,4.14)>.16);
        check(7.46,2.92,'winGlassModern',j===1?.18:.22);
        check(21.3,2.52,'plasterClean',0);
        if(j===3)check(21.3,9.43,'plasterClean',0);
      }else if(j===2){
        assert.ok(median(7.92,8.86,6.56,9.12)-median(2.32,4.14,6.56,9.12)>.14);
        for(const x of [6.99,8.49])check(x,2.92,'winGlassModern',.16);
        for(const x of [3.62,13.18,21.08])check(x,2.92,'plasterClean',0);
      }
    }else if(id===2910){
      const [xs,lo,hi]={
        1:[[3.78,8.68],.25,.19],3:[[2.34,5.06,7.8],.21,.22],
        7:[[1.36,4.15,6.91],.33,.28],9:[[2.26],.28,.27],
        13:[[1.22],.23,.27],15:[[1.32,4.07,6.82],.29,.23],
        25:[[2.13,4.87,7.61],.20,.20],27:[[1.65,6.56],.22,.25]
      }[j];
      assert.ok([8,10].includes(survey.facades[edge][0]));
      const median=points=>{
        const values=points.map(q=>q[1]).sort((a,b)=>a-b);
        return (values[Math.floor(values.length/2)]+values[Math.floor((values.length-1)/2)])/2;
      };
      for(const [s,t,depth] of [[3.78,5.75,lo],[8.18,10.03,hi]]){
        const slice=wall.filter(([,v,h])=>Math.abs(v)<1&&h>s&&h<t);
        const piers=slice.filter(([u])=>xs.every(x=>Math.abs(x-u)>.96));
        const glass=slice.filter(([u])=>xs.some(x=>Math.abs(x-u)<.47));
        assert.ok(piers.length>50&&Math.abs(median(piers)-median(glass)-depth)<.006,[edge,depth]);
        for(const x of xs){
          assert.ok(glass.filter(([u])=>Math.abs(x-u)<.47).length>=12);
          check(x+.23,s+.39,'sashPane',depth);
        }
      }
      if(j===7||j===15){
        for(const x of [(xs[0]+xs[1])/2,(xs[1]+xs[2])/2]){
          check(x,5.22,'plasterClean',-.024);
          check(x,5.65,'plasterClean',0);
          check(x,7.71,'plasterClean',-.111);
        }
        for(const x of xs)check(x+.27,5.24,'sashPane',lo);
      }
      if(j===9||j===13)check(j===9?.57:len-.57,4.41,'plasterClean',-.055);
    }else if(id===4801){
      // Check independently against the raw tile depths, including
      // the narrow masonry piers separating paired lights.
      const [xs,depths]={
        86:[[2.28,5.48,6.86,9.82,13.19,16.17,17.62,20.62],[.30,.23,.21]],
        89:[[3.05,6.15,7.53,10.58,13.82,15.23,17.89,19.26],[.32,.26,.29]],
        93:[[1.22,2.63,5.47,6.89,9.99,13.11,14.54,17.58],[.31,.20,.18]],
        96:[[1.67,3.06,6.26,9.48,10.87,14.1],[.30,.29,.22]]
      }[j];
      const median=points=>{
        const values=points.map(q=>q[1]).sort((a,b)=>a-b);
        return (values[Math.floor(values.length/2)]+values[Math.floor((values.length-1)/2)])/2;
      };
      for(const [row,[lo,hi]] of [[2.84,4.59],[7.53,9.3],[11.95,13.74]].entries()){
        const slice=wall.filter(([,v,h])=>Math.abs(v)<1&&h>lo&&h<hi);
        const piers=slice.filter(([u])=>xs.every(x=>Math.abs(x-u)>1));
        assert.ok(piers.length>28);
        for(const [index,u] of xs.entries()){
          const inset=slice.filter(([x])=>Math.abs(x-u)<.47);
          assert.ok(inset.length>=2&&median(piers)-median(inset)>.11,[edge,row,u,inset.length]);
          check(u+.19,lo+.51,'sashPane',depths[row]);
          if(index)check((u+xs[index-1])/2,lo+.51,'plasterClean');
        }
        assert.ok(Math.abs(median(piers)-median(slice.filter(([u])=>xs.some(x=>Math.abs(x-u)<.47)))-depths[row])<.01);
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
