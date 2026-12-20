// Run with node scripts/sidewalks_test.mjs. Use actual triangle positions,
// including junction infills, in a small area around the Hatvaniho corner.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {applyRoadFits} from '../src/engine/roadFits.js';
import {pavementJoins, uniqueLamps} from '../src/engine/sidewalks.js';
import { BucketBuilder, buildRimavskaSobotaCity } from '../src/engine/city.js';
import { DemField } from '../src/engine/dem.js';

const read = name => JSON.parse(fs.readFileSync(new URL('../public/data/rimavska-sobota-'+name+'.json',import.meta.url)));
const { roads,buildings } = read('osm');
const dem = new DemField(read('dem'));
const local = roads.filter(r => r.p.some(([x,z]) => Math.hypot(x+412,z+119)<60));
const mats = { sidewalk:new THREE.MeshBasicMaterial(), roadPlain:new THREE.MeshBasicMaterial(),
  hlavneRoadGranite:new THREE.MeshBasicMaterial() };
// The tree-shadow canvas is the only browser dependency of this geometry pass.
const stubDocument = {createElement:()=>({getContext:()=>({
  createRadialGradient:()=>({addColorStop(){}}), fillRect(){}
})})};
function build(area,materials,inspect){
  globalThis.document=stubDocument;
  try{
    const city=buildRimavskaSobotaCity(new THREE.Scene(),area,dem,materials);
    inspect?.(city);
    return city.cityRoot;
  }
  finally{delete globalThis.document;}
}
const cityRoot = build({roads:local,buildings},mats);

const pavement = [], lanes = [];
let edges = 0;
cityRoot.traverse(({material,geometry}) => {
  if (!Object.values(mats).includes(material)) return;
  const { position:p,normal } = geometry.attributes;
  for (let i=0; i<p.count; i+=3) {
    const tri = [i,i+1,i+2].map(j=>[p.getX(j),p.getZ(j),p.getY(j)]);
    if (!tri.some(([x,z])=>x>-438 && x<-389 && z>-141 && z<-96)) continue;
    if (material !== mats.sidewalk) { lanes.push(tri); continue; }
    const heights = tri.map(([x,z,y])=>y-dem.heightAt(x,z));
    if (normal.getY(i)<.9) {
      assert(Math.min(...heights)<-.19,'Exposed sidewalk edge above ground');
      edges++;
    } else {
      // Residential street level is +17 cm and the curb rise is 11 cm.
      const atRoad=tri.filter((_,k)=>Math.abs(heights[k]-.17)<.006);
      heights.forEach((h,k)=>{
        if(Math.min(Math.abs(h-.17),Math.abs(h-.28))<.006)return;
        // The two sloping kerb faces can meet before either reaches its
        // full 12 cm depth. Check that specific intersection on the slope.
        assert.equal(atRoad.length,2,'Unexpected intermediate pavement level');
        const [x,z]=tri[k],run=Math.max(...atRoad.map(([u,v])=>Math.hypot(u-x,v-z)));
        assert(run<.12&&Math.abs(h-.17-run*.11/.12)<.006,'Incorrect kerb ramp at a corner');
      });
      pavement.push(tri);
    }
  }
});
assert(pavement.length && lanes.length && edges);

// Separating axes of two convex polygons. Allow 1 mm for shared float32
// vertices on the asphalt boundary. A raised curb is part of the sidewalk.
function separated(a,b) {
  return a.some(([x,z],i)=>{
    const [u,v] = a[(i+1)%a.length];
    const project = ([px,pz])=>((px-x)*(z-v)+(pz-z)*(u-x))/Math.hypot(x-u,z-v);
    const left = a.map(project), right = b.map(project);
    return Math.max(...left)<=Math.min(...right)+.001 || Math.max(...right)<=Math.min(...left)+.001;
  });
}
for (const walk of pavement) {
  for (const road of lanes) assert(separated(walk,road)||separated(road,walk),'Paving over asphalt');
  // Require a separating axis even for the full hulls of the adjoining
  // structures. No under-plinth allowance on this side of the square.
  for (const id of [3124,2183]) {
    const wall = buildings[id].p;
    assert(separated(walk,wall)||separated(wall,walk),'Paving crosses building '+id);
  }
}

