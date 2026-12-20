import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {buildRimavskaSobotaCity,BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {DemField} from '../src/engine/dem.js';
import {renderSportsPitch90} from '../src/engine/sportsCourts90.js';

const read=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const dem=new DemField(read('rimavska-sobota-dem'));
const park=read('rimavska-sobota-osm').parks[108],original=structuredClone(park);
const builder=new BucketBuilder(),grid=new SpatialCollisionGrid();
assert.equal(renderSportsPitch90({...park,t:'grass'},park.p,builder,dem,null,grid),false);
assert.equal(renderSportsPitch90(park,park.p.map(([x,z])=>[x,z+4]),builder,dem,null,grid),false);
assert.ok(!builder.buckets.size);
assert.equal(renderSportsPitch90(park,park.p,builder,dem,null,grid),true);
assert.deepEqual(park,original);
const mat=new THREE.MeshBasicMaterial({side:THREE.DoubleSide,vertexColors:true});
const mesh=builder.buildMeshes({plasterClean:mat},false,true).children[0];
const ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);
const {pos,nrm,col}=builder.buckets.get('plasterClean');
function absolute(x,z){
  ray.set(new THREE.Vector3(x,20,z),down);
  return ray.intersectObject(mesh).map(h=>h.point.y);
}
const a=-55.589*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
const point=(u,v)=>[-845.931+c*u-s*v,360.029+s*u+c*v];
function hits(u,v){
  const [x,z]=point(u,v);
  return absolute(x,z).map(y=>y-dem.heightAt(x,z));
}
let trackArea=0,courtArea=0,paintTriangles=0;
for(let i=0;i<pos.length;i+=9){
  const [x,y,z,b,d,e,f,g,h]=pos.slice(i,i+9);
  const area=Math.abs((b-x)*(h-z)-(e-z)*(f-x))*.5;
  if(nrm[i+1]!==1)continue;
  const R=col[i],G=col[i+1];
  if(R>G+.10&&G>.25)trackArea+=area;
  if(R===.255)courtArea+=area;
  if(R!==.82&&R!==.56&&R!==1)continue;
  paintTriangles++;
  const X=(x+b+f)/3,Z=(z+e+h)/3;
  const base=absolute(X,Z).find(t=>Math.abs(t-dem.heightAt(X,Z)-.051)<.011);
  assert.ok((y+d+g)/3-base>.006,[X,Z,base]);
}
assert.ok(Math.abs(trackArea-(2*46.17+2*Math.PI*19.33)*4.16)<1);
assert.ok(Math.abs(courtArea-38.12*27.51)<.01);
assert.ok(paintTriangles>390);
// Probe straight and curved track sections for cuts and holes.
for(const sign of [-1,1])for(let i=0;i<36;i++){
  const t=(i+.5)/36;
  for(const r of [17.36,19.36,21.28]){
    assert.ok(hits(sign*r*Math.sin(t*Math.PI)+23.085*sign,r*Math.cos(t*Math.PI)).length);
    assert.ok(hits(46.17*t-23.085,sign*r).length);
  }
  assert.ok(!hits(46.17*t-23.085,sign*21.66).length);
}
for(const [u,v] of [[-9.66,1],[8.38,-5],[-.68,6],[1,9.88],[4,-8.08],[-12.62,1.3],[11.3,.15]]){
  assert.ok(hits(u,v).some(y=>y>.06&&y<.08));
}
assert.ok(hits(-22,-27).length&&hits(-3,-27).length);
assert.ok(!hits(-22,-24).length);
assert.equal(grid.circles.length,10);
for(const [u,v] of [[-10.57,-14.46],[-11.65,14.06],[-18.62,-.58],[17.30,2.42]]){
  const [x,z]=point(u,v);
  assert.ok(grid.resolve({x:x+.10,z},.12).hit);
}
for(const u of [-18.62,17.30]){
  const [x,z]=point(u,.92);
  assert.ok(!grid.resolve({x,z},.5).hit);
  assert.ok(hits(u,.92).some(y=>Math.abs(y-2.131)<.005));
}
for(const [u,v,sign] of [[-10.57,-14.46,1],[-11.65,14.06,-1]]){
  const post=point(u,v),back=point(u,v+sign*2.35);
  assert.ok(absolute(...back).some(y=>Math.abs(y-dem.heightAt(...post)-4.011)<.01));
}
// Eight ground returns on the northeast bend
// (SRF1 passes 8 and 48). The playing surface itself is occluded.
for(const [x,z,y] of [[-811.652,342.876,-3.92],[-813.252,339.996,-3.76],[-813.252,348.476,-3.76],
  [-813.092,348.796,-3.60],[-812.932,348.476,-3.76],[-812.772,346.396,-3.76],
  [-812.612,346.076,-3.76],[-812.612,346.076,-3.60]]){
  assert.ok(absolute(x,z).some(h=>Math.abs(h-y)<.285));
}
const ctx=new Proxy({measureText:()=>({width:90}),createRadialGradient:()=>({addColorStop(){}})},
  {get:(target,key)=>target[key]??(()=>{})});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
const scene=new THREE.Scene();
const result=buildRimavskaSobotaCity(scene,{buildings:[],roads:[],parks:[park],waterways:[],railways:[]},dem,mats);
// Check the ten actual posts independently of nearby tree colliders.
assert.deepEqual(result.colliderGrid.circles.filter(({x,z})=>Math.hypot(x+845.931,z-360.029)<50),grid.circles);
result.cityRoot.traverse(m=>assert.notEqual(m.material,mats.parkLawn));
console.log('Dobšinského. Track',trackArea.toFixed(2),'m², hard court',courtArea.toFixed(2),'m², paint triangles',paintTriangles);
