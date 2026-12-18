import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {preparePlant62b,renderPlantFace62b,renderPlantRoof62b} from '../src/engine/plant62b.js';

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
  [2874,[[9,2],[11,1],[12,1],[14,1]],9.62],
  [2078,[[3,4],[4,0],[5,0],[6,0],[7,0],[8,0],[9,0],[11,2],[12,0]],10.47]
]){
  const b=blocks.get(id),base=b.yg+.14,copy=structuredClone(b);
  preparePlant62b([b]);assert.deepEqual(b,copy);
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
    if(p.length===4){
      assert.equal(id,2078);
      assert.ok(Math.abs(area(p)-1.22*1.375)<.001);
    }else assert.ok(Math.abs(area(p)-area(original.get(id)))<.002);
    polygons++;
  }};
  const builder={antennaPass(v){mast=v;},addQuad(k,...p){
      collect(p.slice(0,4));
      if((k.toLowerCase().includes('roof')&&k!=='roofSoffit')){
        const m=+(Math.max(...p.slice(0,4).map(v=>v[1]))-base).toFixed(2);
        const size=area(p.slice(0,4).map(([x,,z])=>[x,z]));
        planes.set(m,(planes.get(m)??0)+size);
        roofArea+=size;
      }
    },addTri(k,...p){
      const tri=p.slice(0,3);
      collect(tri);
      if((k.toLowerCase().includes('roof')&&k!=='roofSoffit')){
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
    assert.ok(renderPlantFace62b(b,i,builder,base,dem,grid),id+' edge '+i);
    assert.equal(holes,n);
  }
  for(const [i,v]of b.f.entries())if(v&1)assert.equal(renderPlantFace62b(b,i,builder,base,dem,grid),false);
  assert.equal(polygons,id===2078?1:0);
  const pitch=(...p)=>{
    const [[x,,z],[u,,v],[a,,d]]=p;
    assert.ok((u-x)*(d-z)-(v-z)*(a-x)<0,'inverted hip');
    builder.addTri(b.r,...p);
  };
  assert.equal(renderPlantRoof62b(b,builder,base+b.h,pitch,b.r),true);
  assert.ok(Math.abs(high-peak)<.01,id+' peak '+high);
  assert.ok(Math.abs(roofArea-area(b.p))<.003,id+' roof '+roofArea+' / '+area(b.p));
  direct=false;high=body=-Infinity;holes=polygons=roofArea=0;planes.clear();
  buildLoD3Buildings([b],dem,mats,builder,grid,scan);
  assert.deepEqual(b.p,original.get(id));
  assert.equal(polygons,id===2078?2:1);
  assert.ok(holes>=faces.reduce((s,f)=>s+f[1],0));
  assert.ok(Math.abs(high-peak)<.01,id+' renderer peak '+high);
  assert.ok(Math.abs(roofArea-area(b.p))<.003,id+' rendered roof '+roofArea+' / '+area(b.p));
  if(id===2874){
    assert.ok(Math.abs(body-7.1)<.001&&!mast);
    for(const h of [4.71,5.29,7.1,6.98,6.39])assert.ok(planes.get(h)>0,'hip at '+h);
  }else{
    assert.ok(Math.abs(planes.get(10.47)-280.8)<.001);
    assert.ok(Math.abs(planes.get(5.16)-76.51)<.001);
  }
  assert.deepEqual(b,copy);
  const mismatch={...b,p:b.p.slice(1)};
  assert.equal(renderPlantFace62b(mismatch,3,builder,base,dem),false);
  assert.equal(renderPlantRoof62b(mismatch,builder,base+b.h,pitch),false);
  total+=faces.reduce((s,f)=>s+f[1],0);
}
console.log({sites:2,holes:total});
