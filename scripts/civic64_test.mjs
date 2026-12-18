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
  [2087,['-1_3'],[7,0]],[2876,['4_10'],[0]]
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
      const ray=new THREE.Ray(new V(x+dx*u-dz*.24,base+y,z+dz*u+dx*.24),new V(dz,0,-dx));
      let distance=Infinity,key=null,color=null;
      for(const {t,key:k,color:hex} of tris){
        const hit=ray.intersectTriangle(...t,true,new V());
        if(hit&&ray.origin.distanceTo(hit)<distance){distance=ray.origin.distanceTo(hit);key=k;color=hex;}
      }
      const message=[edge,u,y,key,distance].join(' ');
      assert.equal(key,material,message);
      if(depth!==undefined)assert.ok(Math.abs(distance-.24-depth)<.002,message);
      return color;
    };
    if(edge==='2087_7'){
      const point=(u,y,v)=>new V(x+u*dx-dz*v,base+y,z+u*dz+dx*v);
      const above=(u,v)=>{
        const ray=new THREE.Ray(point(u,1.62,v),new V(0,-1,0));
        let height=-Infinity;
        for(const {t} of tris){
          const hit=ray.intersectTriangle(...t,true,new V());
          if(hit)height=Math.max(height,hit.y-base);
        }
        return height;
      };
      // Opposite slopes with a common, level landing.
      for(const [u,v,h] of [[17.1,1.25,1.38],[19,1.26,1.31],[22,1.26,1.06],[24.8,1.25,.82],
        [19,2.95,.16],[22,2.95,.42],[24.8,2.95,.66],[26.8,1.27,.74],[26.8,2.78,.74]]){
        assert.ok(Math.abs(above(u,v)-h)<.02,[u,v,above(u,v)]);
        const P=point(u,0,v);
        assert.ok(grid.contains(P.x,P.z));
        const returns=wall.filter(([a,b,y])=>Math.abs(a-u)<.42&&Math.abs(v-b)<.46&&Math.abs(y-h)<.14);
        assert.ok(returns.length>2,[u,v,h,returns.length]);
      }
      for(const [u,v] of [[17.3,2.8],[22,4.1],[27.64,1.76]]){
        const P=point(u,0,v);
        assert.ok(!grid.contains(P.x,P.z));
      }
      for(const [u,h] of [[8.09,7.54],[20.79,7.91]]){
        const P=point(u,0,3.54);
        assert.ok(grid.contains(P.x,P.z));
        assert.ok(wall.filter(([a,b,y])=>Math.abs(a-u)<.2&&Math.abs(b-3.54)<.2&&y>2.7&&y<h).length>32);
        const ray=new THREE.Ray(point(u,h+.6,3.54),new V(0,-1,0));
        assert.ok(tris.some(({t})=>Math.abs(ray.intersectTriangle(...t,true,new V())?.y-base-h)<.002));
      }
      let n=0;
      for(const mid of [.54,1.66,2.77,4.71,5.86,7.05,9.01,10.15,11.22,17.45,18.64,19.74,
        21.72,22.86,24.01,25.89,27.04,28.19,30.01,31.16,32.33,34.26,35.42,36.57]){
        const count=wall.filter(([a,b,y])=>Math.abs(a-mid)<.39&&b<-.14&&b>-.61&&y>.46&&y<.83).length;
        assert.ok(count>=3,[mid,count]);
        n+=count;
        check(mid,.62,'winGlassModern',.35);
      }
      assert.ok(n>215,n);
    }else if(edge==='2087_0'){
      for(const y of [3.23,6.53,9.94,13.43]){
        for(const mid of [5.15,8.52])check(mid,y,'winGlassModern',.28);
        for(const mid of [1.32,2.51,6.48])check(mid,y,'plasterClean');
      }
      for(const mid of [5.15,8.52]){
        assert.ok(wall.filter(([a,v,y])=>Math.abs(a-mid)<.69&&v<-.04&&v>-.3&&y>2.25&&y<4.05).length>19);
      }
    }else{
      // Colour changes cut through both window rows. The three
      // panes are unequal and the centre must be unobstructed.
      for(const [u,y] of [[2.69,4.3],[6.24,4.3],[9.84,4.3],[13.43,4.3],
        [2.69,7.13],[6.24,7.13],[9.84,7.13],[13.43,7.13],[17.03,7.13]]){
        const back=wall.filter(([x,v,h])=>Math.abs(x-u)<.83&&Math.abs(h-y)<.54&&v<-.24&&v>-.64);
        assert.ok(back.length>=7,back.length+' recessed returns at '+u+','+y);
        for(const d of [-.81,0,.81])check(u+d,y,'sashPane',.33);
        for(const d of [-.535,.535])check(u+d,y,'trimWhite',.2605);
      }
      for(const y of [4.1,7.4]){
        check(25.36,y,'plasterClean',.223);
        check(25.77,y,'sashPane',.29);
      }
      for(const [y,color] of [[3,'7789a1'],[4,'9aa8bb'],[5.6,'beb7aa'],[7.5,'9aa8bb'],[8.6,'7789a1']]){
        assert.equal(check(4.55,y,'plasterClean',0),color);
      }
      // Bright vent glass in 2876_0. The fence does not mark the sill.
      const row=wall.filter(([u,v,y,r])=>u>2&&u<14.5&&v>-.39&&v<.05&&y>1.85&&y<2.14&&r>80);
      assert.ok(row.length>=10,row.length);
      for(const mid of [2.88,...[6.42,9.97,13.60].flatMap(x=>[x-.49,x,x+.49])]){
        const match=row.some(([a,,y])=>Math.abs(a-mid)<.015&&Math.abs(y-1.95)<.015);
        assert.ok(match,mid);
        check(mid+.04,1.95,'sashPane');
        check(mid,1.37,'plasterClean');
      }
    }
    console.log(edge,wall.length,'returns');
  }
}
