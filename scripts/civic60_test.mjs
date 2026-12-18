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
const ids=[4501,610,1280,1281,1282,1286],plans=new Map(ids.map(i=>[i,structuredClone(models.find(b=>b.i===i).p)]));
useMeasuredHeights(models,bu,survey.facades,read('rs-height-estimates'));

const close=(a,b,tol=.001)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b);
const median=list=>list.sort((a,b)=>a-b)[Math.floor(list.length/2)];
const V=THREE.Vector3;
for(const i of ids){
  const b=models.find(q=>q.i===i),p=plans.get(i),base=b.yg+.14;
  assert.deepEqual(b.p,p);
  const bucket=new BucketBuilder(),grid=new SpatialCollisionGrid(),before=structuredClone(b);
  buildLoD3Buildings([b],dem,mats,bucket,grid,survey);
  assert.deepEqual(b,before);
  const triangles=[];
  for(const [key,q] of bucket.buckets){
    assert.ok(q.pos.every(Number.isFinite),i);
    for(let k=0;k<q.idx.length;k+=3)
      triangles.push([key,...[0,1,2].map(j=>new V().fromArray(q.pos,3*q.idx[k+j]))]);
  }
  function wall(edge){
    const [x,z]=p[edge],[a,c]=p[(edge+1)%p.length],L=Math.hypot(a-x,c-z);
    const dx=(a-x)/L,dz=(c-z)/L;
    // Inspect the first surface from outside, not merely the existence
    // of a glass quad that an opaque roof skirt could still be hiding.
    const hit=(u,y,material,d)=>{
      const ray=new THREE.Ray(new V(x+u*dx-dz*.6,base+y,z+u*dz+dx*.6),new V(dz,0,-dx));
      let best=Infinity,kind;
      const target=new V();
      for(const [k,P,Q,R] of triangles){
        if(!ray.intersectTriangle(P,Q,R,false,target))continue;
        const t=target.distanceTo(ray.origin);
        if(t<best){best=t;kind=k;}
      }
      assert.equal(kind,material,[i,edge,u,y,kind].join('/'));
      close(best-.6,d,.003);
    };
    const points=[],tiles=new Set();
    for(let j=0;j<=L+1;j++)for(const d of [0,-2.1])
      tiles.add(Math.floor((x+j*dx-dz*d+bx)/80)+'_'+Math.floor((z+j*dz+dx*d+bz)/80));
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
        const sx=X(k)-bx-x,sz=Z(k)-bz-z,y=Y(k)-base;
        const u=sx*dx+sz*dz,v=sz*dx-sx*dz;
        if(u>0&&u<L&&v> -2.45&&v<.78)points.push([u,v,y]);
      }
    }
    const depth=(l,r,s,t,min=8,limit=-.76)=>{
      const rows=points.filter(([u,v,y])=>u>=l&&u<=r&&y>=s&&y<=t&&v>limit);
      assert.ok(rows.length>=min,[i,edge,l,r,s,t,rows.length].join('/'));
      return median(rows.map(p=>p[1]));
    };
    return {hit,depth,points};
  }

  if(i===4501){
    for(const j of [26,42]){
      const {hit,depth}=wall(j);
      const low=depth(2.5,7.15,1.66,2.77,14,-2.4);
      const high=depth(2.5,7.15,5,6.21,12,-2.4);
      close(low,-2.04,.24);
      close(high,-2.04,.27);
      close(depth(2.5,7.15,3.2,3.63),0,.23);
      for(const y of [2.28,5.51])hit(4.65,y,'winGlassModern',2.04);
      hit(4.65,4.14,'plasterClean',.41);
    }
    for(const [j,x] of [[3,5.14],[38,3.16]]){
      const {hit,depth}=wall(j);
      const front=depth(x-1.6,x+1.6,3.15,4.15);
      for(const y of [2.2,5.44]){
        close(front-depth(x-1.6,x+1.6,y-.57,y+.55),.43,.16);
        hit(x,y,'winGlassModern',.43);
      }
    }
  }else if(i===1286){
    for(const j of [0,16]){
      const {hit,points}=wall(j);
      const posts=j===0?[1,2,3,5,7,8,10,13,14,15,16,17]:[8,11,13,14];
      for(const post of posts){
        const mid=post+.29;
        const returns=points.filter(([u,v,y])=>Math.abs(u-mid)<.21&&v>-.48&&v<.05&&y>1.17&&y<3.21);
        assert.ok(returns.length>=2,[j,post,returns.length]);
        hit(mid,2.42,'trimWhite',.118);
        for(const x of [mid-.42,mid+.42])hit(x,2.84,'winGlassModern',.15);
      }
      const sill=points.filter(([,v,y])=>v>-.48&&v<.05&&y>.69&&y<1.10);
      assert.ok(sill.length>30);
      assert.ok(points.some(([u,v,y])=>u>12&&u<15.9&&v>-.48&&v<.05&&y>3.18&&y<3.29));
      hit(13.71,.89,'plasterClean',-.012);
      hit(12.29,1.88,'plasterClean',0);
    }
  }else if(i===610){
    const {hit,depth}=wall(27);
    for(const [l,r] of [[.85,2.2],[4.18,6.13],[8.65,9.54],[11.9,13.3]]){
      close(depth(l,r,2.53,3.43)-depth(l,r,1.57,2.08),.35,.15);
    }
    hit(5.2,.83,'anthraciteMetal',.35);
    hit(5.2,2.8,'anthraciteMetal',.35);
    hit(1.37,1.93,'plasterClean',0);
    hit(1.37,2.57,'winGlassModern',.35);
    hit(9.43,1.73,'winGlassModern',.35);
  }else{
    // At P. Dobšinského the short upper lights start later than
    // the classroom bands. Sample wall depth either side of the sill.
    const edges=i===1280?[5,14,22]:i===1281?[0,4]:[0,5];
    for(const j of edges){
      const {hit,depth,points}=wall(j);
      const sill=i===1280?7.94:i===1281?8.02:8.51;
      const local=sill+(i===1280?0:i===1281?.32:.23);
      const [l,r]=i===1282?[.5,8.35]:[1,16];
      const front=depth(l,r,local-.57,local-.19);
      const inside=depth(l,r,local+.2,local+.7);
      assert.ok(front-inside>.09,[i,j,front,inside]);
      const u=i===1280?(j===5?1.03:2.44):i===1281?1.14:1.04;
      hit(u,sill-.19,'plasterClean',0);
      hit(u,sill+.23,'winGlassModern',.15);
      // The deep returns between classrooms must coincide with the
      // solid piers. Check each of the visible rows at the same U.
      if(i===1281)continue;
      const levels=i===1280?[2.36,5.86,9.05]:[6.1,9.48];
      const piers=i===1280?({5:[6.93,14.20,21.35],14:[15,22.15,29.4,36.62],22:[7.98,15.18]})[j]:
        j===0?[2.08,5.62]:[4.8,6.48];
      for(const mid of piers){
        const samples=points.filter(([u,v,y])=>Math.abs(u-mid)<.16&&v<-.68&&levels.some(t=>Math.abs(y-t)<.53));
        assert.ok(samples.length>=3,[i,j,mid,samples.length]);
        for(const y of levels)hit(mid,y,'plasterClean',0);
      }
      const posts=i===1280?({5:[1.70,2.60,3.50,4.40,5.30],14:[9.75,10.65,11.55,12.45,13.35],
        22:[2.78,3.68,4.58,5.48,6.38]})[j]:j===0?[3.20,4.33]:[1.93,3.12,7.7,8.83];
      for(const mid of posts){
        const samples=points.filter(([u,v,y])=>Math.abs(u-mid)<.16&&v>-.67&&v<.12&&levels.some(t=>Math.abs(y-t)<.53));
        assert.ok(samples.length>=4,[i,j,mid,samples.length]);
        for(const y of levels){
          hit(mid,y,'trimWhite',.118);
          for(const d of [-.32,.32])hit(mid+d,y,'winGlassModern',.15);
        }
      }
    }
  }
  console.log(i,'SRF1 and facade visibility OK');
}
