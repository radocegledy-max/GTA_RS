import {applyRoadFits} from '../src/engine/roadFits.js';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {addPassage,prepareDriveBays,driveBaySupports} from '../src/engine/passage.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import west from '../src/data/sobotka-roads.json' with {type:'json'};
import assert from 'node:assert/strict';
import {SpatialCollisionGrid,BucketBuilder} from '../src/engine/city.js';
import {VEHICLE_SPECS,createVehicleGround} from '../src/engine/vehicles.js';
import {vehicleHull,driveStep,safePlacement,exitSpot,canOccupy} from '../src/engine/drivingCollision.js';
import {advanceVehicle,parkVehicle} from '../src/engine/traction.js';
import {world,inWorld,clampToWorld} from '../src/engine/worldBounds.js';

const open=new SpatialCollisionGrid();
function car(spec=VEHICLE_SPECS[1],x=0,z=0,heading=0){
  const v={spec,pos:{x,z},heading,hull:vehicleHull(spec)};
  parkVehicle(v);
  return v;
}
function drive(v,seconds,pedal,turn=0,brake=false,hz=60,g=open){
  for(let n=0;n<Math.round(seconds*hz);n++)advanceVehicle(g,v,pedal,turn,brake,1/hz);
}
const close=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b);
const axle=v=>[v.pos.x-v.spec.wheelbase*.5*Math.sin(v.heading),v.pos.z-v.spec.wheelbase*.5*Math.cos(v.heading)];

test('Walking-speed taps, release and emergency braking stop all four models and never creep',()=>{
  for(const spec of VEHICLE_SPECS)for(const dir of [-1,1]){
    const v=car(spec);
    drive(v,.25,dir);
    assert.ok(dir*v.speed>.65 && Math.abs(v.speed)<1.6);
    drive(v,1,0);
    assert.equal(v.speed,0);
    assert.ok(Math.abs(v.pos.z)<.7);
    const stop={...v.pos};
    drive(v,.7,0,1);
    assert.deepEqual(v.pos,stop);
    assert.equal(v.heading,0);
    drive(v,1,dir);
    drive(v,.7,dir,0,true);
    assert.equal(v.speed,0);
    drive(v,1,-dir);
    parkVehicle(v);
    assert.equal(v.steerAngle,0);
    assert.equal(v.speed,0);
    assert.equal(v.shiftTime,0);
  }
});

test('Braking pauses at zero before reverse and releasing the brake keeps the car stopped',()=>{
  for(const hz of [20,30,60,144]){
    for(const dir of [-1,1]){
      const v=car();
      v.speed=dir*5.75;
      drive(v,.6,-dir,0,false,hz);
      assert.equal(v.speed,0);
      close(v.pos.z,dir*1.4375,.001);
      const stopped=v.pos.z;
      drive(v,.8,-dir,0,false,hz);
      assert.ok(v.speed*dir<0);
      drive(v,.8,0,0,true,hz);
      assert.equal(v.speed,0);
      assert.ok((v.pos.z-stopped)*dir<0);
    }
    const v=car();
    v.speed=.4;
    drive(v,.1,-1,0,false,hz);
    drive(v,1,0,0,false,hz);
    assert.equal(v.speed,0);
    assert.ok(v.pos.z>=0 && v.pos.z<.01);
    drive(v,6,-1,0,false,hz);
    close(v.speed,-6.2);
  }
});

test('The rear axle rolls without lateral slip and retraces its arc in reverse',()=>{
  for(const spec of VEHICLE_SPECS){
    const v=car(spec,5,7,.35);
    const [x,z]=axle(v);
    for(let i=0;i<80;i++){
      const before=axle(v),angle=v.heading;
      driveStep(open,v,.11,.022);
      const after=axle(v),mid=(angle+v.heading)*.5;
      close((after[0]-before[0])*Math.cos(mid)-(after[1]-before[1])*Math.sin(mid),0);
    }
    driveStep(open,v,-8.8,-1.76);
    close(v.heading,.35);
    close(axle(v)[0],x);
    close(axle(v)[1],z);
    for(const dir of [-1,1]){
      const a=car(spec);
      drive(a,1,dir,1);
      assert.ok(dir*a.heading>0);
      drive(a,.2,dir,0);
      assert.equal(a.steerAngle,0);
    }
  }
});