// Sample the fitted palace wall every 5 cm, including the tapered corner.
// Away from the intersection at least 2.8 m of paving must reach the wall.
const c = Math.cos(.619), s = Math.sin(.619);
for (let i=0; i<=780; i++) {
  const v = -i/20;
  for (const setback of (v>-3 ? [0,.5,1] : [0,.5,1,1.5,2,2.5,2.8])) {
    const u = -.4+.073*v-setback;
    const px = -404.6+u*c+v*s, pz = -106.7-u*s+v*c;
    const hit = pavement.some(t=>t.every(([x,z],j)=>{
      const [a,b] = t[(j+1)%3];
      return (px-x)*(b-z)-(pz-z)*(a-x)>=-1e-6;
    }));
    assert(hit,'Gap along Hatvaniho at '+[px,pz]);
  }
}
console.log({ pavement:pavement.length, lanes:lanes.length, edges, samplesAlongWall:781 });

// Synthetic junctions expose narrow corner failures that a citywide
// sample can miss. Use the same triangle winding as the game.
function contains(ax,az,bx,bz,cx,cz,x,z){
  return (x-ax)*(bz-az)-(z-az)*(bx-ax)>=-1e-6&&
    (x-bx)*(cz-bz)-(z-bz)*(cx-bx)>=-1e-6&&
    (x-cx)*(az-cz)-(z-cz)*(ax-cx)>=-1e-6;
}
function junction(from,to,blocked){
  const mesh=new BucketBuilder();
  const joins=pavementJoins(mesh,{heightAt:()=>0},blocked);
  for(const [x,z,nx,nz,tx,tz] of [from,to]){
    joins.collect([x,.17,z],[x+.12*nx,.28,z+.12*nz],[x+1.45*nx,.28,z+1.45*nz],
      [x-tx,.17,z-tz],3);
  }
  const count=joins.finish().length;
  const g=mesh.buckets.get('sidewalk');
  return {count,hit(x,z){
    for(let i=0;g&&i<g.pos.length;i+=9){
      if(g.nrm[i+1]<.9)continue;
      const p=g.pos;
      if(contains(p[i],p[i+2],p[i+3],p[i+5],p[i+6],p[i+8],x,z))return true;
    }
    return false;
  }};
}
const leftEnd=[0,3,0,1,1,0],rightEnd=[3.5,3,0,1,-1,0];
const curve=junction(leftEnd,[3,0,1,0,0,1],(x,z,pad=0)=>Math.hypot(x,z)<3+pad);
assert.equal(curve.count,1);
for(let i=0;i<101;i++){
  const theta=i*Math.PI/200;
  const atRadius=r=>curve.hit(r*Math.sin(theta),r*Math.cos(theta));
  assert(atRadius(3.21)&&atRadius(4.32)&&!atRadius(2.999),'Bend crosses a lane or leaves a gap');
}
const wedge=junction(leftEnd,[.18,3.18,-1,0,0,-1],()=>false);
assert(wedge.hit(.06,3.12)&&!wedge.hit(.05,3.26),'Inside corner must stop at the two cut faces');
const driveway=junction(leftEnd,rightEnd,(x,z,pad=0)=>z<3+pad||Math.hypot(x-1.75,z-5.8)<1.76+pad);
for(let i=0;i<=70;i++)assert(driveway.hit(i/20,3.61),'Walkway lost beside a service road');
assert(!driveway.hit(1.75,4.28));
assert.equal(junction(leftEnd,rightEnd,(x,z)=>Math.abs(x-1.75)<.9).count,0,'Cross street blocked');
assert.equal(junction(leftEnd,[1,3,0,1,1,0],()=>false).count,0,'Parallel duplicate caps joined');

const sites=[[0,0],[.6,0],[9,0],[21,0],[25,0],[90,0]];
assert.deepEqual(uniqueLamps(sites,2),[sites[0],sites[5]]);
assert.deepEqual(uniqueLamps(sites,0),[]);
assert.deepEqual(uniqueLamps(sites,9,[{p:[[-2,-1],[.3,-1],[.3,1],[-2,1]]}]),[sites[2],sites[5],sites[4]]);

// All available OSM roads, including the western extension. Check the
// actual instanced positions against raised paving and asphalt triangles.
const data=name=>JSON.parse(fs.readFileSync(new URL('../src/data/'+name+'.json',import.meta.url)));
const west=data('sobotka-roads');
const allRoads=roads.concat(west.roads);
for(const {id,p} of west.adjustments)allRoads[id].p=p;
applyRoadFits({roads:allRoads});
const allBuildings=JSON.parse(fs.readFileSync(new URL('../public/data/rs-city-map.json',import.meta.url))).buildings;
const materials={...mats,streetPole:new THREE.MeshBasicMaterial(),streetLampBulb:new THREE.MeshBasicMaterial(),
  roadMarked:new THREE.MeshBasicMaterial()};
