import {driveStep} from './drivingCollision.js';

// m/s and m/s². Reverse is geared for parking. Holding the opposite
// pedal brakes all the way to rest before taking up the other gear.
const reverseLimit=6.2;
const directionDelay=.17;
const grip=10.4;
const lock=Math.tan(.55);

function approach(value,target,step){
  return value<target ? Math.min(value+step,target) : Math.max(value-step,target);
}

export function parkVehicle(v){
  v.speed=0;
  v.steerAngle=0;
  v.steering=0;
  v.shiftTime=0;
}

// Integrate pedals and steering together at most 1/120 s per step.
// The same signed pedal and normalized steering input serves keyboard
// and touch. The handbrake can never add yaw or reverse the vehicle.
export function advanceVehicle(grid,v,pedal,turn,handbrake,dt){
  if(!(dt>0))return false;
  const count=Math.ceil(dt*120),step=dt/count;
  const {wheelbase,topKmh,accel}=v.spec;
  const top=topKmh/3.6;
  let braking=false;
  for(let i=0;i<count;i++){
    const before=v.speed,speed=Math.abs(before);
    const steering=v.steering??0;
    const centering=turn*steering<=0 || Math.abs(turn)<Math.abs(steering);
    v.steering=approach(steering,turn,(centering?8:4.8)*step);
    const steer=(steering+v.steering)*.5;
    // At low speeds, steering lock defines the minimum turn radius.
    // At speed, limit lateral acceleration (v²/R) instead of multiplying
    // yaw by a constant. Smoothly reduce available power at full grip.
    const minRadius=wheelbase/lock;
    const latRatio=steer*speed**2/Math.hypot(grip*minRadius,speed**2);
    const opposite=before*pedal<0;
    if(handbrake || opposite){
      braking=true;
      v.speed=approach(before,0,(handbrake?13.5:11.5)*step);
      if(!v.speed)v.shiftTime=opposite&&!handbrake ? directionDelay : 0;
    }else if(!pedal){
      v.shiftTime=0;
      // Engine braking plus rolling resistance, reaching exact zero.
      const decel=Math.min(6.6,(before<0?3.1:2.35)+.28*speed);
      v.speed=approach(before,0,decel*step);
    }else if(v.shiftTime>0){
      braking=true;
      v.shiftTime=Math.max(0,v.shiftTime-step);
    }else{
      const launch=.64+.36*Math.min(1,speed/5);
      const power=pedal<0 ? 3.45*(1-.45*speed/reverseLimit)
        : .41*accel*launch*(1-.78*speed/top);
      const thrust=power*Math.max(0,1-latRatio**2);
      v.speed=approach(before,pedal<0?-reverseLimit:top,thrust*Math.abs(pedal)*step);
    }
    const speedMid=(before+v.speed)*.5;
    const radius=Math.hypot(minRadius,speedMid**2/grip);
    const travel=speedMid*step;
    const yaw=travel*steer/radius;
    v.steerAngle=Math.atan(wheelbase*v.steering/radius);
    if(travel && driveStep(grid,v,travel,yaw)){
      v.speed=0;
      braking=true;
    }
  }
  return braking;
}
