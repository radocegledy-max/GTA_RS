import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {renderSmallRoofs54} from '../src/engine/smallRoofs54.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),b=models.find(x=>x.i===4540);
const before=structuredClone(b.p),dem=new DemField(read('rimavska-sobota-dem'));
useMeasuredHeights(models,read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates'));
assert.deepEqual(b.p,before);
assert.equal(b.h,3.9);
assert.equal(b.surveyRidge,12.2991);
const [ox,oz]=b.p[3],[a,c]=b.p[0],L=Math.hypot(a-ox,c-oz),dx=(a-ox)/L,dz=(c-oz)/L;
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
for(const shift of [0,.83]){
  const base=b.yg+.14+shift;
  const point=([x,h,z])=>new THREE.Vector3((x-ox)*dx+(z-oz)*dz,h-base,(z-oz)*dx-(x-ox)*dz);
  const surfaces=[],panes=[],roof=[];
  function gather(key,vertices,indices){
    const p=vertices.map(point);
    if(key==='winGlassModern'&&p.every(q=>q.y>3.9&&Math.abs(q.z)<.4))panes.push(p);
    if(key.toLowerCase().includes('roof')&&key!=='roofSoffit'&&p.length===3)roof.push(...p);
    for(let i=0;i<indices.length;i+=3){
      const t=indices.slice(i,i+3).map(j=>p[j]);
      assert.ok(t.every(q=>q.toArray().every(Number.isFinite)));
      surfaces.push([key,new THREE.Triangle(...t)]);
    }
  }
  const builder={addQuad:(key,a,b,c,d)=>gather(key,[a,b,c,d],[0,1,2,0,2,3]),
    addTri:(key,a,b,c)=>gather(key,[a,b,c],[0,1,2]),
    addPanel:(key,p,uv,indices)=>gather(key,p,indices)};
  if(shift)assert.ok(renderSmallRoofs54(b,base+b.h,builder,b.r));
  else{
    let footprint=0;
    buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){assert.deepEqual(p,before);footprint++;}});
    assert.equal(footprint,1);
  }
  assert.equal(roof.length,b.roof54.t.length*3);
  assert.ok(Math.abs(Math.max(...roof.map(v=>v.y))-12.2991)<.001);
  assert.equal(panes.length,3);
  function hit(x,y){
    const ray=new THREE.Ray(new THREE.Vector3(x,y,1),new THREE.Vector3(0,0,-1));
    let nearest=-2,key;
    for(const [k,{a,b,c}] of surfaces){
      const p=ray.intersectTriangle(a,b,c,false,new THREE.Vector3());
      if(p&&p.z>nearest){nearest=p.z;key=k;}
    }
    return [key,nearest];
  }
  for(const x of [2.22,4.84,7.50]){
    for(const h of [6.15,6.7,7.4]){
      const [k,v]=hit(x,h);
      assert.equal(k,'winGlassModern');
      assert.ok(Math.abs(v+.218)<.001);
    }
    for(const h of [4.8,5.6,7.85]){
      const [k,v]=hit(x,h);
      assert.equal(k,'plasterClean');
      assert.ok(Math.abs(v)<.001);
    }
    assert.ok(Math.abs(hit(x,4.5)[1]-.092)<.001);
    for(const [h,depth] of [[5.2,.10],[8.25,.21],[8.4,.33],[8.57,.45],[8.66,.5]])
      assert.ok(Math.abs(hit(x,h)[1]-depth)<.001);
  }
  if(!shift){
    for(const [x,radius] of [[2.14,1.06],[4.80,1.07],[7.62,1.28]]){
      for(const u of [-.9,-.6,-.3,0,.3,.6,.9]){
        const middle=4+.49*(1-u*u);
        assert.ok(Math.abs(hit(x+u*radius,middle)[1]-.092)<.001);
        assert.ok(Math.abs(hit(x+u*radius,middle+.2)[1])<.001);
      }
    }
    for(const [x,d] of [[1.63,.43],[2.67,.43],[4.62,.43],[7.85,.46]]){
      const [mat,depth]=hit(x,2.15);
      assert.equal(mat,'sashPane');
      assert.ok(Math.abs(depth+d)<.001);
    }
    for(const x of [3.47,6.17])assert.ok(Math.abs(hit(x,2.15)[1])<.001);
  }
  console.log('I. Hatvaniho 4383/2A',{shift,panes:panes.length,triangles:roof.length/3});
}
