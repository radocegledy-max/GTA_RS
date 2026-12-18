import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {localFacade47} from '../src/engine/retail47.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem'));
const atlas=get('rs-scan-facades'),b=models.find(x=>x.i===2352),before=structuredClone(b);
addOutbuildings(models,get('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,get('rs-bu'),atlas.facades,get('rs-height-estimates'));
for(const k of ['i','c','p','f','yg','y0','w','zbgis'])assert.deepEqual(b[k],before[k]);
const mats=new Proxy({rsCoopSign65:new THREE.MeshStandardMaterial({map:new THREE.Texture()})},
  {get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k})});
const base=b.yg+.14,main=localFacade47(b,1,null,base),vestibule=localFacade47(b,3,null,base);
const close=(a,b)=>assert.ok(Math.abs(a-b)<.001,a+' vs '+b);
const openings=[],glass=[],signs=[];
let top=-Infinity,collisions=0,awning=false,panels=0;
function measure(k,p){
  assert.ok(p.flat().every(Number.isFinite));
  top=Math.max(top,...p.map(q=>q[1]-base));
  if(k==='rsCoopSign65')signs.push(p);
  if(k==='winGlassModern')glass.push(p);
  const [x,z]=main.at(4.8,1.39);
  if(p.some(([a,y,c])=>Math.hypot(a-x,y-base-3.55,c-z)<.001))awning=true;
}
buildLoD3Buildings([b],dem,mats,{
  antennaPass(){},
  addTri(k,a,c,d){measure(k,[a,c,d]);},
  addQuad(k,a,c,d,e){measure(k,[a,c,d,e]);},
  addPanel(k,p){
    measure(k,p);panels++;
    for(let i=4;i<p.length;i+=4)openings.push(p.slice(i,i+4));
  }
},{addPolygon(p){assert.deepEqual(p,b.p);collisions++;}},atlas);
assert.equal(collisions,1);assert.equal(panels,14);
assert.equal(openings.length,11);assert.equal(glass.length,22);
assert.equal(signs.length,1);assert.ok(awning);
close(top,8.04-2.4);close(top,9.48-3.84);
for(const [a,,d] of openings.slice(0,9)){
  close(a[1]-base,2.77);close(d[1]-base,3.54);
}
for(const [a,,d] of openings.slice(9)){
  close(a[1],dem.surfaceAt((a[0]+d[0])*.5,(a[2]+d[2])*.5)-.04);
  close(d[1]-base,2.7);
}
for(const [x,y,z] of signs[0]){
  close((x-vestibule.x)*vestibule.n[0]+(z-vestibule.z)*vestibule.n[2],.179);
  assert.ok(y-base>4&&y-base<4.8);
}
console.log({id:b.i,openings:openings.length,glass:glass.length,parapet:top,awning});
