import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {novaRoof87} from '../src/engine/nova87.js';
import {DemField} from '../src/engine/dem.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const all=read('rs-buildings-3d'),b=all.find(q=>q.i===2652),original=structuredClone(b);
const scan=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const measure=()=>useMeasuredHeights(all,read('rs-bu'),scan.facades,read('rs-height-estimates'));
measure();
assert.equal(b.h,4.34);
assert.ok(Math.abs(b.surveyRidge-8.03233)<.00001);
assert.deepEqual(b.nova87,original.rf.e);
assert.deepEqual(b.p,original.p);
const copy=structuredClone(b);
measure();
assert.deepEqual(b,copy);
assert.equal(novaRoof87({...b,c:'garage'}),false);
assert.equal(novaRoof87({...b,p:b.p.slice(1)}),false);

const [x,z]=b.p[10],[x1,z1]=b.p[0],L=Math.hypot(x1-x,z1-z),dx=(x1-x)/L,dz=(z1-z)/L;
const base=b.yg+.14;
const local=([a,h,c])=>new THREE.Vector3((a-x)*dx+(c-z)*dz,h-base,(c-z)*dx-(a-x)*dz);
const faces=[],polygons=[],roof=[],mast=[];
let antenna=false;
const add=(m,points,indices)=>{
  const vs=points.map(local);
  if(antenna)mast.push(...vs);
  for(let i=0;i<indices.length;i+=3){
    const t=new THREE.Triangle(...indices.slice(i,i+3).map(j=>vs[j]));
    assert.ok(t.getArea()>1e-10,m);
    if(m==='rs_roofSlate')roof.push(t);
    faces.push([m,t]);
  }
};
const builder={
  antennaPass(v){antenna=v;},
  addTri:(m,a,b,c)=>add(m,[a,b,c],[0,1,2]),
  addPanel:(m,p,uv,indices)=>add(m,p,indices),
  addQuad:(m,a,b,c,d)=>add(m,[a,b,c,d],[0,1,2,0,2,3])
};
const mats=new Proxy({},{get:(d,key)=>d[key]??=new THREE.MeshStandardMaterial({name:key})});
buildLoD3Buildings([b],dem,mats,builder,{addPolygon(q){polygons.push(q);}},scan);
assert.deepEqual(polygons,[original.p]);
assert.equal(antenna,false);
assert.ok(Math.abs(Math.max(...mast.map(q=>q.y))-11.27)<.005);
const area=p=>Math.abs(p.reduce((acc,[x,z],i)=>{
  const [a,c]=p[(i+1)%p.length];return acc+x*c-z*a;
},0))*.5;
const net=roof.reduce((sum,{a,b,c})=>sum+area([a,b,c].map(q=>[q.x,q.z])),0);
assert.ok(Math.abs(net-area(original.rf.e))<.0001,'total roof '+net);
function first(origin,dir,all=faces){
  const ray=new THREE.Ray(new THREE.Vector3(...origin),new THREE.Vector3(...dir));
  const hits=[];
  for(const [m,{a,b,c}] of all){
    const q=ray.intersectTriangle(a,b,c,false,new THREE.Vector3());
    if(q)hits.push({m,q,d:q.distanceTo(ray.origin)});
  }
  return hits.sort((a,b)=>a.d-b.d)[0];
}
function above(u,v,h){
  const q=first([u,15,v],[0,-1,0],roof.map(t=>['roof',t]))?.q;
  assert.ok(q&&Math.abs(q.y-h)<.004,'height '+[u,v,h,q?.y]);
}
above(2.57,-.24,6.95);
above(2.57,-2.61,6.95);
above(2.57,-3.38728,7.3498);
above(2.57,-4.75,6.0825);
above(1.82,-.26,6.2);
above(3.32,-.26,6.2);
above(.41,-1.62,5.936);
above(9.045,-1.2,8.032);
above(9.045,6.7,6.992);
above(11.6,4.31,6.18);
above(5.8,4.1,5.5596);
for(const [u,y,key,v]of [[2.56,5.24,'winGlassModern',-.44],[2.56,5.76,'plasterClean',-.18],
    [1.73,5.37,'plasterClean',-.18],[3.57,5.24,'plasterClean',-.18],[2.57,6.39,'plasterClean',-.18]]){
  const hit=first([u,y,1],[0,0,-1]);
  assert.equal(hit?.m,key);
  assert.ok(Math.abs(hit.q.z-v)<.003,'depth '+[u,y,hit.q.z]);
}
console.log({roof:roof.length,area:net,antenna:mast.length/4});
