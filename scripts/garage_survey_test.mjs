import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3} from 'three';
import earcut,{deviation} from 'earcut';
import {DemField} from '../src/engine/dem.js';
import {rebaseGarageZone} from '../src/engine/garageGrade.js';
import {applyGarageSurvey,renderGarageSurvey} from '../src/engine/garageSurvey.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const dem=new DemField(read('rimavska-sobota-dem'));
const models=read('rs-buildings-3d');
const footprints=new Map(models.map(b=>[b.i,JSON.stringify(b.p)]));
rebaseGarageZone(models,dem);
applyGarageSurvey(models);
const selected=models.filter(b=>b.estimate?.source==='scan');
const state=JSON.stringify(selected);
applyGarageSurvey(selected);
assert.equal(JSON.stringify(selected),state);
const court=models.filter(b=>b.garageSlope);
assert.equal(court.length,77);
let triangles=0;
for(const b of selected){
  assert.equal(footprints.get(b.i),JSON.stringify(b.p));
  assert(b.h>1.8 && b.h<7,b.i+' wall height');
  if(b.rf.m==='mansard'){
    const ring=b.rf.k[0][0];
    const xy=[...b.p,...ring].flat(),holes=[b.p.length];
    const tris=earcut(xy,holes);
    assert(deviation(xy,holes,2,tris)<1e-8,b.i+' invalid pitch');
    assert(Math.abs(b.h+b.rise-b.surveyRidge)<1e-6);
  }
  if(!b.garageSlope)continue;
  const i=b.garageEntry;
  const [x,z]=b.p[i],[u,v]=b.p[(i+1)%b.p.length];
  const ground=dem.surfaceAt((x+u)/2,(z+v)/2);
  assert.equal(b.f[i],2);
  assert(Math.hypot(u-x,v-z)>2.35);
  const eave=b.yg+.14+b.h;
  assert(eave-ground>2.12 && eave-ground<3.12,b.i+' accessible gate');
  const heights=[];
  function face(p,uv,n) {
    assert([...p.flat(),...uv.flat(),...n].every(Number.isFinite));
    const [a,c,d]=p.map(v=>new Vector3(...v));
    assert(c.sub(a).cross(d.sub(a)).dot(new Vector3(...n))>1e-7,b.i+' winding');
    heights.push(...p.map(v=>v[1]));
  }
  assert(renderGarageSurvey(b,eave,{
    addTri(k,a,b,c,u,v,w,n){face([a,b,c],[u,v,w],n);triangles++;},
    addQuad(k,a,b,c,d,u,v,w,q,n){face([a,b,c,d],[u,v,w,q],n);}
  },'roofBitumen',null));
  assert(Math.abs(Math.max(...heights)-2.37)<1e-6);
  assert(Math.abs(Math.min(...heights)-.65)<1e-6);
}
console.log({garageUnits:court.length,roofTriangles:triangles,otherProfiles:selected.length-court.length});
