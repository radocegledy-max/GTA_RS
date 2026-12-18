import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {preparePlant62,renderPlantFace62,renderPlantRoof62} from '../src/engine/plant62.js';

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
  [3108,[[2,0],[3,11],[4,7],[6,1],[8,7],[9,0]],13.26],
  [3155,[[2,6]],6.72],
  [2777,[[0,0],[1,4],[2,0]],8.61],
  [2788,[[0,1],[3,4],[4,0],[5,0],[6,3]],8.502]
]){
  const b=blocks.get(id),base=b.yg+.14,copy=structuredClone(b);
  preparePlant62([b]);assert.deepEqual(b,copy);
  let mast=false,body=-Infinity;
  let high=-Infinity,holes=0,polygons=0,direct=true,roofArea=0;
  const planes=new Map();
  const collect=p=>{
    assert.ok(p.flat().every(Number.isFinite));
    if(!mast)body=Math.max(body,...p.map(q=>q[1]-base));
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
  const builder={antennaPass(v){mast=v;},addQuad(k,...p){
      collect(p.slice(0,4));
      if((k.toLowerCase().includes('roof')&&k!=='roofSoffit'||id===3155&&k==='anthraciteMetal')){
        const m=+(Math.max(...p.slice(0,4).map(v=>v[1]))-base).toFixed(2);
        const size=area(p.slice(0,4).map(([x,,z])=>[x,z]));
        planes.set(m,(planes.get(m)??0)+size);
        roofArea+=size;
      }
    },addTri(k,...p){
      const tri=p.slice(0,3);
      collect(tri);
      if(id===3155||(k.toLowerCase().includes('roof')&&k!=='roofSoffit'||id===3155&&k==='anthraciteMetal')){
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
    assert.ok(renderPlantFace62(b,i,builder,base,dem,grid),id+' edge '+i);
    assert.equal(holes,n);
  }
  for(const [i,v]of b.f.entries())if(v&1)assert.equal(renderPlantFace62(b,i,builder,base,dem,grid),false);
  assert.equal(polygons,0);
  const pitch=(...p)=>builder.addTri(b.r,...p);
  assert.equal(renderPlantRoof62(b,builder,base+b.h,pitch),!!b.front62);
  if(b.front62)assert.ok(Math.abs(high-peak)<.01,id+' peak '+high);
  if(b.front62)assert.ok(Math.abs(roofArea-(id===2788?11.04**2+8.6*1.78:area(b.p)))<.003,id+' roof '+roofArea+' / '+area(b.p));
  direct=false;high=body=-Infinity;holes=polygons=roofArea=0;planes.clear();
  buildLoD3Buildings([b],dem,mats,builder,grid,scan);
  assert.deepEqual(b.p,original.get(id));
  assert.equal(polygons,1);
  assert.ok(holes>=faces.reduce((s,f)=>s+f[1],0));
  assert.ok(Math.abs(high-peak)<.01,id+' renderer peak '+high);
  if(b.front62)assert.ok(Math.abs(roofArea-(id===2788?11.04**2+8.6*1.78:area(b.p)))<.003,id+' rendered roof '+roofArea+' / '+area(b.p));
  if(id===3108)assert.ok(Math.abs(body-9.26)<.001&&!mast);
  const expected={
    3108:[[6.26,1223.75],[7.64,275.045]],
    3155:[[6.72,4.4614],[6.52,52.1786]],
    2777:[[8.61,171.65]],
    2788:[[8.5,79.6556],[7.62,57.534]]
  }[id];
  for(const [h,m] of expected)assert.ok(Math.abs(planes.get(h)-m)<.002,id+' terrace at '+h);
  // 2788 has the two measured intersecting hips with projecting eaves.
  if(id===3155)assert.ok(Math.abs(roofArea-area(b.p))<.003);
  if(id===2788)assert.ok(roofArea>area(b.p));
  assert.deepEqual(b,copy);
  const mismatch={...b,p:b.p.slice(1)};
  assert.equal(renderPlantFace62(mismatch,0,builder,base,dem),false);
  assert.equal(renderPlantRoof62(mismatch,builder,base+b.h,pitch),false);

  total+=faces.reduce((s,f)=>s+f[1],0);
}
console.log({sites:4,holes:total});
