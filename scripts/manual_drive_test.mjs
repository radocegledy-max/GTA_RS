import assert from 'node:assert/strict';
import {test} from 'node:test';
import {SpatialCollisionGrid} from '../src/engine/city.js';
import {VEHICLE_SPECS} from '../src/engine/vehicles.js';
import {vehicleHull} from '../src/engine/drivingCollision.js';
import {driveManual,parkVehicle} from '../src/engine/traction.js';
import {driveTimeline} from '../src/engine/driveTimeline.js';
const grid=new SpatialCollisionGrid();
function car(spec,kmh){
  const v={spec,pos:{x:0,z:0},heading:0,hull:vehicleHull(spec)};
  parkVehicle(v);
  v.speed=kmh/3.6;
  return v;
}
function drive(v,secs,pedal,turn=0,hz=60,extra={}){
  for(let i=0;i<Math.round(secs*hz);i++)driveManual(grid,v,{pedal,turn,...extra},1/hz);
}

test('A delayed steering tap survives a blocked render without extending the frame',()=>{
  for(const s of VEHICLE_SPECS)for(const dir of [-1,1])for(const dt of [.2,1/15,1/60]){
    const v=car(s,30),timeline=driveTimeline(()=>1000);
    const neutral={pedal:1,turn:0};
    let simulated=0,held=0;
    timeline.step(750,0,neutral,()=>assert.fail());
    timeline.push(750,{...neutral,turn:dir});
    timeline.push(800,neutral);
    timeline.step(1000,dt,neutral,(state,t)=>{
      simulated+=t;
      if(state.turn)held+=t;
      driveManual(grid,v,state,t);
    });
    assert.ok(Math.abs(simulated-dt)<1e-8);
    assert.ok(Math.abs(held-Math.min(.05,dt))<1e-8);
    drive(v,.1,1);
    assert.ok(v.heading*dir>(dt>=.05?Math.PI/180:0));
    assert.equal(v.steerAngle,0);
  }
});

test('A stalled frame preserves the ratio of opposing taps, then releases both',()=>{
  const timeline=driveTimeline(()=>1000),segments=[];
  timeline.push(500,1);
  timeline.push(800,-1);
  timeline.push(900,0);
  timeline.step(1000,.2,0,(s,t)=>segments.push([s,Math.round(t*1000)]));
  timeline.step(1050,.05,0,(s,t)=>segments.push([s,Math.round(t*1000)]));
  assert.deepEqual(segments,[[1,150],[-1,50],[0,50]]);
});

test('Forward driving without Shift accelerates briskly, coasts when lifted and brakes crisply',()=>{
  for(const s of VEHICLE_SPECS){
    const v=car(s,0),fast=car(s,0);
    drive(v,2,1);
    drive(fast,2,1,0,60,{boost:true});
    assert.ok(v.speed*3.6>60 && fast.speed>v.speed);
    const start=v.speed;
    drive(v,1,0);
    assert.ok(v.speed<start && v.speed>start-3.5);
    drive(v,.1,-1);
    assert.ok(v.speed<start-1.0);
    drive(v,2,0,0,60,{brake:true});
    assert.equal(v.speed,0);
    drive(v,1,-1,1);
    assert.ok(v.heading<-.3 && v.speed<-4);
  }
});
test('90-degree left and right turns accelerate under power, turn crisply, and switch direction promptly',()=>{
  for(const s of VEHICLE_SPECS)for(const hz of [5,10,30,60,120])for(const dir of [-1,1]){
    for(const kmh of [20,40,50,70]){
      const v=car(s,kmh);
      drive(v,1.1,1,dir,hz);
      assert.ok(v.heading*dir>Math.PI*.5 && v.heading*dir<2.6);
      assert.ok(v.speed*3.6>kmh+15);
      const h=v.heading;
      drive(v,.35,1,-dir,hz);
      assert.ok((v.heading-h)*dir<-.32);
      drive(v,.2,1,0,hz);
      assert.equal(v.steerAngle,0);
    }
  }
});
test('Normal and boosted steering have the same gain. Parking remains optional.',()=>{
  for(const spec of VEHICLE_SPECS){
    const a=car(spec,40),b=car(spec,40),c=car(spec,40);
    drive(a,.1,1,1);
    drive(b,.1,1,1,60,{boost:true});
    drive(c,.1,1,1,60,{parking:true});
    assert.ok(Math.abs(a.heading-b.heading)<.005 && a.heading>c.heading*4);
    drive(c,2,1,0,60,{parking:true});
    assert.equal(Math.round(c.speed*3.6),40);
  }
});