const world=build({roads:allRoads,buildings:allBuildings},materials,city=>{
  const street=(x,z)=>city.getStreetAndDistrict(x,z).street;
  assert.equal(street(-229.6,-83.9),'Povstania');
  assert.equal(street(-229.6,-82.9),'Povstania');
  assert.equal(street(-163,-140),'Povstania');
  assert.equal(street(-70,117),'Námestie Š. M. Daxnera');
});
const poles=[],heads=[],cells=new Map();
const key=(x,z)=>Math.floor(x/16)*1024+Math.floor(z/16);
const twinHeads=[],kurinecPoles=[],kurinecHeads=[];
world.traverse(({name,material,count,instanceMatrix,parent,geometry})=>{
  if(parent?.name==='KurinecZelenaVoda90' &&
      (material===materials.streetLampBulb||material===materials.streetPole)){
    // Kurinec uses a 5.4 m post with the bulb translated in its own
    // geometry. The urban street lights use separate arm transforms.
    const bulbs=material===materials.streetLampBulb;
    geometry.computeBoundingBox();
    const bounds=geometry.boundingBox;
    assert.ok(Math.abs((bounds.max.y+bounds.min.y)/2-(bulbs?5.45:2.7))<.001);
    for(let i=0;i<count;i++){
      const origin=Array.from(instanceMatrix.array.slice(i*16+12,i*16+15));
      assert.ok(Math.abs(origin[1]-dem.heightAt(origin[0],origin[2]))<.001);
      (bulbs?kurinecHeads:kurinecPoles).push(origin);
    }
    return;
  }
  if(name==='Povstania · osvetlenie'){
    assert([...instanceMatrix.array].every(Number.isFinite));
    if(material===materials.streetLampBulb)for(let i=0;i<count;i++){
      twinHeads.push(Array.from(instanceMatrix.array.slice(i*16+12,i*16+15)));
    }
    return;
  }
  if(material!==materials.streetPole&&material!==materials.streetLampBulb)return;
  for(let i=0;i<count;i++){
    const [x,y,z]=Array.from(instanceMatrix.array.slice(i*16+12,i*16+15));
    if(material===materials.streetLampBulb){heads.push([x,y,z]);continue;}
    const pole={x,y,z,covered:0};
    poles.push(pole);
    for(let a=-16;a<=16;a+=16)for(let b=-16;b<=16;b+=16){
      const k=key(x+a,z+b);
      if(!cells.has(k))cells.set(k,[]);
      cells.get(k).push(pole);
    }
  }
});
// Ten low twin lanterns are independent of the high avenue lights.
assert.equal(twinHeads.length,20);
for(let i=0;i<twinHeads.length;i+=2){
  const [x,y,z]=twinHeads[i], [u,v,w]=twinHeads[i+1];
  assert.ok(Math.abs(Math.hypot(x-u,z-w)-1.5)<.001);
  assert.ok(Math.abs(y-v)<.001);
  assert.ok(Math.abs(y+.198-dem.heightAt((x+u)/2,(z+w)/2)-3.76)<.01);
}
assert.equal(kurinecPoles.length,65);
assert.deepEqual(kurinecPoles,kurinecHeads);
assert.equal(poles.length,840);
assert.equal(heads.length,poles.length);
const separation=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2;
let minimum=Infinity;
for(const [i,p] of poles.entries()){
  const [x,y,z]=heads[i];
  assert(Math.abs(Math.hypot(x-p.x,z-p.z)-.43)<.001&&Math.abs(y-p.y-7.55)<.001);
  assert(Math.abs(p.y-dem.heightAt(p.x,p.z))<.001);
  for(let j=0;j<i;j++)minimum=Math.min(minimum,separation(p,poles[j]));
}
assert(minimum>=12**2,'Adjacent lamp posts');
assert(poles.some(p=>p.x<-2250),'Unlit Sobôtka');
// Malohontská has a 3.32 m gap if the end of the service road removes
// the full sidewalk width. Sample 55 cm behind the kerb, every 5 cm.
const serviceGap=Array.from({length:65},(_,i)=>[-280.87+.05*i,158.88+.0034*i]);
const serviceCovered=new Set();
const coverage=[];
let faces=0;
world.traverse(({material,geometry})=>{
  const raised=material===materials.sidewalk;
  if(!raised&&![materials.roadMarked,materials.roadPlain,materials.hlavneRoadGranite].includes(material))return;
  const {position:p,normal}=geometry.attributes;
  for(let i=0;i<p.count;i+=3){
    if(normal.getY(i)<.9)continue;
    const ax=p.getX(i),az=p.getZ(i),bx=p.getX(i+1),bz=p.getZ(i+1),cx=p.getX(i+2),cz=p.getZ(i+2);
    const x=(ax+bx+cx)/3,z=(az+bz+cz)/3;
    if(raised&&Math.abs(x+279.3)<5&&Math.abs(z-159)<4){
      for(const sample of serviceGap){
        if(contains(ax,az,bx,bz,cx,cz,...sample))serviceCovered.add(sample);
      }
      assert(!contains(ax,az,bx,bz,cx,cz,-279.3,157.9),'Pavement covers the service lane');
    }
    if(raised&&++faces%101===0&&Math.hypot(x+325,z+80)>100){
      let nearest=Infinity;
      for(const pole of poles)nearest=Math.min(nearest,separation(pole,{x,z}));
      coverage.push(Math.sqrt(nearest));
    }
    for(const pole of cells.get(key(x,z))||[]){
      if(Math.abs(x-pole.x)>5||Math.abs(z-pole.z)>5)continue;
      let bit=1;
      for(const [dx,dz] of [[0,0],[.11,0],[-.11,0],[0,.11],[0,-.11]]){
        if(contains(ax,az,bx,bz,cx,cz,pole.x+dx,pole.z+dz)){
          assert(raised,'Lamp in the road at '+[pole.x,pole.z]);
          pole.covered|=bit;
        }
        bit*=2;
      }
    }
  }
});
assert.equal(serviceCovered.size,serviceGap.length,'Missing pavement on Malohontská');
for(const p of poles)assert.equal(p.covered,31,'Unsupported pole at '+[p.x,p.z]);
coverage.sort((a,b)=>a-b);
const p95=coverage[Math.floor(coverage.length*.95)];
assert(coverage.length>800&&p95<65,'Lamp coverage concentrated in the centre');
console.log({roads:allRoads.length,faces,poles:poles.length,minimumSpacing:Math.sqrt(minimum),
  sampled:coverage.length,p95Distance:p95});