test('Full steering at 100 km/h stays within tyre grip and the handbrake adds no extra yaw',()=>{
  for(const spec of VEHICLE_SPECS)for(const brake of [true,false]){
    const v=car(spec);
    v.speed=100/3.6;
    for(let i=0;i<90;i++){
      const angle=v.heading,before=v.speed;
      advanceVehicle(open,v,1,1,brake,1/120);
      const lat=(v.heading-angle)*120*(before+v.speed)*.5;
      assert.ok(lat>=0&&lat<=10.401);
    }
    assert.ok(v.heading>.14 && v.heading<.42);
  }
});

test('Driving and steering response agree between slow and fast renderers',()=>{
  const move=hz=>{
    const v=car();
    drive(v,2,1,0,false,hz);
    drive(v,1,1,.65,false,hz);
    drive(v,.5,0,-.7,false,hz);
    drive(v,.5,-1,0,false,hz);
    return v;
  };
  const expected=move(120);
  for(const hz of [20,24,30,60,90,144]){
    const v=move(hz);
    close(v.heading,expected.heading,.006);
    close(v.pos.x,expected.pos.x,.09);
    close(v.pos.z,expected.pos.z,.09);
    close(v.speed,expected.speed,.04);
  }
});

test('Blocked acceleration cannot scrub sideways along an oblique wall in either direction',()=>{
  const g=new SpatialCollisionGrid();
  g.addOrientedBox(0,-5,80,5,0);
  for(const dir of [-1,1]){
    const v=car(VEHICLE_SPECS[2],0,6,(dir===1?Math.PI:0)+.7);
    drive(v,3,dir,0,false,60,g);
    assert.equal(v.speed,0);
    const at={...v.pos};
    drive(v,3,dir,1,false,60,g);
    assert.equal(v.speed,0);
    close(v.pos.x,at.x,.001);
    close(v.pos.z,at.z,.001);
    drive(v,1,-dir,0,false,60,g);
    assert.ok(v.pos.z>at.z+.7);
  }
});

test('World edges stop the vehicle and remain escapable in reverse',()=>{
  for(const [x,z,yaw] of [[-1e4,0,-Math.PI/2],[1e4,0,Math.PI/2],[0,-1e4,Math.PI],[0,1e4,0]]){
    const [a,b]=clampToWorld(x,z);
    const v=car(VEHICLE_SPECS[1],a,b,yaw);
    drive(v,2,1);
    assert.equal(v.speed,0);
    close(v.pos.x,a);
    close(v.pos.z,b);
    drive(v,1,-1);
    assert.ok(v.speed<0 && inWorld(v.pos.x,v.pos.z));
    const pick=safePlacement(open,a+Math.sin(yaw),b+Math.cos(yaw),yaw,v.hull);
    assert.ok(pick&&inWorld(pick.x,pick.z));
    const spot=exitSpot(open,car(v.spec,a,b,yaw-Math.PI/2));
    assert.ok(spot&&inWorld(spot.x,spot.z));
  }
});

// OpenStreetMap contributors. Cukrovarská 8662358 / 1443224027 /
// 8662359 across the former western boundary, then into Sobôtka (22886249).
test('Cukrovarská and Sobôtka remain steerable beyond the old -1920 m limit',()=>{
  const v=car(VEHICLE_SPECS[1],-1888.3,-656,Math.atan2(-36.4,-15.5));
  drive(v,4,1);
  assert.ok(v.pos.x<-1920 && v.speed>16);
  drive(v,.35,0,-.1);
  assert.ok(v.heading<Math.atan2(-36.4,-15.5));
  drive(v,2,0,0,true);
  assert.equal(v.speed,0);
  assert.ok(v.pos.x<-1950 && inWorld(v.pos.x,v.pos.z));
  const w=car(VEHICLE_SPECS[0],-2471.9,-653.3,Math.atan2(-85.9,15.4));
  drive(w,4,1);
  drive(w,2,0,0,true);
  assert.equal(w.speed,0);
  assert.ok(w.pos.x<-2515 && w.pos.x>-2564.4);
  drive(w,1,-1,.3);
  assert.ok(w.speed<0&&w.heading<Math.atan2(-85.9,15.4));
});

