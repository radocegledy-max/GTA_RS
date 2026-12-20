import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {BucketBuilder,SpatialCollisionGrid,buildRimavskaSobotaCity} from '../src/engine/city.js';
import {DemField} from '../src/engine/dem.js';
import {renderSportsPitch90} from '../src/engine/sportsCourts90.js';

const read=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const dem=new DemField(read('rimavska-sobota-dem'));
const osm=read('rimavska-sobota-osm'),grid=new SpatialCollisionGrid();
const builder=new BucketBuilder();
const tri=p=>THREE.ShapeUtils.triangulateShape(p.map(([x,z])=>new THREE.Vector2(x,z)),[]);
const parks=[8,9,10,112,113,114,146,147].map(i=>osm.parks[i]);
for(const pk of parks){
  const before=structuredClone(pk);
  assert.equal(renderSportsPitch90(pk,pk.p,builder,dem,tri,grid),true);
  assert.deepEqual(pk,before);
}
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshBasicMaterial({name:k,side:THREE.DoubleSide})});
const meshes=builder.buildMeshes(mats,false,true),ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);
const ctx=new Proxy({measureText:()=>({width:90}),createRadialGradient:()=>({addColorStop(){}})},
  {get:(target,key)=>target[key]??(()=>{})});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const scene=new THREE.Scene();
const result=buildRimavskaSobotaCity(scene,{buildings:[],roads:[],parks,waterways:[],railways:[]},dem,mats);
// Use the triangles actually rendered in this city build as our
// independent reference, including the changing slope at Clementisa.
let terrain;
scene.traverse(o=>{if(o.material===mats.terrainOrtho)terrain=o.geometry;});
const pos=terrain.attributes.position,x0=pos.getX(0),z0=pos.getZ(0);
const step=pos.getX(1)-x0;
let stride=1;
while(pos.getZ(stride)===z0)stride++;
function surface(x,z){
  const k=Math.floor((z-z0)/step)*stride+Math.floor((x-x0)/step);
  const a=i=>new THREE.Vector3().fromBufferAttribute(pos,i);
  const hit=j=>ray.ray.intersectTriangle(a(k),a(k+stride+1),a(k+j),false,new THREE.Vector3());
  return (hit(1)||hit(stride)).y;
}
const heights=(x,z,key)=>{
  ray.set(new THREE.Vector3(x,30,z),down);
  const floor=surface(x,z);
  return ray.intersectObject(meshes,true).filter(h=>h.object.material===mats[key]).map(h=>h.point.y-floor);
};
const track=(x,z)=>heights(x,z,'plasterClean').some(y=>y>.025&&y<.087);
const grass=(x,z)=>heights(x,z,'parkLawn').some(y=>Math.abs(y-.019)<.0002);

for(const [x,z,a,L,U,V] of [[-1496.832,-4.283,44.017,30.385,25.9,25.9],[-73.03,637.25,53.98,37.48,13.41,26.2]]){
  const c=Math.cos(a*Math.PI/180),s=Math.sin(a*Math.PI/180);
  const p=(u,v)=>[x+u*c-v*s,z+u*s+v*c];
  for(let i=0;i<32;i++)for(const sign of [-1,1]){
    const f=(i+.39)/32;
    const arc=r=>p(sign*(L+(U+r)*Math.sin(f*Math.PI)),(V+r)*Math.cos(f*Math.PI));
    for(const delta of [-1.7,0,1.7]){
      assert.ok(track(...p((2*f-1)*L,sign*(V+delta))));
      assert.ok(track(...arc(delta)),[x,f,delta]);
    }
    assert.ok(grass(...arc(-4)),[x,f,sign]);
    assert.ok(grass(...p((2*f-1)*L,sign*12)),[x,f,sign,heights(...p((2*f-1)*L,sign*12),"parkLawn")]);
    assert.ok(!track(...p((2*f-1)*L,sign*(V+3.1))));
  }
}
// Independent plan locations of six crossbars from the aerial photos.
for(const [x,z,h] of [[-1517.875,-24.5,2.44],[-1469,22.375,2.44],[-94,609,2],[-52.25,667.5,2],
  [-1589.333,281.583,2],[-1567.833,302.25,2]]){
  assert.ok(heights(x,z,'plasterClean').some(y=>Math.abs(y-h-.12)<.04),[x,z,heights(x,z,'plasterClean')]);
  assert.ok(!grid.resolve({x,z},.5).hit);
}
for(const [x,z] of [[-1550,-77],[-1571,-50],[-1560,-35],[-1495,266],[-1473,241],[-122,585]]){
  assert.ok(track(x,z),[x,z]);
}
assert.equal(grid.circles.length,12);
for(const {x,z} of grid.circles)assert.ok(grid.resolve({x:x+.12,z},.2).hit);
for(const post of grid.circles){
  assert.ok(result.colliderGrid.circles.some(q=>Math.hypot(q.x-post.x,q.z-post.z)<.001));
}
console.log('8 OSM polygons, two surveyed running tracks, 768 track samples and six pairs of goalposts.');