// Pavement must be the visible surface, not simply present under a lawn.
// Raycast all five lateral probes across each pedestrian way on Daxnera,
// plus the transverse line through the reported Ferrari on Povstania.
{
  const area=roads.filter(r=>r.p.some(([x,z])=>Math.hypot(x+180,z+35)<150));
  const parks=read('osm').parks.filter(p=>p.n==='Alej dejateľov');
  assert.equal(parks.length,1);
  const keys=['cobble','sidewalk','roadPlain','roadMarked','hlavneRoadGranite','hlavnePlazaGranite','parkLawn'];
  const surfaces=Object.fromEntries(keys.map(k=>[k,new THREE.MeshBasicMaterial()]));
  const centre=build({roads:area,parks,buildings},surfaces);
  const targets=[];
  centre.traverse(o=>{if(o.isMesh&&Object.values(surfaces).includes(o.material))targets.push(o);});
  centre.updateMatrixWorld(true);
  const ray=new THREE.Raycaster();
  ray.ray.direction.set(0,-1,0);
  function top(x,z){
    ray.ray.origin.set(x,15,z);
    return ray.intersectObjects(targets,false)[0]?.object.material;
  }
  for(let d=-3;d<=4;d+=.25){
    const mat=top(-229.6+d*.66,-83.9+d*.75);
    assert(mat===surfaces.hlavnePlazaGranite||mat===surfaces.hlavneRoadGranite,
      'Unpaved strip beside the Tatra frontage at lateral offset '+d);
  }
  let probes=0;
  for(const r of area){
    if(r.t!=='pedestrian'||r.n!=='Námestie Š. M. Daxnera')continue;
    for(let i=1;i<r.p.length;i++){
      const [x,z]=r.p[i-1],[a,b]=r.p[i],dx=a-x,dz=b-z,L=Math.hypot(dx,dz);
      for(let u=.5;u<L;u+=.6)for(const v of [-2.2,-1.1,0,1.1,2.2]){
        const px=x+(u*dx-v*dz)/L,pz=z+(u*dz+v*dx)/L;
        const mat=top(px,pz);
        assert(mat&&mat!==surfaces.parkLawn,'Daxnera path interrupted at '+[px,pz]);
        probes++;
      }
    }
  }
  assert(probes>4000);
  console.log({daxneraProbes:probes,povstaniaProbes:29});
}