test('Wheel contacts follow rendered deck, curb, and YXZ slopes without hovering over the terrain',()=>{
  const dem={heightAt:()=>0,span:4032,res:129};
  const builder=new BucketBuilder();
  // Bank rising on the left tyre track, ramp rising in the travel direction.
  const point=(x,z)=>[x,1+.03*x+.05*z,z];
  const quad=(key,point)=>builder.addQuad(key,point(-12,-12),point(-12,12),point(12,12),point(12,-12),
    [0,0],[1,0],[1,1],[0,1],[0,1,0]);
  quad('roadPlain',point);
  quad('sidewalk',(x,z)=>[x+20,2,z]);
  const root=new THREE.Group();
  const materials={roadPlain:new THREE.MeshBasicMaterial(),sidewalk:new THREE.MeshBasicMaterial()};
  root.add(builder.buildMeshes(materials));
  const g=createVehicleGround(root,materials,dem);
  close(g.heightAt(14,0),2);
  close(g.heightAt(-15,0),0);
  close(g.heightAt(0,0),1,1e-6);
  for(const heading of [0,.5,-1,Math.PI]){
    const v=car(VEHICLE_SPECS[2],.2,-.4,heading),p=g.pose(v);
    close(p.y,point(.2,-.4)[1],1e-6);
    close(Math.tan(p.slopePitch),-.03*Math.sin(heading)-.05*Math.cos(heading),1e-6);
    close(Math.tan(p.slopeRoll),.03*Math.cos(heading)-.05*Math.sin(heading),1e-6);
  }
});

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
test('Driving clearance across the street network, including the western survey',()=>{
  const osm=read('rimavska-sobota-osm'),models=read('rs-buildings-3d'),grid=new SpatialCollisionGrid();
  const dem=new DemField(read('rimavska-sobota-dem'));
  addOutbuildings(models,osm.buildings,dem);
  prepareDriveBays(models);
  for(const b of models){
    if(b.i===4529)addPassage(b,{addQuad(){},addTri(){}},grid);
    else if(b.c==='canopy')driveBaySupports(b,{addQuad(){}},grid,b.y0+b.h-.42);
    else grid.addPolygon(b.p);
  }
  for(const {id,p} of west.adjustments)osm.roads[id].p=p;
  osm.roads.push(...west.roads);
  applyRoadFits(osm);
  const carHull=vehicleHull(VEHICLE_SPECS[2]);
  const longHull=vehicleHull({width:2.55,length:8});
  const counts={segments:0,samples:0,truckChecks:0,serviceEnds:0};
  const issues=[];
  for(const [id,r] of osm.roads.entries()){
    if(r.t==='pedestrian')continue;
    for(let i=1;i<r.p.length;i++){
      const [x,z]=r.p[i-1],[u,v]=r.p[i],dx=u-x,dz=v-z;
      const n=Math.ceil(Math.hypot(dx,dz)/.75),heading=Math.atan2(dx,dz);
      let checked=false,blocked=false;
      for(let j=0;j<n;j++){
        const t=(j+.5)/n,a=x+t*dx,b=z+t*dz;
        if(!inWorld(a,b))continue;
        counts.samples++;
        if(!checked){
          counts.segments++;
          checked=true;
          for(const hull of [carHull,longHull]){
            const p=safePlacement(grid,a,b,heading,hull);
            assert.ok(p&&canOccupy(grid,p.x,p.z,heading,hull),'placement '+id);
            assert.ok(exitSpot(grid,{pos:p,heading,hull}),'exit '+id);
          }
          counts.truckChecks++;
        }
        if(!canOccupy(grid,a,b,heading,carHull))blocked=true;
      }
      if(!blocked)continue;
      if(r.t==='service'&&!r.source&&![279,623,702,989,991,993,995].includes(id))counts.serviceEnds++;
      else issues.push([id,i,r.n]);
    }
  }
  // Old OSM service stubs often terminate at a garage door or even
  // inside a building. They stay physical obstacles, not through lanes.
  console.log(counts);
  assert.ok(counts.samples>180000);
  assert.deepEqual(issues,[]);
});

