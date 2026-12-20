import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3,Ray} from 'three';
import {prepareCommercial45} from '../src/engine/commercialSurvey45.js';
import {service2792} from '../src/engine/service2792.js';
const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const b=get('rs-buildings-3d').find(b=>b.i===2792),ring=structuredClone(b.p);
prepareCommercial45([b]);
const tris=[],colliders=[];
function addTri(k,...args){
  const vertices=args.slice(0,3).map(p=>new Vector3(...p));
  assert.ok(vertices.every(p=>p.toArray().every(Number.isFinite)));
  tris.push([k,...vertices]);
}
const builder={addTri,addQuad(k,a,c,d,e){addTri(k,a,c,d);addTri(k,a,d,e);}};
assert.equal(service2792(b,builder,{addPolygon(p){colliders.push(p);}}),true);
assert.deepEqual(ring,b.p);
assert.equal(colliders.length,1);
const [x,z]=b.p[3],[a,c]=b.p[4];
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
for(const [u,d] of [[2.78,.66],[7.23,.68],[11.67,.70],[17.92,.69]]){
  assert.ok(Math.abs(first(at(u,1,2.4),n.clone().negate())[0]-1-d)<.001);
  assert.ok(within(u,-1));
}
for(const [u,d] of [[2.92,.16],[7.30,.20],[11.86,.23]]){
  const [offset,key]=first(at(u,1,6.6),n.clone().negate());
  assert.equal(key,'winGlassModern');
  assert.ok(Math.abs(offset-1-d+.006)<.001);
}
for(let u=14.10;u<19.76;u+=.28)for(let v=-18.7;v<-.28;v+=.38){
  const expected=u<15.46||v>=-13.84;
  assert.equal(within(u,v),expected);
  const hit=first(at(u,v,12),new Vector3(0,-1,0),true);
  assert.equal(Boolean(hit),expected);
  if(!hit)continue;
  const h=12-hit[0];
  if(u>15.46)assert.ok(h>=4.68&&h<=6.33);
  else assert.ok(h>8.3&&h<8.9);
}
