import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {preparePlant59,renderPlantFace59,renderPlantRoof59} from '../src/engine/plant59.js';

const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const scan=get('rs-scan-facades'),all=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem'));
const original=new Map(all.map(b=>[b.i,structuredClone(b.p)]));
useMeasuredHeights(all,get('rs-bu'),scan.facades,get('rs-height-estimates'));
const blocks=new Map(all.map(b=>[b.i,b]));
const mats=new Proxy({},{get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;

let total=0;
for(const [id,faces,peak]of [
  [1360,[],9.26],[1796,[[4,1],[6,1],[8,4]],4],[4052,[[18,2]],8.98],
  [4053,[[1,4]],9.27],[4060,[[4,3]],13.89]
]){
  const b=blocks.get(id),base=b.yg+.14,copy=structuredClone(b);
  preparePlant59([b]);assert.deepEqual(b,copy);
  let high=-Infinity,holes=0,polygons=0,direct=true,roofArea=0,lights=0,panels=0;
  const collect=p=>{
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
      if(k==='winGlassModern')lights++;
      if(k==='plasterClean'&&p[8]?.[1]===1&&Math.abs((p[0][1]-p[1][1])-1.32*.93)<.001)panels++;
      collect(p.slice(0,4));
    },addTri(k,...p){collect(p.slice(0,3));},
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
    assert.ok(renderPlantFace59(b,i,builder,base,dem,grid),id+' edge '+i);
    assert.equal(holes,n);
  }
  for(const [i,v]of b.f.entries())if(v&1)assert.equal(renderPlantFace59(b,i,builder,base,dem,grid),false);
  assert.equal(polygons,0);
  const pitch=(...p)=>{collect(p);roofArea+=area(p.map(([x,,z])=>[x,z]));};
  lights=0;
  assert.equal(renderPlantRoof59(b,builder,base+b.h,pitch),id===4060);
  if(id===1360)assert.equal(panels,3);
  if(id===4052)assert.equal(lights,4);
  if(id===4053)assert.equal(lights,7);
  if(id===4060){
    assert.equal(b.h,5.13);
    assert.equal(b.surveyRidge,9.43);
    assert.ok(Math.abs(roofArea-area(b.p))<.001);
  }
  if(id===1360||id===4053||id===4060)assert.ok(Math.abs(high-peak)<.01,id+' peak '+high);
  direct=false;high=-Infinity;holes=polygons=0;
  buildLoD3Buildings([b],dem,mats,builder,grid,scan);
  assert.deepEqual(b.p,original.get(id));
  assert.equal(polygons,1);
  assert.ok(holes>=faces.reduce((s,f)=>s+f[1],0));
  assert.ok(Math.abs(high-peak)<.01,id+' peak '+high);
  total+=faces.reduce((s,f)=>s+f[1],0);
}
console.log({sites:5,holes:total,skyLights:11,panels:3});