test('Drive-through bays have a physical ceiling, posts and no solid wall across their lanes',()=>{
  const models=read('rs-buildings-3d'),osm=read('rimavska-sobota-osm');
  const dem=new DemField(read('rimavska-sobota-dem'));
  for(const {id,p} of west.adjustments)osm.roads[id].p=p;
  const routes=[[2019,279,10],[3216,623,1],[4266,702,2],[5414,989,1],
    [4880,991,1],[4880,993,1],[4880,995,1]];
  prepareDriveBays(models);
  for(const [id,index,edge] of routes){
    const b=models.find(m=>m.i===id),builder=new BucketBuilder(),grid=new SpatialCollisionGrid();
    assert.equal(b.c,'canopy');
    const mats=new Proxy({}, {get(target,key){return target[key]??=new THREE.MeshStandardMaterial()}});
    buildLoD3Buildings([b],dem,mats,builder,grid,null);
    const [a,c]=osm.roads[index].p.slice(edge-1,edge+1);
    const dx=c[0]-a[0],dz=c[1]-a[1],distance=Math.hypot(dx,dz);
    const v=car(VEHICLE_SPECS[2],a[0],a[1],Math.atan2(dx,dz));
    const soffit=builder.buckets.get('roofSoffit');
    const roof=grid.ceilingAlong(v.pos,{x:c[0],z:c[1]});
    assert.ok(soffit&&soffit.pos.length>0&&Number.isFinite(roof));
    for(let i=1;i<soffit.pos.length;i+=3)close(soffit.pos[i],roof);
    assert.ok(grid.solidCells.size>0);
    for(let i=0;i<80;i++){
      assert.ok(roof-dem.surfaceAt(v.pos.x,v.pos.z)>3.6,'clearance '+id);
      assert.equal(driveStep(grid,v,distance/80,0),0,'blocked '+id);
    }
    assert.equal(driveStep(grid,v,-distance,0),0);
    close(v.pos.x,a[0]);close(v.pos.z,a[1]);
  }
  for(const id of [3106,4227,4235])assert.notEqual(models.find(b=>b.i===id).c,'canopy');
});

test('Fitted approaches preserve every shared junction and the original source way',()=>{
  const osm=read('rimavska-sobota-osm');
  for(const {id,p} of west.adjustments)osm.roads[id].p=p;
  osm.roads.push(...west.roads);
  // The western extension retains the pre-alignment OSM trace as sourceP.
  // Junctions, however, must match the playable network as it was before fit().
  const original=osm.roads.map(r=>structuredClone(r.sourceP??r.p));
  const old=osm.roads.map(r=>structuredClone(r.p));
  const uses=new Map();
  for(const p of old)for(const key of new Set(p.map(String)))uses.set(key,1+(uses.get(key)??0));
  applyRoadFits(osm);
  const fitted=osm.roads.filter(r=>r.fitted);
  assert.equal(fitted.length,44);
  assert.ok(osm.roads[197].fitted&&osm.roads[323].fitted);
  assert.ok(osm.roads[141].fitted);
  assert.deepEqual(osm.roads[141].neck,[3.15,27,42,-1068.79,908.52]);
  assert.deepEqual(osm.roads[584].p[1],osm.roads[583].p[0]);
  assert.ok(osm.roads[1073].fitted);
  // Both ways still join at either side of the measured car-wash bay.
  const moved=new Map([['-1482.4,-522.7','-1482.53,-520.6'],['-1475.7,-522.3','-1475.83,-520.2']]);
  assert.deepEqual(osm.roads[729].p,[osm.roads[695].p.at(-1),osm.roads[695].p[0]]);
  for(const [id,r] of osm.roads.entries()){
    if(!r.fitted)continue;
    assert.deepEqual(r.sourceP,original[id]);
    const nodes=new Set(r.p.map(String));
    for(const key of old[id].map(String))if(uses.get(key)>1)assert.ok(nodes.has(moved.get(key)??key),'junction '+id+': '+key);
  }
  const once=JSON.stringify(fitted);
  applyRoadFits(osm);
  assert.equal(JSON.stringify(osm.roads.filter(r=>r.fitted)),once);
});

