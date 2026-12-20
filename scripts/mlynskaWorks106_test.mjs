import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import {Vector3,Ray,MeshStandardMaterial} from 'three';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {worksFace106,works106} from '../src/engine/mlynskaWorks106.js';
import {localFacade47} from '../src/engine/retail47.js';

const read=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const cloud=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const b=read('rs-buildings-3d').find(b=>b.i===2024),before=structuredClone(b.p);
useMeasuredHeights([b],read('rs-bu'),cloud.facades,read('rs-height-estimates'));
assert.ok(works106(b));
assert.ok(!works106({...b,p:b.p.slice(1)}));
assert.ok(!works106({...b,f:b.f.map(()=>1)}));
const base=b.yg+.14,tris=[],mats=new Proxy({},{get:(m,k)=>m[k]??=new MeshStandardMaterial({name:k})});
const V=a=>new Vector3(...a);
const builder={
 addTri(k,a,c,d){assert.ok([a,c,d].flat().every(Number.isFinite));tris.push([V(a),V(c),V(d),k]);},
 addQuad(k,a,c,d,e){this.addTri(k,a,c,d);this.addTri(k,d,e,a);},
 addPanel(k,p,uv,ix){for(let j=0;j<ix.length;j+=3)this.addTri(k,...ix.slice(j,j+3).map(i=>p[i]));}
};
for(const [i,n] of [[5,21],[4,8],[1,14]]){
  assert.ok(worksFace106(b,i,builder,base,dem));
  assert.equal(tris.filter(t=>t[3]==='sashPane').length/2,n);
  tris.length=0;
}
let collisions=0;
buildLoD3Buildings([b],dem,mats,builder,{addPolygon(){collisions++;}},cloud);
assert.equal(collisions,1);
assert.deepEqual(b.p,before);
function nearest(p,d){
  const origin=V(p),ray=new Ray(origin,V(d)),hit=new Vector3();
  let distance=Infinity;
  for(const [a,b,c] of tris)if(ray.intersectTriangle(a,b,c,false,hit))
    distance=Math.min(distance,origin.distanceTo(hit));
  return distance;
}
const f=localFacade47(b,5,builder,base);
for(const [u,v,h] of [[3,4,4.52],[29,7,4.52],[9,17,4.52],[8,5,10.87],[17,11,10.87],[13,7.5,13.43]]){
  const actual=20-nearest(f.p(u,20,-v),[0,-1,0]);
  assert.ok(Math.abs(actual-h)<.001,JSON.stringify({u,v,actual,h}));
}
for(const [i,u,y] of [[1,8.94,9.3],[1,14.95,6],[4,16.17,2.9],[5,11.76,9.1],[5,17.33,6.12],[5,23.89,7.82]]){
  const w=localFacade47(b,i,builder,base);
  const t=nearest(w.p(u,y,1),w.n.map(x=>-x));
  assert.ok(t>1.10&&t<1.20,JSON.stringify({i,u,y,t}));
}
console.log('Mlynská 4, two low roofs, high block and tower, 43 glazed openings, six sight lines and one original collider');
