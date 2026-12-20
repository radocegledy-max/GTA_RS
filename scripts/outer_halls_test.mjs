import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {addOuterHalls} from '../src/engine/outerHalls.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {SpatialCollisionGrid,BucketBuilder} from '../src/engine/city.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildingQuery} from '../src/engine/buildingPicker.js';
import {roadsideSlots} from '../src/engine/roadsideBoards.js';

import cityTrees from '../src/data/rs-city-trees.json' with {type:'json'};
import extraTrees from '../src/data/rs-extra-trees.json' with {type:'json'};
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const all=read('rs-buildings-3d'),osm=read('rimavska-sobota-osm'),raw=osm.buildings;
const dem=new DemField(read('rimavska-sobota-dem')),bu=read('rs-bu');
const atlas=read('rs-scan-facades'),map=read('rs-city-map');
addOutbuildings(all,raw,dem);
const before=structuredClone(raw);
addOuterHalls(all,raw,dem);
assert.deepEqual(raw,before);
const links=read('rs-building-parcels');
const parcels=read('rs-parcels');
useMeasuredHeights(all,bu,atlas.facades,read('rs-height-estimates'));
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k})});
const grid=new SpatialCollisionGrid(),hit=buildingQuery(all,new THREE.Group());
const down=(x,z)=>new THREE.Raycaster(new THREE.Vector3(x,60,z),new THREE.Vector3(0,-1,0));
const area=p=>p.reduce((s,[x,,z],i)=>{
  const [u,,v]=p[(i+1)%p.length];return s+x*v-z*u;
},0)/2;

const flat=p=>-area(p.map(([x,z])=>[x,0,z]));

