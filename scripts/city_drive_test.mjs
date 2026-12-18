import assert from 'node:assert/strict';
import {test} from 'node:test';
import {SpatialCollisionGrid} from '../src/engine/city.js';
import {VEHICLE_SPECS} from '../src/engine/vehicles.js';
import {vehicleHull} from '../src/engine/drivingCollision.js';
import {advanceVehicle,cityLimitKmh,parkVehicle} from '../src/engine/traction.js';
import {driveTimeline} from '../src/engine/driveTimeline.js';

const open=new SpatialCollisionGrid();
function car(spec,kmh=0){
  const v={spec,pos:{x:0,z:0},heading:0,hull:vehicleHull(spec)};
  parkVehicle(v);
  v.speed=kmh/3.6;
  return v;
}
function drive(v,seconds,gas,turn=0,city=true,hz=60){
  for(let i=0;i<Math.round(seconds*hz);i++)advanceVehicle(open,v,gas,turn,false,1/hz,city);
}

test('City driving limits acceleration and reverse. Releasing Shift decelerates progressively.',()=>{
  for(const spec of VEHICLE_SPECS){
    const v=car(spec);
    drive(v,5,1);
    assert.equal(v.speed,cityLimitKmh/3.6);
    drive(v,2,1,0,false);
    const fast=v.speed;
    assert.ok(fast>18);
    drive(v,.1,1);
    assert.ok(v.speed<fast && v.speed>=fast-.51);
    drive(v,6,1);
    assert.ok(Math.abs(v.speed-cityLimitKmh/3.6)<.01);
    drive(v,1.2,-1);
    assert.equal(v.speed,0);
    drive(v,5,-1);
    assert.equal(v.speed,-3.6);
  }
});

test('City corrections stay in lane, yet sustained lock can turn from rest, cruising or reversing',()=>{
  for(const spec of VEHICLE_SPECS)for(const hz of [15,30,60,120])for(const side of [-1,1]){
    for(const k of [20,30,40]){
      const v=car(spec,k);
      drive(v,.2,1,side,true,hz);
      drive(v,.8,1,0,true,hz);
      assert.ok(v.pos.x*side>.1 && Math.abs(v.pos.x)<.45);
      assert.equal(v.steerAngle,0);
      assert.ok(v.heading*side>.017 && v.heading*side<.06);
    }
    for(const k of [0,20,40,-10]){
      const v=car(spec,k);
      for(let i=0;i<hz*3 && Math.abs(v.heading)<Math.PI/2;i++)drive(v,1/hz,k<0?-1:1,side,true,hz);
      assert.ok(v.heading*side*(k<0?-1:1)>=Math.PI/2 && Math.abs(v.pos.z)<9 && Math.abs(v.pos.x)<9);
    }
  }
});

test('Subframe steering taps survive low FPS, no residual input across pauses',()=>{
  const simulate=hz=>{
    const v=car(VEHICLE_SPECS[1],20), timeline=driveTimeline(()=>1100);
    const run=(s,d)=>advanceVehicle(open,v,1,s,false,d,true);
    timeline.step(10,0,0,run);
    for(let i=1;i<=hz;i++){
      const lo=(i-1)*1000/hz,hi=i*1000/hz;
      for(const [t,value] of [[11,1],[58,0],[183,-1],[332,0]]){
        if(t>lo && t<=hi)timeline.push(t+10,value);
      }
      timeline.step(10+hi,1/hz,hi>=11&&hi<58?1:hi>=183&&hi<332?-1:0,run);
    }
    timeline.push(1020,1);
    timeline.reset();
    timeline.step(1100,.09,0,s=>assert.equal(s,0));
    return v;
  };
  const expected=simulate(120);
  assert.ok(expected.heading<-.004);
  for(const hz of [10,15,20,30,60]){
    const v=simulate(hz);
    assert.ok(Math.abs(v.heading-expected.heading)<.0006);
    assert.ok(Math.abs(v.pos.x-expected.pos.x)<.01);
  }
});
