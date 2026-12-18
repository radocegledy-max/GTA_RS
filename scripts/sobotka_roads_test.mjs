// node scripts/sobotka_roads_test.mjs
// Test compiled meshes against the real western DEM and the mapped ways.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {buildRimavskaSobotaCity} from '../src/engine/city.js';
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
const {walks}=west;
const roads=osm.roads.filter(r=>r.p.some(([x,z])=>x<-1750));
const buildings=[...plans,...osm.buildings.filter(b=>b.p.some(([x,z])=>x<-1750))];
const mats=Object.fromEntries(['sidewalk','roadPlain','roadMarked','churchWhite','terrainOrtho'].map(k=>[k,new THREE.MeshBasicMaterial()]));
globalThis.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})};
const {cityRoot}=buildRimavskaSobotaCity(new THREE.Scene(),{roads,buildings,walks},dem,mats);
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
    if(lo.x>-1800)continue;
    for(let x=cell(lo.x);x<=cell(hi.x);x++)for(let z=cell(lo.z);z<=cell(hi.z);z++){
      const id=key(x,z);
      if(!cells.has(id))cells.set(id,[]);
      cells.get(id).push({pts,m});
    }
  }
});
const ray=new THREE.Ray(new THREE.Vector3(),new THREE.Vector3(0,-1,0)),hit=new THREE.Vector3();
function top(x,z){
  ray.origin.set(x,250,z);
  let y=-Infinity,mat;
  for(const {pts,m} of cells.get(key(cell(x),cell(z)))||[]){
    if(ray.intersectTriangle(...pts,false,hit)&&hit.y>y){y=hit.y;mat=m;}
  }
  return mat;
}

const circleIds=new Set(roads.filter(r=>r.turningArea).map(r=>r.sourceWay));
assert.deepEqual(circleIds,new Set([31795982,109551868,31795957]));
for(const [x,z] of [[-2548.7,-519.6],[-2481.3,-470],[-2504.3,-296.1],[-2719,-1104]]){
  assert.equal(top(x,z)===mats.roadPlain,true,'Unpaved turning area at '+[x,z]);
}
assert(top(-2566.5,-389)!==mats.roadPlain,'The island on Lesná must remain green');
const walked=new Set();
let marks=0,total=0,misses=0,length=0;
for(const w of walks){
  assert(w.sourceWay && w.width>0 && w.p.length>=2);
  walked.add(w.sourceWay);
  let marked=false;
  for(let j=1;j<w.p.length;j++){
    const [x,z]=w.p[j-1],[a,b]=w.p[j],dx=a-x,dz=b-z,L=Math.hypot(dx,dz);
    assert(L>0);
    length+=L;
    const steps=Math.ceil(L/(w.zebra ? .12 : .8));
    for(let i=0;i<steps;i++){
      const s=x+dx*(i+.5)/steps,t=z+dz*(i+.5)/steps;
      if(!inWorld(s,t))continue;
      const mat=top(s,t);
      if(mat===mats.churchWhite)marked=true;
      if(!mat||mat===mats.terrainOrtho)misses++;
      total++;
    }
  }
  if(w.zebra){assert(marked,'Missing mapped zebra '+w.sourceWay);marks++;}
}
console.log({uniqueWays:walked.size,parts:walks.length,length:Math.round(length),marks,total,misses});
assert(walked.size>=35&&length>4000&&marks===5);
assert.equal(misses,0,'Pedestrian surface below terrain');
