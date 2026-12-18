// node scripts/rs_paths_test.mjs
// Verify the appended OSM streets and footways on the actual terrain.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {addRsPaths} from '../src/engine/rsPaths.js';
import paths from '../src/data/rs-paths.json' with {type:'json'};
import {vehicleHull,canOccupy} from '../src/engine/drivingCollision.js';
import {VEHICLE_SPECS} from '../src/engine/vehicles.js';
import {SpatialCollisionGrid,buildRimavskaSobotaCity} from '../src/engine/city.js';
import {DemField} from '../src/engine/dem.js';
import {applyRoadFits} from '../src/engine/roadFits.js';
import {inWorld} from '../src/engine/worldBounds.js';
import west from '../src/data/sobotka-roads.json' with {type:'json'};
import plans from '../src/data/sobotka.json' with {type:'json'};

const read=n=>JSON.parse(readFileSync(new URL('../public/data/rimavska-sobota-'+n+'.json',import.meta.url)));
const dem=new DemField(read('dem')),osm=read('osm');
for(const {id,p} of west.adjustments)osm.roads[id].p=p;
osm.roads.push(...west.roads);
applyRoadFits(osm);
osm.walks=west.walks;
osm.waterways.push(...west.waterways);
const before=osm.roads.map(r=>r.p),n=west.walks.length;
addRsPaths(osm);
addRsPaths(osm);
assert.equal(osm.roads.length,before.length+paths.roads.length);
assert.equal(osm.walks.length,n+paths.walks.length);
assert.equal(west.walks.length,n);
for(const [i,p] of before.entries())assert.equal(osm.roads[i].p,p);
const buildings=[...plans,...osm.buildings];
const grid=new SpatialCollisionGrid();
for(const b of buildings)grid.addPolygon(b.p);
const hulls=VEHICLE_SPECS.map(v=>vehicleHull(v));
const oldNodes=new Set(before.flat().map(p=>p.join()));
let pending=[...paths.roads];
for(let i=0;i<paths.roads.length&&pending.length;i++){
  pending=pending.filter(r=>{
    if(!r.p.some(p=>oldNodes.has(p.join())))return true;
    r.p.forEach(p=>oldNodes.add(p.join()));return false;
  });
}
assert.equal(pending.length,0,'A new road has no connection to the old network');
const mats=Object.fromEntries(['sidewalk','roadPlain','roadMarked','churchWhite','terrainOrtho','waterRimava','westTrail','railBallast','cycleway','cobble','hlavneRoadGranite','hlavnePlazaGranite'].map(k=>[k,new THREE.MeshBasicMaterial({name:k})]));
globalThis.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})};
const {cityRoot}=buildRimavskaSobotaCity(new THREE.Scene(),{...osm,buildings},dem,mats);
delete globalThis.document;

// Index by cells so that all sampled points see the highest triangle in the
// street meshes including edges, terrain and visible crossing stripes.
const cells=new Map(),cell=x=>Math.floor(x/10),key=(i,j)=>i*1000+j;
cityRoot.traverse(({material:m,geometry})=>{
  if(!Object.values(mats).includes(m))return;
  const p=geometry.attributes.position;
  for(let i=0;i<geometry.index.count;i+=3){
    const pts=[0,1,2].map(j=>new THREE.Vector3().fromBufferAttribute(p,geometry.index.getX(i+j)));
    const lo=pts[0].clone().min(pts[1]).min(pts[2]),hi=pts[0].clone().max(pts[1]).max(pts[2]);

    for(let x=cell(lo.x);x<=cell(hi.x);x++)for(let z=cell(lo.z);z<=cell(hi.z);z++){
      const id=key(x,z);
      if(!cells.has(id))cells.set(id,[]);
      cells.get(id).push({pts,m});
    }
  }
});
const ray=new THREE.Ray(new THREE.Vector3(),new THREE.Vector3(0,-1,0)),hit=new THREE.Vector3();
function top(x,z,layer=null){
  ray.origin.set(x,250,z);
  let y=-Infinity,mat;
  for(const {pts,m} of cells.get(key(cell(x),cell(z)))||[]){
    if(layer&&layer!==m)continue;
    if(ray.intersectTriangle(...pts,false,hit)&&hit.y>y){y=hit.y;mat=m;}
  }
  return layer?y:mat;
}

const flow=new Set();
let walked=0,driven=0,westMetres=0,marks=0,clearance=0,covered=0,misses=0,streets=0;
const bad=new Map();
for(const w of [...paths.roads,...paths.walks]){
  assert(w.sourceWay && w.width>0 && w.p.length>=2);
  let marked=false;
  for(let j=1;j<w.p.length;j++){
    const [x,z]=w.p[j-1],[a,b]=w.p[j],dx=a-x,dz=b-z,L=Math.hypot(dx,dz);
    assert(L>0);
    if(w.t)driven+=L;
    else{walked+=L;if(x< -500)westMetres+=L;}
    const steps=Math.ceil(L/(w.zebra ? .12 : w.bridge ? .25 : w.t ? .5 : 1));
    for(let i=0;i<steps;i++){
      const s=x+dx*(i+.5)/steps,t=z+dz*(i+.5)/steps;
      assert(inWorld(s,t));
      const mat=top(s,t);
      if(mat===mats.churchWhite)marked=true;
      if(grid.contains(s,t))clearance++;
      // A rural path through a stream is not evidence of a bridge.
      // Keep the ford and unresolved unsurfaced crossings visible as water.
      const water=mat===mats.waterRimava||mat===mats.rimavaFlow;
      if(water&&!w.bridge&&['track','path'].includes(w.kind)){
        flow.add(w.sourceWay);
      }else if(!mat||mat===mats.terrainOrtho||water){
        const id=[w.sourceWay,w.kind||w.t,mat?.name,!!w.bridge].join();
        if(process.argv.includes('--details'))console.log(id,s.toFixed(2),t.toFixed(2),top(s,t,mat).toFixed(2),top(s,t,w.bridge?mats.sidewalk:mats.westTrail).toFixed(2));
        bad.set(id,(bad.get(id)||0)+1);misses++;
      }else covered++;
      if(w.t){
        streets++;
        for(const h of hulls)if(!canOccupy(grid,s,t,Math.atan2(dx,dz),h)){
          if(clearance++<10)console.log('blocked',w.sourceWay,s,t);
        }
      }
    }
  }
  if(w.zebra&&marked)marks++;
}
console.log({walked,driven,westMetres,marks,clearance,covered,misses,streets,unbridged:[...flow]});
if(misses)console.log([...bad].sort((a,b)=>b[1]-a[1]).slice(0,30));
assert(walked>81000&&driven>2000&&westMetres>34000&&marks>190);
assert.equal(marks,paths.walks.filter(w=>w.zebra).length);
// Do not silently classify any additional submerged ways as a ford.
const crossings=new Set([532800279,1004420778,1008554799,1008554802,1357719851,1443593430]);
for(const id of flow)assert(crossings.has(id),'Check stream crossing on way '+id);
assert(paths.walks.some(w=>w.sourceWay===1008554799&&w.ford));
assert(flow.has(1008554799),'The mapped Rimava ford must remain wet');
assert.equal(clearance,0);
assert.equal(misses,0);
