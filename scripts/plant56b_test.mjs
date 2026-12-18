import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {preparePlant56b,renderPlant56b} from '../src/engine/plant56b.js';

const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const scan=get('rs-scan-facades'),all=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem'));
const original=new Map(all.map(b=>[b.i,structuredClone(b.p)]));
useMeasuredHeights(all,get('rs-bu'),scan.facades,get('rs-height-estimates'));
const blocks=new Map(all.map(b=>[b.i,b]));
const mats=new Proxy({},{get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;

const b=blocks.get(4196),base=b.yg+.14;
assert.deepEqual(original.get(4196),b.p);
assert.equal(b.h,9.17);
assert.equal(b.surveyRidge,11.73);
const copy=structuredClone(b);
preparePlant56b([b]);
assert.deepEqual(b,copy);
const results=[];
for(const direct of [true,false]){
  const polys=[];
  const grid={addPolygon(p){polys.push(p);}};
  let top=-Infinity,total=0,n=0,glass=0;
  const collect=(k,q)=>{
    top=Math.max(top,...q.map(p=>p[1]-base));
    assert.ok(q.flat().every(Number.isFinite));
    if(k==='winGlassModern')glass++;
    if(k.startsWith('roof'))total+=area(q.map(([x,,z])=>[x,z]));
  };
  const builder={addQuad(k,a,c,d,e){collect(k,[a,c,d,e]);},addTri(k,a,c,d){collect(k,[a,c,d]);},
    addPanel(k,p,uv,idx){
      const xy=p.map(([x,y,z])=>[Math.hypot(x-p[0][0],z-p[0][2]),y]);
      const holes=[];
      for(let i=4;i<xy.length;i+=4){
        n++;
        const [l,s]=xy[i],[r,t]=xy[i+2];
        assert.ok(l>0&&r<xy[1][0]&&l<r&&s>xy[0][1]&&s<t&&t<xy[2][1],JSON.stringify({l,s,r,t,pts:xy.slice(0,4)}));
        assert.ok(holes.every(([a,b,c,d])=>r<a||l>c||t<b||s>d));
        holes.push([l,s,r,t]);
      }
      const net=area(xy.slice(0,4))-holes.reduce((v,[l,s,r,t])=>v+(r-l)*(t-s),0);
      let rendered=0;
      for(let i=0;i<idx.length;i+=3)rendered+=area(idx.slice(i,i+3).map(j=>xy[j]));
      assert.ok(Math.abs(net-rendered)<.001);
      collect(k,p);
    }};
  if(direct)assert.ok(renderPlant56b(b,builder,grid));
  else buildLoD3Buildings([b],dem,mats,builder,grid,scan);
  assert.equal(polys.length,3);
  assert.ok(Math.abs(total-area(polys[0])-area(polys[1]))<.001);
  assert.ok(Math.abs(top-11.73)<.001);
  assert.ok(area(polys[0])+area(polys[1])+area(polys[2])<area(b.p)-75);
  results.push({n,glass,total});
}
assert.deepEqual(results[0],results[1]);
console.log('4532: paired rooftop housings, sunken loading edge, three collision rings verified.',results[0]);
