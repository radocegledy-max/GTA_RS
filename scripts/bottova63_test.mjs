import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial} from 'three';
import {houseSections63,bottovaDetails63} from '../src/engine/bottova63.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
const b=models.find(q=>q.i===2141),base=b.yg+.14,p=structuredClone(b.p);
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
assert.deepEqual(p,b.p);
const s=houseSections63[2141],v=s.v.map(([x,z,y])=>[x,base+y,z]);
assert.ok(s.bottova63&&s.cells===8776&&s.after<.31*s.before);
assert.deepEqual(s.runs,[15,16]);
assert.equal(s.crest,9.98);
const roof=[],windows=[],cap=[],triangles=[];
const builder={
  addPanel(){},
  addTri(k,a,c,d){
    const pts=[a,c,d];
    assert.ok(pts.flat().every(Number.isFinite));
    if(/^(rs_)?roof/.test(k))roof.push(pts);
    if(k==='plasterClean'&&Math.max(...pts.map(q=>q[1]-base))>7.70)triangles.push(pts);
  },
  addQuad(k,a,c,d,e){
    const pts=[a,c,d,e];
    assert.ok(pts.flat().every(Number.isFinite));
    if(k==='winGlassModern'&&a[1]-base>6.70)windows.push(pts);
    if(k==='plasterClean'&&pts.every(q=>Math.abs(q[1]-base-10.82)<1e-5))cap.push(pts);
  }
};
for(const edited of [{i:2142},{h:b.h+.2},{p:p.map(([x,z])=>[x+.2,z])}]){
  bottovaDetails63({...b,...edited},builder,base,v,[]);
}
assert.equal(windows.length+cap.length+triangles.length,0);
const rings=[];
buildLoD3Buildings([b],dem,mats,builder,{addPolygon(q){rings.push(q);}});
assert.equal(rings.length,1);
assert.deepEqual(rings[0],p);
assert.equal(roof.length,s.t.length);
assert.equal(cap.length,1);
assert.equal(windows.length,3);
assert.equal(triangles.length,2);
for(const [i,pts] of windows.entries()){
  const [x,,z]=v[11+i],[a,,c]=v[12+i],L=Math.hypot(a-x,c-z);
  for(const [u,h,d] of pts){
    const t=((u-x)*(a-x)+(d-z)*(c-z))/L;
    assert.ok(.1<t&&t<L-.1&&h>base+6.8&&h<base+7.5);
    assert.ok(Math.abs(((d-z)*(a-x)-(u-x)*(c-z))/L+.077)<.00001);
  }
}
const area=ring=>Math.abs(ring.reduce((r,[x,z],i)=>{
  const [a,c]=ring[(i+1)%ring.length];return r+x*c-a*z;
},0))*.5;
const total=roof.reduce((r,tri)=>r+area(tri.map(([x,,z])=>[x,z])),0);
assert.ok(Math.abs(total-area(p))<.0001);
assert.ok(Math.abs(Math.max(...roof.flat().map(q=>q[1]))-base-s.crest)<.00001);
console.log({roof:roof.length,windows:windows.length,area:total,samples:s.cells,before:s.before,after:s.after});
