// node scripts/driving_audit.mjs [--details] [--baseline]
// Samples centre and both kerbs every <=0.75 m. Uses the production
// collision builders, including landmark walls, stairs and through-bays.
// Baseline keeps the original lane widths and axes before applyRoadFits.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {garageTreeCollisions} from '../src/engine/garageTrees112.js';
import {SpatialCollisionGrid,buildRimavskaSobotaCity} from '../src/engine/city.js';
import {VEHICLE_SPECS,createVehicleGround} from '../src/engine/vehicles.js';
import {vehicleHull,canOccupy,safePlacement,exitSpot} from '../src/engine/drivingCollision.js';
import {inWorld} from '../src/engine/worldBounds.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {buildRimavskaSobotaLandmarks} from '../src/engine/landmarks.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {fitFronts} from '../src/engine/photoGeometry.js';
import {DemField} from '../src/engine/dem.js';
import {applyRoadFits,streetProfile,streetWidthAt} from '../src/engine/roadFits.js';
import west from '../src/data/sobotka-roads.json' with {type:'json'};

const baseline=process.argv.includes('--baseline'),details=process.argv.includes('--details');
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const osm=read('rimavska-sobota-osm'),dem=new DemField(read('rimavska-sobota-dem'));
for(const {id,p} of west.adjustments)osm.roads[id].p=p;
osm.roads.push(...west.roads);
osm.waterways.push(...west.waterways);
if(!baseline)applyRoadFits(osm);
const models=read('rs-buildings-3d'),bu=read('rs-bu'),atlas=read('rs-scan-facades');
addOutbuildings(models,osm.buildings,dem);
useMeasuredHeights(models,bu,atlas.facades,read('rs-height-estimates'));

// Stub just the texture painters. Keep the actual road surface meshes to
// measure all four contacts, but discard building vertices after collision.
const ctx=new Proxy({measureText:()=>({width:90}),createRadialGradient:()=>({addColorStop(){}})},
  {get:(target,key)=>target[key]??(()=>{})});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const mats=new Proxy({}, {get(target,key){return target[key]??=new THREE.MeshStandardMaterial({name:key,map:new THREE.Texture()})}});
const {colliders}=buildRimavskaSobotaLandmarks(new THREE.Scene(),dem,mats,null,bu[2351]?.h ?? 5);
const grid=new SpatialCollisionGrid();
garageTreeCollisions(grid);
for(const c of colliders)grid.addBox(c);
const scan=fitFronts(models,atlas,()=>{});
const builder={addQuad(){},addTri(){},addPanel(){}};
for(const b of models)buildLoD3Buildings([{...b,s:null}],dem,mats,builder,grid,scan);
const {cityRoot}=buildRimavskaSobotaCity(new THREE.Scene(),osm,dem,mats);
const ground=createVehicleGround(cityRoot,mats,dem);
const testCar={spec:VEHICLE_SPECS[2],pos:{}};
const probes=[...VEHICLE_SPECS,{id:'8mTruckFootprint',width:2.55,length:8}];
const stats=probes.map(spec=>({id:spec.id,hull:vehicleHull(spec),blocked:0,edge:0,
  ways:new Set(),noOption:0,failedExit:0,failedPlacement:0}));
function area(){return {samples:0,metres:0,axisInside:0,edgeInside:0,bumpsOver14cm:0,blockedSUV:0};}
const city=area(),south=area(),offenders=[],critical=[];
let segments=0,ways=0,placements=0;
for(const [id,r] of osm.roads.entries()){
  const [,width,,,drivable]=streetProfile(r);
  if(!drivable)continue;
  const local=area();
  let last;
  for(let j=1;j<r.p.length;j++){
    const [x,z]=r.p[j-1],[u,v]=r.p[j],dx=u-x,dz=v-z,L=Math.hypot(dx,dz);
    const steps=Math.ceil(L/.75),angle=Math.atan2(dx,dz),nx=dz/L,nz=-dx/L;
    let first=true;
    for(let k=0;k<steps;k++){
      const t=(k+.5)/steps,px=x+dx*t,pz=z+dz*t;
      if(!inWorld(px,pz)){last=undefined;continue;}
      const edge=streetWidthAt(r,px,pz,width)/2;
      const inside=Number(grid.contains(px,pz));
      const kerbs=Number(grid.contains(px+nx*edge,pz+nz*edge))+Number(grid.contains(px-nx*edge,pz-nz*edge));
      testCar.pos.x=px;testCar.pos.z=pz;testCar.heading=angle;
      const {y,slopePitch,slopeRoll}=ground.pose(testCar);
      assert.ok(Number.isFinite(y+slopePitch+slopeRoll),'Non-finite contact on '+id);
      const offset=y-dem.surfaceAt(px,pz);
      const jump=last!==undefined&&Math.abs(offset-last)>.14;
      last=offset;
      if(first)segments++;
      let blockedSUV=0;
      for(const [a,s] of stats.entries()){
        if(!canOccupy(grid,px,pz,angle,s.hull)){
          s.blocked++;s.ways.add(id);
          if(a===2)blockedSUV=1;
          const off=Math.max(0,edge-s.hull.w);
          if(![-off,-off/2,off/2,off].some(d=>canOccupy(grid,px+nx*d,pz+nz*d,angle,s.hull)))s.noOption++;
        }
        // Place the vehicle against each kerb with its body inside the lane.
        const lateral=Math.max(0,edge-s.hull.w);
        for(const d of [-lateral,lateral])if(!canOccupy(grid,px+nx*d,pz+nz*d,angle,s.hull))s.edge++;
        if(first){
          placements++;
          const spot=safePlacement(grid,px,pz,angle,s.hull);
          if(!spot||!canOccupy(grid,spot.x,spot.z,angle,s.hull))s.failedPlacement++;
          else if(!exitSpot(grid,{hull:s.hull,heading:angle,pos:spot}))s.failedExit++;
        }
      }
      for(const a of pz>1920?[city,south,local]:[city,local]){
        a.samples++;a.metres+=L/steps;a.axisInside+=inside;a.edgeInside+=kerbs;
        a.bumpsOver14cm+=Number(jump);a.blockedSUV+=blockedSUV;
      }
      first=false;
    }
  }
  if(local.samples)ways++;
  if(local.blockedSUV||local.axisInside||local.edgeInside||local.bumpsOver14cm){
    const row={id,name:r.n,type:r.t,...local,metres:Math.round(local.metres)};
    if(local.bumpsOver14cm || (local.blockedSUV&&r.t!=='service') ||
      (r.fitted&&(local.blockedSUV||local.edgeInside||local.axisInside)))critical.push(row);
    offenders.push(row);
  }
}
for(const a of [city,south])a.metres=Math.round(a.metres*10)/10;
const vehicles=stats.map(({hull,ways,...s})=>({...s,ways:ways.size}));
console.log(JSON.stringify({baseline,ways,segments,placements,indexBytes:ground.indexBytes,
  city,south,vehicles,waysWithAxisInside:offenders.filter(r=>r.axisInside).map(r=>r.id),
  waysWithEdgeInside:offenders.filter(r=>r.edgeInside).length,critical},null,2));
if(details)for(const row of offenders)console.log(JSON.stringify(row));
assert.ok(city.samples>180000 && south.samples>1000);
assert.ok(vehicles.every(v=>!v.failedPlacement&&!v.failedExit),'Vehicle placement or exit failed');
if(!baseline)assert.equal(critical.length,0,'Review fitted approaches or surface seams');
