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
  const count={},bands=[],leaves=[];
  let triangles=0,top=-Infinity;
  function verify(key,points,uv,n,rgb){
    assert([...points.flat(),...uv.flat(),...n,...(rgb??[])].every(Number.isFinite));
    const [x,z]=b.p[3],[xx,zz]=b.p[4],L=Math.hypot(xx-x,zz-z);
    const u=([a,,c])=>((a-x)*(xx-x)+(c-z)*(zz-z))/L;
    if(Math.abs(n[0]+(zz-z)/L)<1e-6&&Math.abs(n[2]-(xx-x)/L)<1e-6){
      const size=[u(points[0]),u(points[1]),...points.slice(1,3).map(p=>(p[1]-b.yg-.14)*5.474/h)];
      if(key==='shopGlass')bands.push(size.map(v=>+v.toFixed(2)));
      if(key==='plasterClean'&&rgb?.[0]===.235)leaves.push(size);
    }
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
  assert.equal(count.shopGlass,8);
  assert.deepEqual(bands,[[4.84,9.64,1.84,2.36],[12.45,15.46,1.84,2.36],
    [4.84,15.46,2.52,4.85],[15.96,18.19,1.82,2.29],[15.96,18.19,4.18,4.84]]);
  assert.equal(leaves.length,3);
  assert(Math.abs(leaves[0][0]-1.724)<.001);
  assert(Math.abs(leaves[2][1]-12.306)<.001);
  assert(leaves[0][3]<2.44 && leaves[2][3]<2.35);
  assert.equal(count.roofFlatWhite,b.p.length);
  console.log({h,triangles,top,count});
}
