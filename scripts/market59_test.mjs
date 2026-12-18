import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {renderMarketRoof59,renderMarketBay59} from '../src/engine/market59.js';
import {SpatialCollisionGrid} from '../src/engine/city.js';

const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const scan=get('rs-scan-facades'),all=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem'));
const original=new Map(all.map(b=>[b.i,structuredClone(b.p)]));
useMeasuredHeights(all,get('rs-bu'),scan.facades,get('rs-height-estimates'));
const blocks=new Map(all.map(b=>[b.i,b]));
const mats=new Proxy({},{get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;

for(const [id,peak]of [[934,11.04],[4077,10.493],[4266,5.01]]){
  const b=blocks.get(id),base=id===4266?b.y0:b.yg+.14;
  let high=-Infinity,low=Infinity,quads=0,deck=0,direct=true;
  const collect=p=>{
    assert.ok(p.flat().every(Number.isFinite));
    high=Math.max(high,...p.map(q=>q[1]-base));
    low=Math.min(low,...p.map(q=>q[1]-base));
    if(direct&&p.length<=4){
      const [x,y,z]=p.map(q=>new THREE.Vector3(...q));
      assert.ok(y.sub(x).cross(z.sub(x)).length()>1e-8,'degenerate '+id);
    }
  };
  const grid=new SpatialCollisionGrid();
  const builder={addQuad(k,...p){
    const q=p.slice(0,4);
    if(k==='roofFlatWhite')deck+=area(q.map(([x,,z])=>[x,z]));
    collect(q);quads++;
  },addTri(k,...p){collect(p.slice(0,3));},addPanel(k,p){collect(p);}};
  if(id===4266){
    assert.ok(renderMarketBay59(b,builder,grid));
    assert.ok(Math.abs(deck-area(b.p))<.001);
    const y=grid.ceilingAlong({x:-1501.1,z:-420.3},{x:-1491,z:-435.5});
    assert.ok(Math.abs(y-base-4.14)<.001);
    for(const v of [-1.46,3.8]){
      for(let u=0;u<=16;u+=.2){
        const x=-1501.1+.553435*u-.832892*v,z=-420.3-.832892*u-.553435*v;
        assert.ok(y-dem.surfaceAt(x,z)>3.6);
        assert.equal(grid.resolve({x,z},.91).hit,false);
      }
    }
  }else renderMarketRoof59(b,builder,base);
  assert.ok(Math.abs(high-peak)<.001,id+' direct '+high);
  const added=quads;
  assert.ok(added>100);
  direct=false;high=-Infinity;quads=0;
  buildLoD3Buildings([b],dem,mats,builder,new SpatialCollisionGrid(),scan);
  assert.deepEqual(b.p,original.get(id));
  assert.ok(quads>=added);
  assert.ok(Math.abs(high-peak)<.001,id+' full '+high);
  console.log({id,high,added});
}
