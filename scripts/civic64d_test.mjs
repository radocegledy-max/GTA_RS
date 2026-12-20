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
  [5138,['-1_-11','-2_-11'],[0,2,3]]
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
      const ray=new THREE.Ray(new V(x+dx*u-dz*.91,base+y,z+dz*u+dx*.91),new V(dz,0,-dx));
      let distance=Infinity,key=null,color=null;
      for(const {t,key:k,color:hex} of tris){
        const hit=ray.intersectTriangle(...t,true,new V());
        if(hit&&ray.origin.distanceTo(hit)<distance){distance=ray.origin.distanceTo(hit);key=k;color=hex;}
      }
      const message=[edge,u,y,key,distance].join(' ');
      assert.equal(key,material,message);
      if(depth!==undefined)assert.ok(Math.abs(distance-.91-depth)<.002,message);
      return color;
    };
    if(j===0){
      const samples=wall.filter(([u,v,y])=>u>9.75&&u<12.57&&v>.25&&v<2.1&&y>1.47&&y<2.24);
      assert.ok(samples.length>110,samples.length);
      const a=samples.filter(q=>q[1]<.63),c=samples.filter(q=>q[1]>1.45);
      const mean=A=>A.reduce((n,q)=>n+q[2],0)/A.length;
      assert.ok(mean(a)-mean(c)>.14);
      for(const mid of [10.72,11.68]){
        check(mid,3.32,'winGlassModern',.39);
        check(mid,5.27,'winGlassModern',.39);
        check(mid,4.14,'plasterClean',0);
      }
      check(11.2,3.14,'plasterClean',0);
      check(11.61,1.51,'shopGlass',.24);
      check(11.41,6.91,'winGlassModern',-.07);
      check(11.45,7.44,'winGlassModern',-.07);
      check(10.49,7.55,'plasterClean',-.22);
      check(11.35,8.06,'plasterClean',-.22);
      assert.ok(wall.filter(([u,v,y])=>u>10.9&&u<11.5&&v>.12&&v<.6&&y>8.09).length>4);
      for(const d of [.14,1.1,1.96]){
        const v=11.42;
        const ray=new THREE.Ray(new V(x+dx*v-dz*d,base+3,z+dz*v+dx*d),new V(0,-1,0));
        let high=-Infinity;
        for(const {t,key} of tris)if(key==='anthraciteMetal'){
          const hit=ray.intersectTriangle(...t,true,new V());
          if(hit)high=Math.max(high,hit.y-base);
        }
        assert.ok(Math.abs(high-(2.44-.34*d/2.02))<.002,[d,high]);
      }
    }
    if(j===3){
      const median=rows=>rows.map(q=>q[1]).sort((a,b)=>a-b)[Math.floor(rows.length/2)];
      for(const [x,low,top,depth] of [[3.04,1.44,2.52,.12],[9.95,1.44,2.52,.17],
        [3.04,4.62,5.63,.17],[6.54,4.62,5.63,.17],[9.95,4.62,5.63,.15]]){
        const narrow=x===6.54;
        const row=wall.filter(([,v,h])=>Math.abs(v)<.5&&h>low&&h<top);
        const inside=row.filter(([u])=>Math.abs(u-x)<(narrow?.65:1.08));
        const outside=row.filter(([u])=>Math.abs(u-x)>(narrow?1:1.4)&&Math.abs(u-x)<(narrow?1.34:1.72));
        const dz=median(outside)-median(inside);
        console.log(edge,x,low,inside.length,outside.length,dz);
        assert.ok(inside.length>30&&outside.length>20&&Math.abs(dz-depth)<.035);
        for(const shift of [-.32,.32])check(x+shift,(low+top)/2,'winGlassModern',depth);
        check(x+1.28,(low+top)/2,'plasterClean',0);
      }
      check(6.54,1.9,'plasterClean',0);
      const slab=wall.filter(([u,v,h])=>u>4.65&&u<8.23&&v>.27&&v<1.6&&h>2.8&&h<3.12);
      assert.ok(slab.length>70&&slab.filter(([,v])=>v>1.3).length>12);
      const pos={x:x+dx*6.41-dz,z:z+dz*6.41+dx};
      assert.ok(Math.abs(grid.ceilingAlong(pos,pos)-base-2.86)<.002);
      assert.ok(!grid.contains(pos.x,pos.z));
      continue;
    }
    const mids=j===0?[4.07,7.51,14.92,18.31]:[3.39,7.02,10.61,14.11,17.68];
    for(const mid of mids)for(const y of [2.41,5.44])
      check(mid+.32,y,'winGlassModern',.28);
    console.log(edge,wall.length,'SRF1 returns');
  }
}