test('All cars can drive, brake and reverse past the old south boundary on Dúžavská cesta',()=>{
  const [a,b]=read('rimavska-sobota-osm').roads[35].p.slice(8,10);
  const yaw=Math.atan2(b[0]-a[0],b[1]-a[1]);
  const dem=new DemField(read('rimavska-sobota-dem'));
  for(const spec of VEHICLE_SPECS){
    const v=car(spec,a[0],a[1],yaw);
    for(let i=0;i<600&&v.pos.z<1926;i++)advanceVehicle(open,v,1,0,false,1/60);
    assert.ok(v.pos.z>1925&&v.speed>10);
    drive(v,3,0,0,true);
    assert.equal(v.speed,0);
    assert.ok(inWorld(v.pos.x,v.pos.z));
    assert.ok(Number.isFinite(dem.heightAt(v.pos.x,v.pos.z)));
    drive(v,1,-1);
    assert.ok(v.speed<0&&v.pos.z>1920);
  }
  // Kurinec now extends the game beyond the old orthophoto boundary.
  close(clampToWorld(a[0],4000)[1],4000);
  assert.equal(world.south,4880);
  close(clampToWorld(a[0],world.south)[1],world.south-96);
  assert.ok(!inWorld(a[0],world.south-95));
});

test('City turns tighten under throttle without losing fine steering or reversing yaw',()=>{
  for(const spec of VEHICLE_SPECS)for(const dir of [-1,1]){
    for(const kmh of [30,50]){
      const v=car(spec);
      v.speed=kmh/3.6;
      for(let i=0;i<200 && Math.abs(v.heading)<Math.PI/2;i++){
        const a=v.heading,s=v.speed;
        advanceVehicle(open,v,1,dir,false,1/120);
        const lat=Math.abs(v.heading-a)*(s+v.speed)*60;
        assert.ok(lat<=10.401);
        assert.ok(v.speed>5);
      }
      assert.ok(v.heading*dir>=Math.PI/2);
      assert.ok(v.pos.x*dir>4 && v.pos.z<(kmh===30?5:11),spec.id+' '+kmh);
      const exitSpeed=v.speed;
      drive(v,.1,1);
      assert.ok(v.speed>exitSpeed);
      close(v.steering,0);
    }
    const v=car(spec);
    v.speed=50/3.6;
    drive(v,.25,1,dir*.4);
    assert.ok(v.speed>=50/3.6 && dir*v.heading>0);
    drive(v,.1,1);
    close(v.steering,0);
    const reverse=car(spec);
    reverse.speed=-3;
    drive(reverse,.25,-1,dir);
    assert.ok(reverse.speed < -3 && reverse.heading*dir<-.14);
  }
});

test('City steering, straightening and counter-steering stay consistent at 10–120 fps',()=>{
  for(const spec of VEHICLE_SPECS){
    const sample=hz=>{
      const v=car(spec);v.speed=50/3.6;
      drive(v,.3,1,1,false,hz);
      assert.ok(v.heading>.17);
      drive(v,.3,1,-1,false,hz);
      assert.equal(v.steering,-1);
      drive(v,.1,0,0,false,hz);
      assert.equal(v.steering,0);
      return v;
    };
    const expected=sample(120);
    for(const hz of [10,20,30,60]){
      const actual=sample(hz);
      close(actual.pos.x,expected.pos.x,.01);
      close(actual.pos.z,expected.pos.z,.01);
      close(actual.heading,expected.heading,.001);
    }
  }
});

test('Measured service station keeps the road through its two pump roofs accessible',async()=>{
  const models=read('rs-buildings-3d'),osm=read('rimavska-sobota-osm');
  const dem=new DemField(read('rimavska-sobota-dem'));
  const {useMeasuredHeights}=await import('../src/engine/surveyHeights.js');
  useMeasuredHeights(models,read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates'));
  const buildings=models.filter(b=>b.coveredLink47);
  assert.deepEqual(buildings.map(b=>b.i).sort(),[3216,3901,3919]);
  const builder=new BucketBuilder(),grid=new SpatialCollisionGrid();
  buildLoD3Buildings(buildings,dem,{},builder,grid,null);
  const [a,c]=osm.roads[623].p;
  const dx=c[0]-a[0],dz=c[1]-a[1],distance=Math.hypot(dx,dz);
  for(const spec of VEHICLE_SPECS){
    const v=car(spec,a[0],a[1],Math.atan2(dx,dz));
    const roof=grid.ceilingAlong(v.pos,{x:c[0],z:c[1]});
    assert.ok(Number.isFinite(roof));
    for(let i=0;i<80;i++){
      assert.ok(roof-dem.surfaceAt(v.pos.x,v.pos.z)>3.6);
      assert.equal(driveStep(grid,v,distance/80,0),0,'station lane '+spec.name);
    }
    assert.equal(driveStep(grid,v,-distance,0),0);
    close(v.pos.x,a[0]);close(v.pos.z,a[1]);
  }
});
