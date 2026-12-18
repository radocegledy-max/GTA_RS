import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {preparePlant60,renderPlantFace60,renderPlantRoof60} from '../src/engine/plant60.js';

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
  [1736,[],15.99],[4502,[],7.74],[5120,[[0,7]],8.36],[5412,[[0,2]],7.62]
]){
  const b=blocks.get(id),base=b.yg+.14,copy=structuredClone(b);
  preparePlant60([b]);assert.deepEqual(b,copy);
  let high=-Infinity,holes=0,polygons=0,direct=true,roofArea=0;
  const planes=new Map();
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
      collect(p.slice(0,4));
    },addTri(k,...p){
      const tri=p.slice(0,3);
      collect(tri);
      if(k.includes('roof')&&k!=='roofSoffit'){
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
    holes=0;
    assert.ok(renderPlantFace60(b,i,builder,base,dem,grid),id+' edge '+i);
    assert.equal(holes,n);
  }
  for(const [i,v]of b.f.entries())if(v&1)assert.equal(renderPlantFace60(b,i,builder,base,dem,grid),false);
  assert.equal(polygons,0);
  const pitch=(...p)=>builder.addTri(b.r,...p);
  assert.equal(renderPlantRoof60(b,builder,base+b.h,pitch),id!==4502);
  assert.ok(Math.abs(high-peak)<.01,id+' peak '+high);
  if(id!==4502)assert.ok(Math.abs(roofArea-area(b.p))<.003,id+' roof '+roofArea+' / '+area(b.p));
  direct=false;high=-Infinity;holes=polygons=roofArea=0;planes.clear();
  buildLoD3Buildings([b],dem,mats,builder,grid,scan);
  assert.deepEqual(b.p,original.get(id));
  assert.equal(polygons,1);
  assert.ok(holes>=faces.reduce((s,f)=>s+f[1],0));
  assert.ok(Math.abs(high-peak)<.01,id+' renderer peak '+high);
  assert.ok(Math.abs(roofArea-area(b.p))<.003,id+' rendered roof '+roofArea+' / '+area(b.p));
  // Compare both parts of each roof. An all-high or all-low cap could
  // otherwise have the same total area and the same chimney peak.
  const expected={
    1736:[[12.58,129.957],[14.2,340.041],[7.72,936.927]],
    4502:[[5.34,539.155]],
    5120:[[4.21,378.058],[4.18,96.507]],
    5412:[[6.42,199.845],[3.74,81.17]]
  }[id];
  assert.equal(planes.size,expected.length);
  for(const [height,size]of expected)
    assert.ok(Math.abs(planes.get(height)-size)<.002,id+' deck at '+height);
  const mismatch={...b,p:b.p.slice(1)};
  assert.equal(renderPlantFace60(mismatch,0,builder,base,dem),false);
  assert.equal(renderPlantRoof60(mismatch,builder,base+b.h,pitch),false);

  total+=faces.reduce((s,f)=>s+f[1],0);
}
console.log({sites:4,holes:total});
