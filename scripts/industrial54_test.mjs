import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {addSobotka} from '../src/engine/sobotka.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {prepareIndustrial54,renderIndustrialRoof54,renderIndustrialFace54} from '../src/engine/industrial54.js';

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
const tops={1401:8.16,2872:3.69,3221:7.96,4087:7.96,4122:4.78};
for(const [id,top] of Object.entries(tops)){
  const b=blocks.get(+id),base=b.yg+.14,copy=structuredClone(b);
  prepareIndustrial54([b]);
  assert.deepEqual(b,copy);
  assert.deepEqual(b.p,original.get(+id));
  assert.equal(b.surveyRidge,top);
  if(+id===1401)assert.equal(b.estimate.source,'scan');
  if([2872,4122].includes(+id))assert.equal(b.calibrated,true);
  let high=-Infinity,covered=0,glass=0,panels=0,direct=true;
  const collect=(k,p)=>{
    assert.ok(p.flat().every(Number.isFinite));
    if(k==='winGlassModern')glass++;
    if(k.toLowerCase().includes('roof')){
      high=Math.max(high,...p.map(q=>q[1]-base));
      covered+=area(p.map(([x,,z])=>[x,z]));
    }
    if(direct&&p.length===3){
      const [x,y,z]=p.map(q=>new THREE.Vector3(...q));
      assert.ok(y.sub(x).cross(z.sub(x)).length()>1e-8,'degenerate '+id);
    }
  };
  const builder={addTri(k,a,c,d){collect(k,[a,c,d]);},addQuad(k,a,c,d,e){collect(k,[a,c,d,e]);},addPanel(k,p){panels++;collect(k,p);}};
  assert.ok(renderIndustrialRoof54(b,builder,base+b.h,b.r));
  function check(){
    assert.ok(Math.abs(high-top)<.02,id+' roof height '+high);
    assert.ok(Math.abs(covered-area(b.p))<.003,id+' roof area '+covered+'/'+area(b.p));
  }
  check();
  if(+id===1401){
    assert.equal(glass,3);
    assert.ok(renderIndustrialFace54(b,10,builder,base,dem));
    assert.equal(panels,1);
  }
  let collisions=0;
  high=-Infinity;covered=0;direct=false;glass=0;panels=0;
  buildLoD3Buildings([b],dem,mats,builder,{addPolygon(){collisions++;}},scan);
  check();
  if(+id===1401){
    assert.ok(glass>=5);
    assert.ok(panels>=3);
  }
  assert.equal(collisions,1,id+' collider');
}
const west=blocks.get(6346);
assert.deepEqual(west.p,original.get(6346));
let panes=0,apertures=0;
const mesh={
  addTri(){},
  addQuad(k){if(k==='winGlassModern')panes++;},
  addPanel(k,p){apertures+=(p.length-4)/4;}
};
assert.equal(renderIndustrialFace54(west,0,mesh,west.yg+.14,dem),true);
assert.equal(renderIndustrialFace54(west,2,mesh,west.yg+.14,dem),false);
assert.equal(panes,11);
assert.equal(apertures,14);
panes=apertures=0;
buildLoD3Buildings([west],dem,mats,mesh,{addPolygon(){}},scan);
assert.ok(panes>=11&&apertures>=14);
console.log('Five roof sections, complete footprints, opening counts and colliders checked.');
