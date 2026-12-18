import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const all=read('rs-buildings-3d'),b=all.find(q=>q.i===2788),p=structuredClone(b.p);
const scan=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const measure=()=>useMeasuredHeights(all,read('rs-bu'),scan.facades,read('rs-height-estimates'));
measure();
assert.equal(b.c,'retail');
assert.equal(b.r,'roofStanding85');
assert.equal(b.h,4.5);
assert.equal(b.surveyRidge,8.502);
assert.deepEqual(p,b.p);

const [x,z]=p[3],[x1,z1]=p[4],L=Math.hypot(x1-x,z1-z),dx=(x1-x)/L,dz=(z1-z)/L;
const base=b.yg+.14;
const local=([a,h,c])=>new THREE.Vector3((a-x)*dx+(c-z)*dz,h-base,(c-z)*dx-(a-x)*dz);
const faces=[],logo=[],polygons=[];
const add=(m,points,indices)=>{
  const vs=points.map(local);
  for(let i=0;i<indices.length;i+=3){
    const t=new THREE.Triangle(...indices.slice(i,i+3).map(j=>vs[j]));
    assert.ok(t.getArea()>1e-10,m);
    faces.push([m,t]);
  }
};
const builder={
  addTri:(m,a,b,c)=>add(m,[a,b,c],[0,1,2]),
  addPanel:(m,p,uv,indices)=>add(m,p,indices),
  addQuad(m,a,b,c,d,...uv){
    if(m==='skolskaMark85')logo.push(...uv.slice(0,4));
    add(m,[a,b,c,d],[0,1,2,0,2,3]);
  }
};
const mats=new Proxy({skolskaMark85:{map:true}},{get:(d,key)=>d[key]??=new THREE.MeshStandardMaterial({name:key})});
buildLoD3Buildings([b],dem,mats,builder,{addPolygon(q){polygons.push(q);}},scan);
assert.deepEqual(polygons,[p]);
assert.equal(logo.length,4);
for(const [u,v]of logo)assert.ok(u*455>=63.9&&u*455<=231.1&&(1-v)*290>=136.9&&(1-v)*290<=186.1);
function first(origin,dir,all=faces){
  const ray=new THREE.Ray(new THREE.Vector3(...origin),new THREE.Vector3(...dir));
  const hits=[];
  for(const [m,{a,b,c}] of all){
    const q=ray.intersectTriangle(a,b,c,false,new THREE.Vector3());
    if(q)hits.push({m,q,d:q.distanceTo(ray.origin)});
  }
  return hits.sort((a,b)=>a.d-b.d)[0];
}
function front(u,h,key,v){
  const hit=first([u,h,1],[0,0,-1]);
  assert.equal(hit?.m,key,'material '+[u,h]);
  assert.ok(Math.abs(hit.q.z-v)<.025,'depth '+[u,h,hit.q.z]);
}
front(2.07,3.98,'skolskaMark85',.133);
front(1.18,2.4,'plasterClean',-.146);
front(3.13,2.4,'shopGlass',-.149);
front(4.31,2.4,'plasterClean',-.146);
front(6.76,2.4,'winGlassModern',-.149);
front(9.26,2.3,'plasterClean',-1.77);
front(9.26,1.22,'plasterClean',-.22);
front(9.26,3.53,'plasterClean',-.06);
for(const [u,v]of [[3.9,-4.73],[5.12,-6.9],[1.23,-4.81],[5.6,-1.3],[6.68,-2.16],
  [5.06,-11.67],[9.67,-4.19],[8.02,-4.51],[6.86,-2.71],[9.47,-2.05]]){
  const h=4.5+.725*Math.min(u+.4,10.64-u,v+12.42,Math.max(-1.38-v,Math.min(.4-v,8.2-u)));
  const hit=first([u,15,v],[0,-1,0]);
  const slope=first([u,15,v],[0,-1,0],faces.filter(([k])=>k==='rs_roofStanding85'));
  assert.ok(Math.abs(slope.q.y-h)<.001,'roof '+[u,v,slope.q.y,h]);
  assert.ok(hit.q.y-h<.028,'seam '+[u,v,hit.q.y,h]);
}
console.log({storefront:4,recess:1,hips:2,triangles:faces.length});
