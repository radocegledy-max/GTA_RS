import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {renderPlantFace58b,renderPlantRoof58b} from '../src/engine/plant58b.js';

const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const scan=get('rs-scan-facades'),all=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem'));
const original=new Map(all.map(b=>[b.i,structuredClone(b.p)]));
useMeasuredHeights(all,get('rs-bu'),scan.facades,get('rs-height-estimates'));
const blocks=new Map(all.map(b=>[b.i,b]));
const mats=new Proxy({},{get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;

for(const [id,faces]of [
  [859,[[6,3],[7,48]]],[939,[[11,1],[13,3]]],[1608,[[2,2],[4,3],[6,3]]],
  [1797,[[0,10],[1,0],[4,0]]],[4372,[[2,3],[3,0]]]
]){
  const b=blocks.get(id),base=b.yg+.14;
  let high=-Infinity,holes=0,polygons=0,direct=true;
  const collect=p=>{
    assert.ok(p.flat().every(Number.isFinite));
    high=Math.max(high,...p.map(q=>q[1]-base));
    if(direct&&p.length<=4){
      const [x,y,z]=p.map(q=>new THREE.Vector3(...q));
      assert.ok(y.sub(x).cross(z.sub(x)).length()>1e-8,'degenerate '+id);
    }
  };
  const grid={addPolygon(p){
    if(polygons>0||direct)assert.ok(Math.abs(area(p)-20.04*3.19)<.002);
    polygons++;
  }};
  const builder={addQuad(k,...p){collect(p.slice(0,4));},addTri(k,...p){collect(p.slice(0,3));},
    addPanel(k,p,uv,idx){
      holes+=(p.length-4)/4;
      if(direct){
        const q=p.map(([x,y,z])=>[Math.hypot(x-p[0][0],z-p[0][2]),y]);
        let net=area(q.slice(0,4)),actual=0;
        for(let i=4;i<q.length;i+=4)net-=area(q.slice(i,i+4));
        for(let i=0;i<idx.length;i+=3)actual+=area(idx.slice(i,i+3).map(j=>q[j]));
        assert.ok(Math.abs(net-actual)<.0001);
      }
      collect(p);
    }};
  for(const [i,n]of faces){
    holes=0;
    assert.ok(renderPlantFace58b(b,i,builder,base,dem,grid),id+' edge '+i);
    assert.equal(holes,n);
  }
  for(const [i,v]of b.f.entries())if(v&1)assert.equal(renderPlantFace58b(b,i,builder,base,dem,grid),false);
  assert.equal(polygons,id===1797?1:0);
  renderPlantRoof58b(b,builder,base+b.h);
  if(id===939)assert.ok(Math.abs(high-12.11)<.01);
  direct=false;high=-Infinity;holes=polygons=0;
  buildLoD3Buildings([b],dem,mats,builder,grid,scan);
  assert.deepEqual(b.p,original.get(id));
  assert.equal(polygons,id===1797?2:1);
  assert.ok(holes>=faces.reduce((s,f)=>s+f[1],0));
  if(id===939)assert.ok(Math.abs(high-12.11)<.01);
}
console.log('Five more sites verified, including gym wing collision and 76 apertures.');