import records from '../src/data/outer-halls.json' with {type:'json'};
import revised from '../src/data/hall-revisions.json' with {type:'json'};
const reviewed=[...records.filter(q=>!q.canopy),...revised];
assert.equal(records.length,32);
assert.equal(revised.length,58);
assert.equal(all.filter(q=>q.outerHall).length,reviewed.length);
let total=0;
for(const {i,height,rise,ref,lots,arch,p,measured,scanTop} of reviewed){
  const b=all.find(q=>q.i===i);
  assert.deepEqual(b.p,p);
  for(const [x,z]of p){
    assert(Math.max(Math.abs(x),Math.abs(z))<dem.half);
    assert(Number.isFinite(dem.heightAt(x,z)));
  }
  assert.deepEqual(map.buildings[i].p,p);
  if(i===6574){
    assert.equal(b.c,'ancillary');
    assert.equal(bu[i].use,'ancillary');
    assert.equal(raw[i].t,'ancillary');
    assert.ok(Math.abs(flat(p)-29.04)<.01);
  }else if(i===4100){
    assert.equal(b.c,'commercial');
    assert.equal(bu[i].use,'commerceAndServices');
    assert.equal(raw[i].t,'commercial');
  }else if(i===4133||i===4164||i===1214){
    assert.equal(b.c,'commercial');
    assert.equal(bu[i].use,'office');
    assert.equal(raw[i].t,'office');
  }else assert.equal(b.c,'industrial');
  assert.equal(bu[i].ref,ref);
  assert.equal(bu[i].h,height);
  assert.deepEqual(links[i],lots);
  assert.deepEqual(parcels.filter(q=>q.buildings.includes(i)).map(q=>q.id).sort(),lots);
  const builder=new BucketBuilder();
  buildLoD3Buildings([b],dem,mats,builder,grid,atlas);
  let largest=0,centre,covered=0,high=-Infinity;
  const slopes=new Set();
  for(const [key,{pos,nrm,col,uv}]of builder.buckets){
    assert(['plasterClean','roofSoffit'].includes(key)||([3252,5013,5131,4046].includes(i)&&key==='winGlassModern'),key);
    assert([pos,nrm,col,uv].every(row=>row.every(Number.isFinite)));
    for(let k=0;k<pos.length;k+=9){
      const tri=[0,3,6].map(j=>pos.slice(k+j,k+j+3));
      const [x,y,z]=tri.map(v=>new THREE.Vector3(...v));
      const normal=y.sub(x).cross(z.sub(x));
      assert(normal.length()>1e-8 && normal.normalize().dot(new THREE.Vector3(...nrm.slice(k,k+3)))>.999);
      high=Math.max(high,...tri.map(p=>p[1]));
      if(key!=='roofSoffit')continue;
      const a=-area(tri);
      assert(a>0 && normal.y>0);
      slopes.add(normal.toArray().map(x=>Math.round(x*100)).join(','));
      covered+=a;
      if(a>largest){
        largest=a;
        centre=[0,2].map(j=>tri.reduce((s,p)=>s+p[j],0)/3);
      }
    }
  }
  if([5013,5131,4046].includes(i)){
    const glass=builder.buckets.get('winGlassModern');
    assert.equal(glass.pos.length,18*({5013:15,5131:2,4046:2}[i]));
    const solids=builder.buckets.get('plasterClean');
    if(i===5013){
      // A recessed paired entrance, two shop windows with transoms,
      // two measured upper windows and two side windows.
      const [x,z]=b.p[4],[u,v]=b.p[5],L=Math.hypot(u-x,v-z);
      const stations=[];
      for(let j=0;j<glass.pos.length;j+=18){
        const bounds=[0,3,6,9,12,15].map(k=>{
          const [a,y,c]=glass.pos.slice(j+k,j+k+3);
          return [((a-x)*(u-x)+(c-z)*(v-z))/L,y-7.58];
        });
        if(Math.min(...bounds.map(q=>q[0]))>5)stations.push(bounds);
      }
      assert.equal(stations.length,13);
      assert(Math.abs(Math.max(...stations.flat().map(q=>q[1]))-7.505)<.001);
      const entrance=[];
      for(let j=0;j<solids.pos.length;j+=3){
        const [a,y,c]=solids.pos.slice(j,j+3);
        const d=((a-x)*(v-z)-(c-z)*(u-x))/L;
        const t=((a-x)*(u-x)+(c-z)*(v-z))/L;
        if(Math.abs(d-.398)<.001)entrance.push(t);
      }
      assert(entrance.length===6 && Math.abs((Math.min(...entrance)+Math.max(...entrance))/2-2.06)<.001);
    }
    if(i===4046){
      const red=new THREE.Color('#942f38').toArray();
      const fascia=[];
      for(let k=0;k<solids.col.length;k+=3){
        if(red.every((v,j)=>solids.col[k+j]===v))fascia.push(solids.pos[k+1]);
      }
      assert(fascia.length>=24 && Math.abs(Math.max(...fascia)-Math.min(...fascia)-.35)<.001);
    }
  }
  if(i===3080||i===5584){
    const points=builder.buckets.get('plasterClean').pos;
    const edge=b.outerHall.face,a=p[edge],c=p[0],dx=c[0]-a[0],dz=c[1]-a[1],L=Math.hypot(dx,dz);
    const side=[];
    for(let k=0;k<points.length;k+=3){
      const x=points[k]-a[0],z=points[k+2]-a[1],y=points[k+1]-b.y0;
      side.push([(x*dx+z*dz)/L,(x*dz-z*dx)/L,y]);
    }
    if(i===3080){
      const inset=side.filter(([,d])=>Math.abs(d-.12)<.001);
      const stations=new Set(inset.map(([u])=>u.toFixed(2)));
      assert.deepEqual([...stations].sort(),['2.49','3.55','6.48','7.53','10.49','11.58'].sort());
      assert(inset.every(([,d,y])=>Math.abs(y-4.24)<.001||Math.abs(y-5.25)<.001));
    }else{
      const lifted=side.filter(([,d,y])=>Math.abs(d)<.001&&Math.abs(y-6.98)<.001);
      const stations=new Set(lifted.map(([u])=>(L-u).toFixed(2)));
      assert.deepEqual([...stations].sort(),['2.20','7.70']);
    }
  }
  if(i===3252){
    const glass=builder.buckets.get('winGlassModern');
    assert.equal(glass.pos.length,7*18);
    // Compare true station ranges with the two wider scan openings.
    // These are independent coordinates from civic-survey.json.
    const a=b.buFootprint[6],c=b.buFootprint[7],L=Math.hypot(c[0]-a[0],c[1]-a[1]);
    for(const [j,l,r] of [[1,5.26,6.31],[2,8.66,9.61]]){
      const u=[],y=[];
      for(let k=j*18;k<(j+1)*18;k+=3){
        const [x,t,z]=glass.pos.slice(k,k+3);
        u.push(((x-a[0])*(c[0]-a[0])+(z-a[1])*(c[1]-a[1]))/L);
        y.push(t+7);
      }
      assert(Math.abs(Math.min(...u)-l)<.13&&Math.abs(Math.max(...u)-r)<.13);
      assert(Math.abs(Math.min(...y)-1.70)<.13&&Math.abs(Math.max(...y)-2.70)<.13);
    }
  }
  assert(Math.abs(covered-flat(p))<.001);
  if(i===4493)assert(slopes.size>=7);
  else if(i===4164||i===3080)assert.equal(slopes.size,4);
  else if(i===5584)assert(slopes.size>=8);
  else assert.equal(slopes.size,arch?16:[6560,4150,4132,4161,5121,4100].includes(i)?3:rise&&i!==5128?2:1);
  if([4123,5132,5553,540,5648,5644,4100,2023,4046].includes(i)){
    const {col}=builder.buckets.get('roofSoffit');
    const tints=new Set();
    for(let k=0;k<col.length;k+=3)tints.add(col.slice(k,k+3).join(','));
    assert.equal(tints.size,i===4100?6:[2023,4046].includes(i)?2:3);
  }
  if(i===4150){
    // Isolate the highest part at the west end. The storage cells sit
    // under their own lower roof. Confirm all five curved setbacks.
    const {pos}=builder.buckets.get('roofSoffit');
    const caps=[],cells=[];
    for(let k=0;k<pos.length;k+=9){
      const heights=[1,4,7].map(offset=>pos[k+offset]-b.y0-.14);
      (Math.min(...heights)>45?caps:cells).push(...heights);
    }
    assert(caps.length && caps.every(y=>Math.abs(y-47)<.001));
    assert(Math.abs(Math.max(...cells)-37)<.001 && Math.abs(Math.min(...cells)-35)<.001);
    for(let j=7;j<p.length;j+=8){
      const a=p[j],c=p[(j+8)%p.length],d=p[j+4];
      const sag=d[1]-(a[1]+c[1])/2;
      assert(Math.abs(sag-1.15)<.01);
    }
  }
  if(measured||scanTop){
    assert.equal(b.estimate.source,'scan');
    assert(Math.abs(high-b.y0-(scanTop??measured[1]))<.001);
  }else assert(Math.abs(high-.14-b.y0-height)<.001);
  assert.equal(hit(down(...centre)),i);
  assert(grid.contains(...centre));
  console.log({i,covered,height,slopes:slopes.size});
  total+=covered;
}
// A two-slope cover over the first siding. No invented vertical
// supports can block the track, and the camera passes below 5 m.
{
  const b=all.find(q=>q.i===6569),builder=new BucketBuilder();
  assert.equal(b.c,'canopy');
  assert.equal(bu[b.i].ref,b.zbgis);
  assert.deepEqual(map.buildings[b.i].p,b.p);
  assert.deepEqual(links[b.i],['852422_2903/2.C']);
  buildLoD3Buildings([b],dem,mats,builder,grid,atlas);
  let covered=0,under=0,high=-Infinity;
  for(const [key,{pos,nrm,col,uv}]of builder.buckets){
    assert([pos,nrm,col,uv].every(row=>row.every(Number.isFinite)));
    for(let k=0;k<pos.length;k+=9){
      const tri=[0,3,6].map(j=>pos.slice(k+j,k+j+3));
      const [x,y,z]=tri.map(v=>new THREE.Vector3(...v));
      const normal=y.sub(x).cross(z.sub(x));
      assert(normal.length()>1e-8 && normal.normalize().dot(new THREE.Vector3(...nrm.slice(k,k+3)))>.999);
      high=Math.max(high,...tri.map(p=>p[1]));
      if(key!=='roofSoffit')continue;
      if(normal.y>0)covered-=area(tri);
      else under+=area(tri);
    }
  }
  assert(Math.abs(high-b.y0-7)<.001);
  assert(Math.abs(under-covered)<.001 && covered>flat(b.p));
  assert.equal(grid.ceilings.length,2);
  assert(Math.abs(grid.ceilings.reduce((a,q)=>a+flat(q.pts),0)-covered)<.001);
  const x=-1370,z=-975;
  assert.equal(hit(down(x,z)),b.i);
  assert(!grid.contains(x,z));
  assert(grid.ceilingAlong({x,z},{x,z})-dem.heightAt(x,z)>5);
}

