import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3,Ray} from 'three';
import {prepareCommercial45} from '../src/engine/commercialSurvey45.js';
import {workshop2780} from '../src/engine/workshop2780.js';
const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const b=get('rs-buildings-3d').find(b=>b.i===2780),ring=structuredClone(b.p);
prepareCommercial45([b]);
const tris=[],colliders=[];
function addTri(k,...args){
  const vertices=args.slice(0,3).map(p=>new Vector3(...p));
  assert.ok(vertices.every(p=>p.toArray().every(Number.isFinite)));
  tris.push([k,...vertices]);
}
const builder={addTri,addQuad(k,a,c,d,e){addTri(k,a,c,d);addTri(k,a,d,e);}};
assert.equal(workshop2780(b,builder,{addPolygon(p){colliders.push(p);}}),true);
assert.deepEqual(ring,b.p);
assert.equal(colliders.length,1);
const [x,z]=b.p[0],[a,c]=b.p[1];
const t=new Vector3(a-x,0,c-z).normalize(),n=new Vector3(-t.z,0,t.x);
const at=(u,v,y)=>new Vector3(x,b.yg+.14+y,z).addScaledVector(t,u).addScaledVector(n,v);
function first(at,dir,roof=false){
  const ray=new Ray(at,dir),out=new Vector3(),hits=[];
  for(const [k,p,q,r] of tris){
    if(roof&&k!==b.r)continue;
    if(ray.intersectTriangle(p,q,r,false,out))hits.push([out.distanceTo(at),k]);
  }
  return hits.sort(([a],[b])=>a-b)[0];
}
function within(u,v){
  const {x,z}=at(u,v,0),ring=colliders[0];
  return ring.reduce((inside,[a,b],i)=>{
    const [c,d]=ring[(i+1)%ring.length];
    return (b>z)!==(d>z)&&x<a+(z-b)*(c-a)/(d-b)?!inside:inside;
  },false);
}
for(const [u,d] of [[2.88,.16],[4.29,.18],[6.44,.70],[10.74,.71],[14.94,.72],[19.52,.71],[23.93,.70]]){
  assert.ok(Math.abs(first(at(u,1,2.4),n.clone().negate())[0]-1-d)<.001);
  assert.ok(within(u,-1));
}
const roof=(u,v)=>first(at(u,v,10),new Vector3(0,-1,0),true);
for(const [u,v,h] of [[2,-4.7,5.47],[12,-9.5,7.04],[23,-9.5,7.04],[6,-14.255,6.13],[9,-18.8,5.236]]){
  const hit=roof(u,v);
  assert.ok(within(u,v));
  assert.ok(Math.abs(10-hit[0]-h)<.003);
}
for(let u=1.5;u<27;u+=.34)for(let v=-19.32;v<-10;v+=.38){
  if(u<3.86&&Math.abs(v+13.96)<.05)continue;
  const expected=u<3.86?v>=-13.96:u<=16.2&&v>=-18.88;
  assert.equal(within(u,v),expected);
  assert.equal(Boolean(roof(u,v)),expected);
}
