import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {SpatialCollisionGrid, BucketBuilder} from '../src/engine/city.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {civicOpening56} from '../src/engine/civicPassage56.js';
import {renderCivicHip56} from '../src/engine/civicEnds56.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
const survey=read('rs-scan-facades');
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const original=new Map(models.map(b=>[b.i,structuredClone(b.p)]));
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
const near=(x,z,label)=>assert.ok(Math.abs(x-z)<.00001,label+' '+x+' vs '+z);
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
const V=THREE.Vector3;
for(const id of [2774,2876,1628,2528,2529,5138]){
  const b=models.find(q=>q.i===id),base=b.yg+.14,before=structuredClone(b);
  const grid=new SpatialCollisionGrid(),bucket=new BucketBuilder();
  buildLoD3Buildings([b],dem,mats,bucket,grid,survey);
  assert.deepEqual(b,before);
  assert.deepEqual(b.p,original.get(id));
  const frame=i=>{
    const [x,z]=b.p[i],[a,c]=b.p[(i+1)%b.p.length],len=Math.hypot(a-x,c-z);
    const dx=(a-x)/len,dz=(c-z)/len;
    return {
      point:(u,y,v)=>new V(x+dx*u-dz*v,y+base,z+dz*u+dx*v),
      uv:p=>[(p.x-x)*dx+(p.z-z)*dz,p.y-base,(p.z-z)*dx-(p.x-x)*dz],
      inward:new V(dz,0,-dx)
    };
  };
  const triangles=[];
  for(const [key,q] of bucket.buckets){
    assert.ok(q.pos.every(Number.isFinite),id);
    for(let i=0;i<q.idx.length;i+=3)triangles.push({
      key,p:[0,1,2].map(j=>new V().fromArray(q.pos,3*q.idx[i+j]))
    });
  }
  const inRange=(i,key,filter)=>triangles.filter(t=>t.key===key&&
    t.p.every(p=>filter(...frame(i).uv(p))));
  if(id===2774){
    const {point,inward}=frame(12);
    assert.deepEqual(civicOpening56(b,12),[21.13,25.58,4.2]);
    assert.deepEqual(civicOpening56(b,6),[0,4.46,4.2]);
    assert.equal(civicOpening56({...b,h:2.7},12),null);
    assert.equal(grid.ceilings.length,1);
    near(grid.ceilingAlong(point(23.4,1,1),point(23.4,1,-9)),base+4.2,id);
    // Drive the centreline through the rendered building in both directions.
    // Probe both side walls separately so a disabled collider cannot pass.
    for(const dir of [-1,1])for(let n=0;n<40;n++){
      const d=dir===1 ? 1-n*.25 : -9+n*.25;
      const probe=point(23.35,1,d);
      assert.equal(grid.contains(probe.x,probe.z),false);
      assert.equal(grid.resolve(probe,1.18).hit,false);
    }
    for(const u of [20.8,25.89]){
      const {x,z}=point(u,1,-4);
      assert.ok(grid.contains(x,z));
      assert.ok(grid.resolve(point(u<21?21.35:25.24,1,-4),.84).hit);
    }
    for(const u of [21.37,23.35,25.28])for(const y of [.61,1.63,3.98,4.51]){
      const ray=new THREE.Ray(point(u,y,.72),inward);
      const blocked=triangles.some(({p})=>{
        const hit=ray.intersectTriangle(...p,false,new V());
        return hit&&ray.origin.distanceTo(hit)<8.88;
      });
      assert.equal(blocked,y>4.2,'physical opening at '+u+','+y);
    }
  }
  if(id===2876){
    const vents=inRange(0,'sashPane',(_,y)=>y>1.819&&y<2.081);
    assert.equal(inRange(0,'sashPane',(_,y)=>y<1.6).length,0);
    assert.equal(vents.length,20);
    const wide=inRange(0,'sashPane',(_,y)=>y>3);
    assert.equal(wide.length,22);
  }
  if(id===2529){
    for(const [i,d] of [[5,.94],[9,.83]]){
      const cover=inRange(i,'plasterClean',(_,h,v)=>h>=2.24&&h<=2.38&&v>=d-.005);
      assert.ok(cover.length>=2,'hood '+i);
    }
  }
  if(id===2528)assert.equal(inRange(9,'shopGlass',(_,y)=>y<2.44).length,2);
  if(id===1628){
    for(const i of [0,8]){
      const grilles=inRange(i,'plasterClean',(u,h,d)=>u>7.5&&u<8.74&&h>4&&h<4.96&&d>.04);
      assert.equal(grilles.length,14);
    }
  }
  if(id===5138){
    for(const delta of [0,.5]){
      let high=-Infinity,covered=0,lights=0;
      const pitch=(...p)=>{
        high=Math.max(high,...p.map(q=>q[1]));
        covered+=area(p.map(([x,,z])=>[x,z]));
      };
      assert.ok(renderCivicHip56(b,{addQuad(k,...p){
        if(k==='winGlassModern')lights++;
        assert.ok(p.flat().every(Number.isFinite));
      }},base+b.h+delta,pitch));
      assert.equal(lights,18);
      near(covered,area(b.p),id);
      near(high-base,10.96+delta,id);
    }
    near(Math.max(...triangles.flatMap(t=>t.p.map(q=>q.y)))-base,10.96,id);
    assert.equal(inRange(1,'winGlassModern',(_,y,d)=>d>-.17&&d<-.13).length,12);
    assert.equal(inRange(3,'winGlassModern',(_,y,d)=>y>7.72&&d>-.17&&d<-.13).length,4);
    assert.equal(inRange(3,'winGlassModern',(_,y,d)=>y<6&&d>-.18&&d<-.11).length,10);
  }
}
console.log('Verified 6 buildings, both tunnel mouths, wall collision, canopy depths, glazing and half-hip roof area.');