// Three independent industrial sidings terminate west of the silos.
// Keep a clear 4 m corridor around each of the existing rail axes.
let tracks=0;
for(const {p}of osm.railways){
  const [a,c]=p.slice(-2);
  if(!a||Math.abs(c[0]+1435)>.8||Math.abs(c[1]+972)>6)continue;
  const dx=c[0]-a[0],dz=c[1]-a[1],L=Math.hypot(dx,dz);
  for(let k=0;k<=500;k++){
    const x=a[0]+dx*k/500,z=a[1]+dz*k/500;
    for(const d of [-2,0,2])assert(!grid.contains(x-d*dz/L,z+d*dx/L));
  }
  tracks++;
}
assert.equal(tracks,3);
for(const {x,z}of roadsideSlots)assert(!grid.contains(x,z));
for(const [x,z]of [...osm.trees,...cityTrees,...extraTrees])assert(!grid.contains(x,z));
console.log('Total projected area',total);

// Service roads can pass very close to industrial outbuildings. Sample
// both asphalt edges with the actual game widths, including necks.
import {streetProfile,streetWidthAt,applyRoadFits} from '../src/engine/roadFits.js';
applyRoadFits(osm);
for(const id of [20,69,493,560,584,594,598,606,689,700,714,735,739,878,969,970,1017]){
  const road=osm.roads[id],width=streetProfile(road)[1];
  assert.deepEqual(road.p,map.roads[id].p);
  for(let j=1;j<road.p.length;j++){
    const [x,z]=road.p[j-1],[u,v]=road.p[j],dx=u-x,dz=v-z,L=Math.hypot(dx,dz);
    const count=Math.ceil(4*L);
    for(let k=0;k<=count;k++){
      const a=x+k*dx/count,c=z+k*dz/count,hw=streetWidthAt(road,a,c,width)/2;
      for(const d of [-hw,0,hw])assert(!grid.contains(a-d*dz/L,c+d*dx/L),id);
    }
  }
}


