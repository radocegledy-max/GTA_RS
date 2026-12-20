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
const ids=[2796],plans=new Map(ids.map(i=>[i,structuredClone(models.find(b=>b.i===i).p)]));
useMeasuredHeights(models,bu,survey.facades,read('rs-height-estimates'));

const close=(a,b,tol=.001)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b);
const V=THREE.Vector3;
for(const i of ids){
  const b=models.find(q=>q.i===i),p=plans.get(i),base=b.yg+.14;
  assert.deepEqual(b.p,p);
  const bucket=new BucketBuilder(),grid=new SpatialCollisionGrid(),before=structuredClone(b);
  const glazing=buildLoD3Buildings([b],dem,mats,bucket,grid,survey);
  assert.deepEqual(b,before);
  const triangles=[];
  for(const [key,q] of bucket.buckets){
    assert.ok(q.pos.every(Number.isFinite),i);
    for(let k=0;k<q.idx.length;k+=3)
      triangles.push([key,...[0,1,2].map(j=>new V().fromArray(q.pos,3*q.idx[k+j]))]);
  }
  const cache=new Map();
  function wall(edge,end=(edge+1)%p.length){
    if(cache.has(edge))return cache.get(edge);
    const [x,z]=p[edge],[a,c]=p[end],L=Math.hypot(a-x,c-z);
    const dx=(a-x)/L,dz=(c-z)/L;
    // Inspect the first surface from outside, not merely the existence
    // of a glass quad that an opaque roof skirt could still be hiding.
    const hit=(u,y,material,d)=>{
      const offset=1.79;
      const ray=new THREE.Ray(new V(x+u*dx-dz*offset,base+y,z+u*dz+dx*offset),new V(dz,0,-dx));
      let best=Infinity,kind;
      const target=new V();
      for(const [k,P,Q,R] of triangles){
        if(!ray.intersectTriangle(P,Q,R,false,target))continue;
        const t=target.distanceTo(ray.origin);
        if(t<best){best=t;kind=k;}
      }
      assert.equal(kind,material,[i,edge,u,y,kind].join('/'));
      close(best-offset,d,.003);
    };
    const points=[],tiles=new Set();
    for(let j=0;j<=L+1;j++)for(const d of [1.8,0,-2.1,-6])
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
        if(u>0&&u<L&&v> -6.1&&v<1.8)points.push([u,v,y]);
      }
    }
    cache.set(edge,{hit,points});
    return cache.get(edge);
  }

  const {hit,points}=wall(9);
  const [main,west,east]=b.surveyWings;
  assert.equal(main.h,12.56);
  assert.equal(west.h,3.06);
  assert.deepEqual(east.p[4],p[9]);
  const roof=points.filter(([u,v,y])=>u>.4&&u<8.5&&v> -5.35&&v<-.08&&y>3.64&&y<5.4);
  assert.ok(roof.length>1500);
  // Fit the near plane from the source tile, independently of the model.
  const values=roof.map(([,v,y])=>[1,-v,y,v*v,-v*y]);
  const [N,sumD,sumY,d2,dy]=values.reduce((a,b)=>a.map((v,k)=>v+b[k]));
  const slope=(dy-sumD*sumY/N)/(d2-sumD**2/N),eave=(sumY-slope*sumD)/N;
  close(slope,.249,.012);
  close(eave,3.8,.046);
  const [x,z]=p[9],[a,c]=p[10],L=Math.hypot(a-x,c-z);
  const dx=(a-x)/L,dz=(c-z)/L;
  function top(u,d,material,expected){
    const P=new V(x+dx*u+dz*d,base+16,z+dz*u-dx*d);
    const ray=new THREE.Ray(P,new V(0,-1,0)),target=new V();
    let height=-Infinity,kind;
    for(const [k,A,B,C] of triangles){
      if(!ray.intersectTriangle(A,B,C,false,target)||target.y<=height)continue;
      kind=k;height=target.y;
    }
    assert.equal(kind,material,[u,d].join('/'));
    close(height-base,expected,.04);
  }
  for(const d of [.14,2.4,5.6])
    top(3,d,'roofChurchTerra',eave+slope*d);
  top(-1.5,-1,'roofBitumen',3.22);
  top(3.21,12.1,'roofBitumen',3.51);
  top(4,-.36,'roofChurchTerra',3.71);
  hit(1.51,2.1,'sashPane',.145);
  hit(3.29,1.31,'sashPane',.19);
  hit(6.82,2.12,'sashPane',.15);
  hit(1.52,1.28,'plasterClean',0);
  hit(6.82,1.49,'plasterClean',0);
  hit(4.64,2.11,'plasterClean',0);
  hit(5.2,3.1,'plasterClean',0);
  hit(6,3.45,'plasterClean',0);
  hit(5.29,3.61,'anthraciteMetal',-.6);
  assert.ok(grid.contains(x+dx*3+dz,z+dz*3-dx));

  const link=wall(8);
  assert.deepEqual(east.p[3],p[8]);
  for(const [centre,depth] of [[1.13,.21],[2.48,.09]]){
    const support=link.points.filter(([u,v,h])=>Math.abs(u-centre)<.25&&
      h>1.02&&h<2.24&&v<-.8*depth&&v>-.48);
    assert.ok(support.length>=8);
    link.hit(centre,1.59,'sashPane',depth);
    link.hit(centre,.68,'plasterClean',0);
    link.hit(centre,2.52,'plasterClean',0);
  }
  link.hit(1.81,1.59,'plasterClean',0);

  // Measure p[7]–p[1] across the upper part of the shared boundary.
  // Include instanced glass in the ray test so that a pane behind
  // an uncut party wall or inside the annex still fails.
  const panes=glazing.children.find(o=>o.material?.name==='winGlassModern');
  const matrix=new THREE.Matrix4(),geometry=panes.geometry;
  for(let n=0;n<panes.count;n++){
    panes.getMatrixAt(n,matrix);
    const pos=geometry.getAttribute('position'),index=geometry.index;
    for(let k=0;k<index.count;k+=3)triangles.push(['winGlassModern',
      ...[0,1,2].map(j=>new V().fromBufferAttribute(pos,index.getX(k+j)).applyMatrix4(matrix))]);
  }
  const side=wall(7,1);
  for(const [j,centre] of [1.76,5.75,9.74,13.73].entries()){
    for(const [row,y] of [5.50,8.66,11.82].entries()){
      // The cadastral edge diverges from the surveyed wall by 1.8 cm/m.
      const recess=side.points.filter(([u,v,h])=>Math.abs(u-centre)<.86&&
        Math.abs(h-y)<.62&&v<.10-.018*u-.19&&v>-.88);
      if(j===2&&!row){
        assert.ok(recess.length<3);
        side.hit(centre,5.78,'plasterClean',0);
      }else{
        assert.ok(recess.length>=10,[j,row,recess.length]);
        for(const offset of [-.26,.26])side.hit(centre+offset,y,'winGlassModern',.107);
      }
    }
  }
}
console.log('Mlynská 2796: three unequal front windows, two return lights, rising red roof, two separate lower links');
