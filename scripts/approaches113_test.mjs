import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {applyRoadFits,streetProfile} from '../src/engine/roadFits.js';
import {terminal58} from '../src/engine/industrial58.js';
import {SpatialCollisionGrid} from '../src/engine/city.js';
import {canOccupy,vehicleHull} from '../src/engine/drivingCollision.js';
import {VEHICLE_SPECS} from '../src/engine/vehicles.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {fitFronts} from '../src/engine/photoGeometry.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const osm=read('rimavska-sobota-osm'),dem=new DemField(read('rimavska-sobota-dem'));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
const mats=new Proxy({},{get:(_,name)=>({name})});
addOutbuildings(models,osm.buildings,dem);
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const scan=fitFronts(models,atlas,()=>{});
const grid=new SpatialCollisionGrid(),builder={addTri(){},addQuad(){},addPanel(){}};
for(const i of [3081,3082,3114,3115]){
  const b=models.find(q=>q.i===i);
  buildLoD3Buildings([{...b,s:null}],dem,mats,builder,grid,scan);
}
for(const [x,z,r] of terminal58.buses)grid.addOrientedBox(x,z,5.6,1.35,r);
for(const [x,z,w,d,r] of terminal58.islands)grid.addOrientedBox(x,z,w*.5,d*.5,r);
applyRoadFits(osm);
function probe(p,width){
  let blocked=0,inSolid=0,edge=0;
  for(let i=1;i<p.length;i++){
    const [a,b]=p[i-1],[u,v]=p[i],d=Math.hypot(u-a,v-b),yaw=Math.atan2(u-a,v-b);
    const n=Math.ceil(d*10);
    for(let k=0;k<=n;k++){
      const x=a+(u-a)*k/n,z=b+(v-b)*k/n;
      for(const sign of [-1,1])edge+=Number(grid.contains(x+sign*Math.cos(yaw)*width/2,z-sign*Math.sin(yaw)*width/2));
      inSolid+=Number(grid.contains(x,z));
      if(VEHICLE_SPECS.some(s=>!canOccupy(grid,x,z,yaw,vehicleHull(s))))blocked++;
    }
  }
  return {blocked,inSolid,edge};
}
for(const id of [197,323]){
  const road=osm.roads[id],width=streetProfile(road)[1];
  assert.ok(road.fitted);
  const old=probe(road.sourceP,width),now=probe(road.p,width);
  assert.ok(old.inSolid>25&&old.blocked>25);
  console.log(id,old,now);
  assert.deepEqual(now,{blocked:0,inSolid:0,edge:0});
}
const apron=osm.roads[323].apron;
for(const [i,[x,z]] of apron.entries()){
  const [u,v]=apron[(i+1)%apron.length];
  for(let j=0;j<=250;j++)assert.ok(!grid.contains(x+(u-x)*j/250,z+(v-z)*j/250));
}