// Covered loading bay at 4104_4. Vehicles can drive underneath. Cameras
// are constrained by the sloping cover and eight tapered brackets.
{
  const b=all.find(q=>q.i===6566),parent=all.find(q=>q.i===4104);
  const rec=records.find(q=>q.i===b.i);
  const builder=new BucketBuilder(),roofGrid=new SpatialCollisionGrid();
  assert.equal(b.c,'canopy');
  assert.equal(bu[b.i].ref,rec.ref);
  assert.deepEqual(map.buildings[b.i].p,b.p);
  assert.deepEqual(links[b.i],['852422_2752/2.C']);
  assert(atlas.photoKeys.includes('4104_4'));
  assert.deepEqual(parent.p.slice(4,6),[b.p[0],b.p[3]]);
  buildLoD3Buildings([b],dem,mats,builder,roofGrid,atlas);
  let covered=0,under=0,high=-Infinity,low=Infinity;
  for(const [key,{pos,nrm,col,uv}]of builder.buckets){
    assert([pos,nrm,col,uv].every(row=>row.every(Number.isFinite)));
    for(let k=0;k<pos.length;k+=9){
      const tri=[0,3,6].map(j=>pos.slice(k+j,k+j+3));
      const [x,y,z]=tri.map(v=>new THREE.Vector3(...v));
      const normal=y.sub(x).cross(z.sub(x));
      assert(normal.length()>1e-8 && normal.normalize().dot(new THREE.Vector3(...nrm.slice(k,k+3)))>.999);
      high=Math.max(high,...tri.map(p=>p[1]));
      low=Math.min(low,...tri.map(p=>p[1]));
      if(key!=='roofSoffit')continue;
      if(normal.y>0)covered-=area(tri);
      else under+=area(tri);
    }
  }
  assert(Math.abs(covered-flat(b.p))<.001 && Math.abs(covered-under)<.001);
  assert(Math.abs(high-b.y0-b.h)<.001);
  assert(Math.abs(high-low-b.canopyDepth)<.001);
  assert.equal(roofGrid.ceilings.length,9);
  for(const {pts}of roofGrid.ceilings){
    const [x,z]=[0,1].map(k=>pts.reduce((a,p)=>a+p[k],0)/pts.length);
    assert(!roofGrid.contains(x,z));
    assert(roofGrid.ceilingAlong({x,z},{x,z})-dem.heightAt(x,z)>3.5);
    assert.equal(hit(down(x,z)),b.i);
  }
  console.log('4104_4 open loading bay',covered,'m², 8 supports');
}
