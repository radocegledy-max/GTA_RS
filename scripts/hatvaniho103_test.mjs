import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Ray,Vector3} from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {fitFronts} from '../src/engine/photoGeometry.js';
import {centreElevation} from '../src/engine/centreFronts.js';
import {squareBays} from '../src/engine/squareMasonry.js';
import {prepareHatvaniho103,hatvanihoLights103} from '../src/engine/hatvaniho103.js';
const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem'));
const atlas=get('rs-scan-facades'),b=models.find(q=>q.i===4572);
const original=structuredClone(b),stale=structuredClone(b);
stale.p[2][1]+=.15;
prepareHatvaniho103([stale]);
assert.ok(!stale.hatvaniho103);
assert.ok(atlas.photoKeys.includes('4572_3'));
useMeasuredHeights(models,get('rs-bu'),atlas.facades,get('rs-height-estimates'));
const scan=fitFronts(models,atlas,()=>{}),base=b.yg+.14;
assert.deepEqual(b.p,original.p);
assert.equal(b.h,10.4);
assert.equal(b.surveyRidge,13.091);
const [x,z]=b.p[3],[a,c]=b.p[4],L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L;
const relative=([u,y,v])=>[(u-x)*dx+(v-z)*dz,y-base,(v-z)*dx-(u-x)*dz];
const ground=t=>dem.surfaceAt(x+t*dx,z+t*dz)-base;
const plan=centreElevation(b,3),bays=squareBays(plan,b.h,L,ground);
assert.equal(bays.length,8);
assert.equal(bays.filter(q=>q.entry).length,2);
assert.equal(bays.filter(q=>q.type==='portal').length,1);
assert.deepEqual(bays.filter(q=>q.floor).map(q=>Math.round((q.l+q.r)*50)),[166,360,561,858]);
const rings=[],panes=[],roof=[],lights=[],all=[];
hatvanihoLights103(b,{addQuad(k,a,c,d,e,u,v,w,t,n){
  if(n[1]>.8)lights.push([a,c,d,e]);
}},base+b.h);
assert.equal(lights.length,15);
buildLoD3Buildings([b],dem,new Proxy({},{get:(_,name)=>({name})}),{
  addPanel(){},
  addQuad(k,a,c,d,e){
    const ps=[a,c,d,e];
    assert.ok(ps.flat().every(Number.isFinite));
    all.push(ps);
    if(k==='sashPane')panes.push(ps.map(relative));
  },
  addTri(k,a,c,d){
    if(k.endsWith(b.r))roof.push([a,c,d]);
  }
},{addPolygon(p){rings.push(p);}},scan);
assert.deepEqual(rings,[b.p]);
assert.equal(panes.length,8);
assert.equal(roof.length,b.roof46.t.length);
assert.ok(Math.abs(Math.max(...roof.flat().map(q=>q[1]))-base-b.surveyRidge)<.00001);
for(const {l,r,b:s,t} of bays){
  const found=panes.filter(q=>Math.abs(q[0][0]-l)<.001 && Math.abs(q[0][1]-s)<.001 &&
    Math.abs(q[2][0]-r)<.001 && Math.abs(q[2][1]-t)<.001 && q[2][2]<-.10);
  assert.equal(found.length,1,'Missing registration at '+l);
}
for(const [i,face] of lights.entries()){
  assert.ok(all.some(q=>q.every((p,j)=>p.every((v,k)=>Math.abs(v-face[j][k])<1e-6))));
  for(const [x,y,z] of face){
    const ray=new Ray(new Vector3(x,y+1,z),new Vector3(0,-1,0));
    const hits=roof.map(q=>ray.intersectTriangle(
      ...q.map(p=>new Vector3(...p)),false,new Vector3())).filter(Boolean);
    assert.ok(hits.some(p=>Math.abs(y-p.y-[.018,.036,.052][i%3])<.001),'Skylight missed roof '+i);
  }
}
console.log('Hatvaniho 584/8: two-storey street elevation, 8 recesses, 5 skylights, original ring.');
if(process.argv.includes('--report'))console.log(JSON.stringify({id:b.i,p:b.p,baseY:base,roof,bays,lights}));
