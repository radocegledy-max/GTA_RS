import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3,Ray} from 'three';
import {prepareCommercial45,renderCommercial45,renderCommercialRoof45} from '../src/engine/commercialSurvey45.js';
const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const b=get('rs-buildings-3d').find(b=>b.i===2792);
const ring=structuredClone(b.p);
prepareCommercial45([b]);
assert.equal(b.h,4.68);
assert.equal(b.surveyRidge,10.04);
const tris=[];
const addTri=(k,a,c,d)=>{
  assert.ok([a,c,d].flat().every(Number.isFinite));
  tris.push([k,...[a,c,d].map(p=>new Vector3(...p))]);
};
const builder={addTri,addQuad(k,a,c,d,e){addTri(k,a,c,d);addTri(k,a,d,e);}};
assert.equal(renderCommercial45(b,1,builder,0),true);
assert.equal(renderCommercialRoof45(b,builder,b.h,b.r),true);
assert.deepEqual(b.p,ring);
const [[x,z],[a,c]]=ring.slice(1,3),length=Math.hypot(a-x,c-z);
const t=new Vector3(a-x,0,c-z).normalize(),n=new Vector3(t.z,0,-t.x);
function first(u,y){
  const at=new Vector3(x,y,z).addScaledVector(t,u).addScaledVector(n,-1);
  const ray=new Ray(at,n),out=new Vector3();
  const hits=[];
  for(const [key,p,q,r] of tris)if(ray.intersectTriangle(p,q,r,false,out))hits.push([out.distanceTo(at)-1,key]);
  return hits.sort(([a],[b])=>a-b)[0];
}
for(const [u,d] of [[2.45,.39],[5.50,.34],[8.48,.31],[11.50,.22],[15.4,.28],[16.9,.34],[18.48,.17]]){
  const [offset,key]=first(u+.18,3.54);
  assert.equal(key,u<13?'sashPane':'winGlassModern');
  assert.ok(Math.abs(offset-d+.012)<.001);
  assert.ok(Math.abs(first(u,2.1)[0])<.001);
}
assert.ok(Math.abs(first(13.8,1.1)[0]-.14)<.001);
for(const u of [2.78,5.75,8.65,11.55,14.46,17.4]){
  const [offset,key]=first(u,6.85);
  assert.equal(key,'winGlassModern');
  assert.ok(offset>5.5&&offset<5.73);
  assert.ok(Math.abs(first(u,7.65)[0]-offset+.218)<.001);
}
assert.ok(Math.abs(length-19.25)<.01);
