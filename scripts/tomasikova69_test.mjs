import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {renderCentreRoof48} from '../src/engine/centreRoofs48.js';

const read=n=>readFileSync(new URL('../public/'+n,import.meta.url));
const json=n=>JSON.parse(read(n));
const models=json('data/rs-buildings-3d.json');
const b=models.find(q=>q.i===4558),before=structuredClone(b.p);
useMeasuredHeights(models,json('data/rs-bu.json'),json('data/rs-scan-facades.json').facades,
  json('data/rs-height-estimates.json'));
assert.deepEqual(b.p,before);
assert.equal(b.h,3.72);
assert.equal(b.surveyRidge,7.03);
const base=b.yg+.14,[ox,oz]=b.p[2],[a,c]=b.p[3],L=Math.hypot(a-ox,c-oz);
const dx=(a-ox)/L,dz=(c-oz)/L;
const local=([x,y,z])=>new THREE.Vector3((x-ox)*dx+(z-oz)*dz,y-base,(x-ox)*dz-(z-oz)*dx);
const pieces=[],roof=[],foot=[];
function collect(key,q){
  const vertices=q.map(local);
  if(q.length===3&&key===b.r)roof.push(new THREE.Triangle(...vertices));
  if(!vertices.every(p=>p.x>8&&p.x<9.5&&p.z>.45&&p.z<1.6))return;
  if(vertices.every(p=>Math.abs(p.y-4.25)<.001))foot.push(...vertices);
  for(let j=2;j<q.length;j++)pieces.push(new THREE.Triangle(vertices[0],vertices[j-1],vertices[j]));
}
const builder={addQuad:(k,p,q,r,s)=>collect(k,[p,q,r,s]),addTri:(k,p,q,r)=>collect(k,[p,q,r])};
assert.ok(renderCentreRoof48(b,builder,base+b.h,b.r));
assert.equal(pieces.length,36);
assert.ok(roof.length>5);
const meshTop=triangles=>Math.max(...triangles.flatMap(t=>[t.a.y,t.b.y,t.c.y]));
assert.ok(Math.abs(meshTop(roof)-7.03)<.01);
assert.ok(Math.abs(meshTop(pieces)-10.36)<.001);
// The stem must penetrate the sloping roof at all four corners.
assert.equal(foot.length,4);
for(const {x:u,z:v} of foot){
  const ray=new THREE.Ray(new THREE.Vector3(u,11,v),new THREE.Vector3(0,-1,0));
  const cuts=roof.map(t=>ray.intersectTriangle(t.a,t.b,t.c,false,new THREE.Vector3())).filter(Boolean);
  assert.ok(cuts.some(p=>p.y>4.25&&p.y<5.7));
}
const {file,stride,origin,count,step}=json('airborne/index.json');
const data=gunzipSync(read('airborne/'+file));
assert.equal(data.length,count*stride);
const errors=[],target=new THREE.Vector3();
let top=0,side=0;
for(let i=0;i<data.length;i+=stride){
  const x=origin[0]+step*data.readUInt16LE(i);
  if(x < -410||x > -399)continue;
  const z=origin[2]+step*data.readUInt16LE(i+4);
  if(z < -182||z > -170)continue;
  const p=local([x,origin[1]+step*data.readUInt16LE(i+2),z]);
  // Fixed strip inside the lower parcel, clear of the eave bearing line.
  if(p.x<7.5||p.x>9.7||p.z<.61||p.z>1.75||p.y<5.85)continue;
  if(p.y>10.2)top++;
  else side++;
  errors.push(Math.min(...pieces.map(t=>t.closestPointToPoint(p,target).distanceTo(p))));
}
errors.sort((a,b)=>a-b);
const median=errors[errors.length>>1],p95=errors[Math.floor(.95*errors.length)];
console.log('Tomášikova 391/4',{top,side,median,p95,max:errors.at(-1)});
assert.equal(top,14);
assert.equal(side,16);
assert.ok(median<.06&&p95<.15);
