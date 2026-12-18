import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { DemField } from '../src/engine/dem.js';
import { prepareWestRestaurant, buildWestRestaurant } from '../src/engine/westRestaurant.js';

const read=file=>JSON.parse(readFileSync(new URL('../public/data/'+file+'.json',import.meta.url)));
const dem=new DemField(read('rimavska-sobota-dem'));
const models=read('rs-buildings-3d').filter(b=>[5783,5872,5942].includes(b.i));
const before=structuredClone(models);
prepareWestRestaurant(models);
prepareWestRestaurant(models);
for(const [i,b] of models.entries()) {
  if(b.i!==5942)assert.deepEqual(b,before[i]);
  else for(const k of ['h','calibrated','p','zbgis','yg','y0'])assert.deepEqual(b[k],before[i][k]);
}
const b=models.find(b=>b.i===5942);
assert.equal(b.restaurant,true);
assert.equal(b.c,'commercial');
for(const h of [b.h, 3.2, 8]) {
  const count={};
  let triangles=0,top=-Infinity;
  function verify(key,points,uv,n,rgb){
    assert([...points.flat(),...uv.flat(),...n,...(rgb??[])].every(Number.isFinite));
    const [a,c,d]=points.map(v=>new Vector3(...v));
    const normal=c.sub(a).cross(d.sub(a));
    assert(normal.length()>1e-6);
    assert(normal.normalize().dot(new Vector3(...n))>.999,key+' normal '+JSON.stringify(points));
    for (const [,y] of points)top=Math.max(y,top);
    count[key]=(count[key]??0)+1;
    triangles+=points.length-2;
  }
  buildWestRestaurant({...b,h},{
    addQuad(k,a,b,c,d,u,v,w,q,n,rgb){verify(k,[a,b,c,d],[u,v,w,q],n,rgb);},
    addTri(k,a,b,c,u,v,w,n,rgb){verify(k,[a,b,c],[u,v,w],n,rgb);}
  },dem);
  assert(Math.abs(top-b.yg-.14-h-.42)<1e-6);
  assert.equal(count.shopGlass,6);
  assert.equal(count.roofFlatWhite,b.p.length);
  console.log({h,triangles,top,count});
}
