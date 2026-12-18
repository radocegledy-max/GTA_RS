import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {prepareIndustrial57,renderIndustrialFace57,renderIndustrialRoof57} from '../src/engine/industrial57.js';

const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const scan=get('rs-scan-facades'),all=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem'));
const original=new Map(all.map(b=>[b.i,structuredClone(b.p)]));
useMeasuredHeights(all,get('rs-bu'),scan.facades,get('rs-height-estimates'));
const blocks=new Map(all.map(b=>[b.i,b]));
const mats=new Proxy({},{get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;

for(const [id,h,ridge,peak,faces] of [
  [1055,11.02,11.02,13.16,[[0,37,37],[2,24,24]]],
  [3858,4.68,11.32,11.32,[]],
  [3872,5.04,6.45,6.45,[]],
  [4328,5.6,9.83,12.71,[]],
  [4110,5.39,7.17,8.6,[]]
]){
  const b=blocks.get(id),base=b.yg+.14,copy=structuredClone(b);
  prepareIndustrial57([b]);
  assert.deepEqual(b,copy);
  assert.deepEqual(b.p,original.get(id));
  assert.equal(b.h,h);
  assert.equal(b.surveyRidge,ridge);
  let high=-Infinity,covered=0,glass=0,holes=0,direct=true;
  const tones=new Set();
  const collect=(k,p)=>{
    assert.ok(p.flat().every(Number.isFinite));
    high=Math.max(high,...p.map(q=>q[1]-base));
    if(k==='winGlassModern')glass++;
    if(k.toLowerCase().includes(b.r.toLowerCase())){
      covered+=area(p.map(([x,,z])=>[x,z]));
    }
    if(direct&&p.length<=4){
      const [x,y,z]=p.map(q=>new THREE.Vector3(...q));
      assert.ok(y.sub(x).cross(z.sub(x)).length()>1e-8,'degenerate '+id);
    }
  };
  const builder={addTri(k,a,c,d,u,v,w,n,rgb){
      if(id===3872&&k==='roofFlatWhite')tones.add(JSON.stringify(rgb));
      collect(k,[a,c,d]);
    },addQuad(k,a,c,d,e){collect(k,[a,c,d,e]);},
    addPanel(k,p,uv,idx){
      holes+=(p.length-4)/4;
      if(direct){
        const q=p.map(([x,y,z])=>[Math.hypot(x-p[0][0],z-p[0][2]),y]);
        let net=area(q.slice(0,4)),actual=0;
        for(let i=4;i<q.length;i+=4)net-=area(q.slice(i,i+4));
        for(let i=0;i<idx.length;i+=3)actual+=area(idx.slice(i,i+3).map(j=>q[j]));
        assert.ok(Math.abs(net-actual)<.0001);
      }
      collect(k,p);
    }};
  assert.equal(renderIndustrialRoof57(b,builder,base+b.h,b.r),id!==4110);

  if(id===3858){
    assert.equal(holes,3,'upper gable lights');
    assert.equal(glass,81,'9 end panes + 72 roof panes');
  }
  if(id===3872)assert.equal(tones.size,3,'two pitches and pale strips');
  function check(){
    assert.ok(Math.abs(high-peak)<.02,id+' roof height '+high);
    if(!direct||id!==4110)assert.ok(Math.abs(covered-area(b.p))<.003,id+' roof area '+covered+'/'+area(b.p));
  }
  for(const [edge,n,p] of faces){
    holes=glass=0;
    assert.ok(renderIndustrialFace57(b,edge,builder,base));
    assert.equal(holes,n);
    assert.equal(glass,p);
  }
  for(let i=0;i<b.p.length;i++)if(b.f[i]&1)assert.equal(renderIndustrialFace57(b,i,builder,base),false);
  check();
  let collisions=0;
  high=-Infinity;covered=0;direct=false;glass=0;holes=0;
  buildLoD3Buildings([b],dem,mats,builder,{addPolygon(){collisions++;}},scan);
  check();
  assert.ok(glass>=faces.reduce((s,f)=>s+f[2],id===3858?81:0));
  assert.equal(collisions,1,id+' collider');
}
console.log('Five industrial sites, floor area, roof elevations, fenestration and collisions verified.');
