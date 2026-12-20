import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {addSobotka} from '../src/engine/sobotka.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {applyRoadFits,streetProfile} from '../src/engine/roadFits.js';
import west from '../src/data/sobotka-roads.json' with {type:'json'};

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const osm=read('rimavska-sobota-osm'),survey=read('rs-bu'),models=[],id=6183;
const dem=new DemField(read('rimavska-sobota-dem'));
addSobotka(models,osm.buildings,dem);
const b=models.find(q=>q.i===id),outline=structuredClone(b.p);
useMeasuredHeights(models,survey,{});
const first=structuredClone(b);
useMeasuredHeights(models,survey,{});
assert.deepEqual(b,first);
assert.equal(b.sobotkaUtility,'splitRow');
assert.equal(b.c,'commercial');
assert.equal(survey[id].h,4);
const top=b.yg+.14+b.h;
assert.ok(Math.abs(top-b.y0-.14-4)<1e-8);
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k})});
const colliders=[],roof=[];
let panels=0;
function face(key,pts,n){
  assert.ok(pts.flat().every(Number.isFinite));
  assert.ok(!/gate|window|glass/i.test(key));
  const [a,c,d]=pts.map(p=>new THREE.Vector3(...p));
  const normal=c.sub(a).cross(d.sub(a));
  assert.ok(normal.length()>1e-8 && normal.normalize().dot(new THREE.Vector3(...n))>.9999);
  if(pts.every(p=>p[1]===top))roof.push(pts.map(([x,,z])=>[x,z]));
  if(key==='plasterClean'&&pts.length===4)panels++;
}
const group=buildLoD3Buildings([b],dem,mats,{
  addTri(k,a,c,d,u,v,w,n){face(k,[a,c,d],n);},
  addQuad(k,a,c,d,e,u,v,w,y,n){face(k,[a,c,d,e],n);}
},{addPolygon:p=>colliders.push(p)});
assert.deepEqual(colliders,[outline]);
assert.ok(!group.children.some(m=>m.isInstancedMesh&&m.count));
assert.equal(panels,4+8+7);
const signed=p=>p.reduce((s,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return s+x*v-z*u;
},0)/2;
const extension=-roof.reduce((sum,p)=>sum+signed(p),0)+signed(outline);
assert.ok(Math.abs(extension-40.51228)<.001);
const idRoad=1073;
osm.roads.push(...west.roads);
const prev=structuredClone(osm.roads[idRoad]);
applyRoadFits(osm);
const route=osm.roads[idRoad],snapshot=structuredClone(route);
applyRoadFits(osm);
assert.deepEqual(osm.roads[idRoad],snapshot);
assert.deepEqual(read('rs-city-map').roads[idRoad].p,route.p);
assert.equal(route.sourceWay,109540999);
assert.deepEqual(route.sourceP,prev.sourceP);
assert.deepEqual(route.p.slice(0,4),prev.p.slice(0,4));
assert.deepEqual(route.p.slice(-4),prev.p.slice(-4));
const vertices=roof.flat().map(([x,z])=>new THREE.Vector3(x,0,z));
const vec=([x,z])=>new THREE.Vector3(x,0,z);
const distance=p=>Math.min(...p.slice(1).map((q,i)=>{
  const line=new THREE.Line3(vec(p[i]),vec(q));
  return Math.min(...vertices.map(v=>line.closestPointToPoint(v,true,new THREE.Vector3()).distanceTo(v)));
}));
const half=streetProfile(route)[1]/2;
assert.ok(distance(prev.p)<half);
assert.ok(distance(route.p)>half+.25);
console.log({id,extension,area:-signed(outline),clearance:distance(route.p)-half});
