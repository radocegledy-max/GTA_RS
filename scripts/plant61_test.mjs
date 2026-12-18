import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {addSobotka} from '../src/engine/sobotka.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {renderPlantFace61,renderPlantRoof61} from '../src/engine/plant61.js';

const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const scan=get('rs-scan-facades'),all=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem'));
addSobotka(all,[],dem);
const original=new Map(all.map(b=>[b.i,structuredClone(b.p)]));
useMeasuredHeights(all,get('rs-bu'),scan.facades,get('rs-height-estimates'));
const blocks=new Map(all.map(b=>[b.i,b]));
const mats=new Proxy({},{get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;

let total=0;
for(const [id,faces,peak]of [
  [561,[[0,0],[1,0],[2,0],[3,0],[7,0]],7.94],
  [6353,[[0,0],[1,0],[9,1],[10,0],[11,1]],5.82],
  [2872,[[2,0]],3.69]
]){
  const b=blocks.get(id),base=b.yg+.14,copy=structuredClone(b);

  const geometry=[];
  let high=-Infinity,holes=0,polygons=0,direct=true,roofArea=0;
  const planes=new Map();
  const collect=p=>{
    geometry.push(p);
    assert.ok(p.flat().every(Number.isFinite));
    high=Math.max(high,...p.map(q=>q[1]-base));
    if(direct&&p.length<=4){
      const [x,y,z]=p.map(q=>new THREE.Vector3(...q));
      assert.ok(y.sub(x).cross(z.sub(x)).length()>1e-8,'degenerate '+id);
    }
  };
  const grid={addPolygon(p){
    assert.ok(Math.abs(area(p)-area(original.get(id)))<.002);
    polygons++;
  }};
  const builder={addQuad(k,...p){
      collect(p.slice(0,4));
      if(k.toLowerCase().includes('roof')&&k!=='roofSoffit'){
        const m=+(Math.max(...p.slice(0,4).map(v=>v[1]))-base).toFixed(2);
        const size=area(p.slice(0,4).map(([x,,z])=>[x,z]));
        planes.set(m,(planes.get(m)??0)+size);
        roofArea+=size;
      }
    },addTri(k,...p){
      const tri=p.slice(0,3);
      collect(tri);
      if(k.toLowerCase().includes('roof')&&k!=='roofSoffit'){
        const m=+(Math.max(...tri.map(v=>v[1]))-base).toFixed(2);
        const size=area(tri.map(([x,,z])=>[x,z]));
        planes.set(m,(planes.get(m)??0)+size);
        roofArea+=size;
      }
    },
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
    geometry.length=0;
    holes=0;
    assert.ok(renderPlantFace61(b,i,builder,base,dem,grid),id+' edge '+i);
    assert.equal(holes,n);
    if(n===1){
      const [a,c]=geometry.find(p=>p.length===8).slice(4,7).filter((_,j)=>j!==1);
      const width=Math.hypot(a[0]-c[0],a[2]-c[2]);
      assert.ok(Math.abs(width-(i===9?3.63:2.34))<.001);
      assert.ok(Math.abs(c[1]-base-3.72)<.001);
    }
    if(id===561&&i===7)assert.ok(geometry.length>80);
    if(id===2872)assert.ok(geometry.length>40);
  }
  for(const [i,v]of b.f.entries())if(v&1)assert.equal(renderPlantFace61(b,i,builder,base,dem,grid),false);
  assert.equal(polygons,0);
  assert.equal(renderPlantRoof61(b,builder,base+b.h),id===561);
  if(id===561)assert.ok(Math.abs(high-peak)<.01,id+' peak '+high);
  if(id===561)assert.ok(Math.abs(roofArea-area(b.p))<.003,id+' roof '+roofArea+' / '+area(b.p));
  geometry.length=0;
  direct=false;high=-Infinity;holes=polygons=roofArea=0;planes.clear();
  buildLoD3Buildings([b],dem,mats,builder,grid,scan);
  assert.deepEqual(b.p,original.get(id));
  assert.equal(polygons,1);
  assert.ok(holes>=faces.reduce((s,f)=>s+f[1],0));
  assert.ok(Math.abs(high-peak)<.01,id+' renderer peak '+high);
  assert.ok(Math.abs(roofArea-area(b.p))<.003,id+' rendered roof '+roofArea+' / '+area(b.p));
  const expected={
    561:[[4.56,409.314],[3.92,89.016]],
    6353:[[5.82,702.236],[5.54,63.279]],
    2872:[[3.69,282.605]]
  }[id];
  assert.equal(planes.size,expected.length);
  for(const [height,size]of expected)
    assert.ok(Math.abs(planes.get(height)-size)<.002,id+' deck at '+height);
  if(id===561){
    for(const peak of [7.64,7.94])
      assert.ok(geometry.some(poly=>poly.every(p=>Math.abs(p[1]-base-peak)<.001)));
    assert.equal(renderPlantFace61(b,9,builder,base,dem),false);
  }
  assert.deepEqual(b,copy);
  const mismatch={...b,p:b.p.slice(1)};
  assert.equal(renderPlantFace61(mismatch,0,builder,base,dem),false);
  assert.equal(renderPlantRoof61(mismatch,builder,base+b.h),false);

  total+=faces.reduce((s,f)=>s+f[1],0);
}
console.log({sites:3,holes:total});
