import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),b=models.find(x=>x.i===3102);
const before=structuredClone(b.p),dem=new DemField(read('rimavska-sobota-dem'));
useMeasuredHeights(models,read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates'));
assert.deepEqual(b.p,before);
assert.equal(b.h,6.58);
for(const [edge,xs,w,recess] of [
  [1,[2.69,7.43,12.16],2.58,.246],[2,[2.64],2.18,.16],
  [3,[2.79,6.45,10.17,13.85,17.57],1.91,.255]
]){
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
  assert.deepEqual(outlines[0],before);assert.equal(outlines.length,2);
  function front(x,y,from=.92){
   const ray=new THREE.Ray(new THREE.Vector3(x,y,from),new THREE.Vector3(0,0,-1));
   let result=[];
   for(const [key,{a,b,c}] of surfaces){
    const p=ray.intersectTriangle(a,b,c,false,new THREE.Vector3());
    if(p&&p.z>=-1.6)result.push([key,p.z]);
   }
   return result.sort((a,b)=>b[1]-a[1]);
  }
  function expect(x,y,key,depth){
    const [k,v]=front(x,y)[0]??[];
    assert.equal(k,key,'wall '+edge+' at '+[x,y]);
    assert.ok(Math.abs(v-depth)<.002,'depth '+[x,y,v]);
  }
  for(const x of xs){
    for(const s of [-1,1]){
      expect(x+s*(w/2-.13),4.61,'sashPane',-recess);
      expect(x+s*(w/2+.11),4.61,'plasterClean',0);
    }
    expect(x+.117,3.072,'plasterClean',-recess+.097);
    expect(x+.117,4.97,'plasterClean',0);
    if(edge!==1||x<10)expect(x+.117,1.08,'sashPane',-recess);
  }
  if(edge===1){
    for(const x of [9.44,11.23,13.25])expect(x,.956,'plasterClean',.741);
    expect(10.61,2.01,'plasterClean',.796);
  }
  if(edge===2)for(const x of [1.73,3.48])expect(x,1.4,'plasterClean',-.148);
}
