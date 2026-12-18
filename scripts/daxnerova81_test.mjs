import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),b=models.find(x=>x.i===4731);
const before=structuredClone(b.p),dem=new DemField(read('rimavska-sobota-dem'));
useMeasuredHeights(models,read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates'));
assert.deepEqual(b.p,before);
for(const edge of [20,11]){
  const [ox,oz]=b.p[edge],[a,c]=b.p[edge+1],L=Math.hypot(a-ox,c-oz),dx=(a-ox)/L,dz=(c-oz)/L;
  const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
  const base=b.yg+.14;
  const point=([x,h,z])=>new THREE.Vector3((x-ox)*dx+(z-oz)*dz,h-base,(z-oz)*dx-(x-ox)*dz);
  const surfaces=[];
  function gather(key,vertices,indices){
    const p=vertices.map(point);
    for(let i=0;i<indices.length;i+=3){
      const t=indices.slice(i,i+3).map(j=>p[j]);
      assert.ok(t.every(q=>q.toArray().every(Number.isFinite)));
      surfaces.push([key,new THREE.Triangle(...t)]);
    }
  }
  const builder={addQuad:(key,a,b,c,d)=>gather(key,[a,b,c,d],[0,1,2,0,2,3]),
    addTri:(key,a,b,c)=>gather(key,[a,b,c],[0,1,2]),
    addPanel:(key,p,uv,indices)=>gather(key,p,indices)};
  const outlines=[];
  buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){outlines.push(p);}});
  assert.deepEqual(outlines[0],before);assert.equal(outlines.length,1);
  function front(x,y,from=.92){
   const ray=new THREE.Ray(new THREE.Vector3(x,y,from),new THREE.Vector3(0,0,-1));
   let result=[];
   for(const [key,{a,b,c}] of surfaces){
    const p=ray.intersectTriangle(a,b,c,false,new THREE.Vector3());
    if(p&&p.z>=-1.6)result.push([key,p.z]);
   }
   return result.sort((a,b)=>b[1]-a[1]);
  }
  function expect(x,y,k,d){
    const [mat,z]=front(x,y)[0]??[];
    assert.equal(mat,k,'edge '+edge+' at '+[x,y]);
    assert.ok(Math.abs(z-d)<.002,'depth at '+[edge,x,y]+' measured '+z);
  }
  const glass='winGlassModern',stone='plasterClean';
  if(edge===11){
    for(const x of [5.47,6.94,8.42,9.90,11.38]){
      for(const y of [2.41,3.54,4.76])expect(x,y,glass,-.183);
      for(const y of [2.87,4.31])expect(x,y,stone,-.064);
      for(const y of [1.95,5.27])expect(x,y,stone,.31);
      expect(x+.739,3.61,stone,.009);
    }
    expect(4.44,3.75,stone,.31);
    expect(3.21,3.75,stone,0);
    // Look down from above both roofs. Any residual roof or high wall
    // over the stairs must fail, even if the area sum happens to match.
    function above(u,v,y){
      const ray=new THREE.Ray(new THREE.Vector3(u,24,v),new THREE.Vector3(0,-1,0));
      let highest=-Infinity;
      for(const [,{a,b,c}] of surfaces){
        const q=ray.intersectTriangle(a,b,c,false,new THREE.Vector3());
        if(q)highest=Math.max(highest,q.y);
      }
      assert.ok(Math.abs(highest-y)<.002,'level '+[u,v,y,highest]);
    }
    for(const [v,y]of [[4.98,.32],[4.77,.43],[4.51,.53],[4.21,.64],[2.65,.75],[1.17,.86],
        [.79,.97],[.48,1.08],[.26,1.19]])above(14.03,v,y);
    for(const u of [12.52,15.61])above(u,2.4,1.86);
    above(14.18,-1.23,5.26);
    above(14.18,-7.3,5.26);
    above(9.43,-1.73,7.47);
    above(2.31,-18.95,7.47);
    above(3.31,-21.61,9.74);
    for(const x of [13.16,13.97,14.59,15.22]){
      expect(x,2.17,'shopGlass',-1.321);
      expect(x,3.86,'shopGlass',-1.321);
      expect(x,4.66,stone,0);
    }
  }else{
    for(const x of [2.95,5.32,6.14,7.23,7.99]){
      for(const y of [2.98,3.43])expect(x,y,glass,-.208);
      for(const y of [2.31,3.78])expect(x,y,stone,0);
    }
    for(const x of [1.25,4.41,5.73,6.73,7.62,8.55])expect(x,3.18,stone,0);
    expect(3.13,8.15,glass,-.208);
    expect(5.24,8.15,stone,0);
  }
}
