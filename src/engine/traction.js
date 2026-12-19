import {driveStep} from './drivingCollision.js';

// m/s and m/s². Reverse is geared for parking. Holding the opposite
// pedal brakes all the way to rest before taking up the other gear.
const reverseLimit=6.2;
const directionDelay=.17;
const grip=10.4;
const lock=Math.tan(.61);
export const cityLimitKmh=40;

// Progressive keyboard rack. Short corrections near centre rotate the
// wheels very little. A sustained press still reaches full parking lock.
function rack(value){
  return value*(.18+.82*value*value);
}

// Blend steering lock into the tyre limit only near their crossover.
// Using hypot here attenuated even modest parking and city turns.
function turnRadius(minRadius,speed){
  const atGrip=speed*speed/grip;
  const blend=.24*minRadius;
  const overlap=Math.max(0,blend-Math.abs(atGrip-minRadius));
  return Math.max(minRadius,atGrip)+overlap*overlap/(4*blend);
}

function approach(value,target,step){
  return value<target ? Math.min(value+step,target) : Math.max(value-step,target);
}

export function parkVehicle(v){
  v.speed=0;
  v.steerAngle=0;
  v.brakePressure=0;
  v.steering=0;
  v.shiftTime=0;
}

// Integrate pedals and steering together at most 1/120 s per step.
// The same signed pedal and normalized steering input serves keyboard
// and touch. The handbrake can never add yaw or reverse the vehicle.
export function advanceVehicle(grid,v,pedal,turn,handbrake,dt,city=false){
  if(!(dt>0))return false;
  const count=Math.ceil(dt*120),step=dt/count;
  const {wheelbase,topKmh,accel}=v.spec;
  const top=topKmh/3.6;
  const forwardCap=city?Math.min(cityLimitKmh/3.6,top):top;
  const backwardCap=city?3.6:reverseLimit;
  const minRadius=wheelbase/lock;
  const cornerSpeed=Math.sqrt(grip*minRadius);
  let braking=false;
  for(let i=0;i<count;i++){
    const before=v.speed,speed=Math.abs(before);
    const steering=v.steering??0;
    const centering=turn*steering<0 || Math.abs(turn)<Math.abs(steering);
    const rate=city ? (centering?20:3.3) : (centering?14:9);
    v.steering=approach(steering,turn,rate*step);
    const mid=(steering+v.steering)*.5;
    const steer=city?rack(mid):mid;
    const amount=Math.abs(steer);
    // A held tight turn asks for a slower corner even with the accelerator
    // down. Keep speed on small corrections, and immediately release the
    // assist on steering release or reversal. Never affect reverse gear.
    const corner=turn*steer>0 && before>0 ? Math.max(0,(amount-.55)/.45) : 0;
    const bend=city && turn*steer>0 && before>0
      ? Math.max(0,Math.min(1,(Math.abs(mid)-.45)/.45)) : corner*corner;
    // The limit is a speed target. Switching out of sport never
    // instantaneously changes velocity, even going backwards.
    const over=Math.max(0,speed-(before<0?backwardCap:forwardCap));
    const slow=Math.max(Math.min(5,over*3),bend*Math.min(7.8,Math.max(0,(speed-cornerSpeed)*3)));
    const latRatio=steer*speed**2/(grip*turnRadius(minRadius,speed));
    const opposite=before*pedal<0;
    if(handbrake || opposite){
      braking=true;
      v.speed=approach(before,0,(handbrake?13.5:11.5)*step);
      if(!v.speed)v.shiftTime=opposite&&!handbrake ? (city ? .40 : directionDelay) : 0;
    }else if(!pedal){
      v.shiftTime=0;
      // Engine braking plus rolling resistance, reaching exact zero.
      const decel=Math.min(6.6,(before<0?3.1:2.35)+.28*speed);
      const coast=1-.6*amount*Math.min(1,speed/3.5);
      v.speed=approach(before,0,Math.max(slow,decel*coast)*step);
    }else if(v.shiftTime>0){
      braking=true;
      v.shiftTime=Math.max(0,v.shiftTime-step);
    }else{
      const launch=.64+.36*Math.min(1,speed/5);
      const power=pedal<0 ? (city?2.45:3.45)*(1-.45*Math.min(1,speed/backwardCap))
        : city ? Math.min(3.55,accel*.20)*(.82+.18*Math.min(1,speed/4))*(1-bend*Math.min(1,Math.max(0,(speed-cornerSpeed+.8)/.8)))
        : .41*accel*launch*(1-.78*speed/top);
      const thrust=power*Math.max(0,1-latRatio**2)*Math.abs(pedal);
      const net=over ? -slow : thrust-slow;
      if(net<0){
        braking=true;
        v.speed=approach(before,bend && slow>0 ? cornerSpeed : before<0?-backwardCap:forwardCap,-net*step);
      }else{
        v.speed=approach(before,pedal<0?-backwardCap:forwardCap,net*step);
      }
    }
    const speedMid=(before+v.speed)*.5;
    // Moderate yaw at the transition from parking speed to road speed.
    // The tyre limit still applies at every speed.
    const radius=Math.max(turnRadius(minRadius,speedMid),city?Math.abs(speedMid)/1.16:0);
    const travel=speedMid*step;
    const yaw=travel*steer/radius;
    v.steerAngle=Math.atan(wheelbase*(city?rack(v.steering):v.steering)/radius);
    if(travel && driveStep(grid,v,travel,yaw)){
      v.speed=0;
      braking=true;
    }
  }
  return braking;
}

// Manual driving: crisp GTA-style acceleration, full cornering power,
// and tight steering across city and road speeds while keeping exact
// rolling rear-axle geometry and full swept collision checks.
const manualLock=Math.tan(.72);
const manualReverseLimit=10.5;
export function driveManual(grid,v,input,dt){
  if(!(dt>0))return false;
  const {pedal,turn,boost,parking,brake}=input;
  if(parking && !boost){
    v.brakePressure=0;
    return advanceVehicle(grid,v,pedal,turn,brake,dt,true);
  }
  const {wheelbase,topKmh,accel}=v.spec;
  const top=topKmh/3.6;
  const count=Math.ceil(dt*120),step=dt/count;
  let braking=false;
  for(let i=0;i<count;i++){
    const before=v.speed,speed=Math.abs(before);
    const prev=v.steering??0;
    const changing=prev*turn<0;
    // Full lock in ~62 ms; rapid centering and counter-steering.
    const centering=changing || Math.abs(turn)<Math.abs(prev);
    v.steering=approach(prev,changing?0:turn,(centering?28:16)*step);
    const steer=(prev+v.steering)*.5;
    const opposite=before*pedal<0;
    v.brakePressure=opposite ? Math.min(1,(v.brakePressure??0)+step*5) : 0;
    if(brake || opposite){
      braking=true;
      const decel=brake ? 18.5 : 10+10*v.brakePressure;
      v.speed=approach(before,0,decel*step);
      if(!v.speed)v.shiftTime=opposite && !brake ? .08 : 0;
    }else if(!pedal){
      v.shiftTime=0;
      // Preserve momentum when lifting off. Stop cleanly near walking pace.
      const decel=before<0 ? 3.2 : Math.max(1.25+.045*speed,2.4-.22*speed);
      v.speed=approach(before,0,decel*step);
    }else if(v.shiftTime>0){
      v.shiftTime=Math.max(0,v.shiftTime-step);
    }else{
      const torque=pedal<0 ? 7.8*(1-.45*Math.min(1,speed/manualReverseLimit)) :
        (boost ? .90 : .62)*accel*(.92+.08*Math.min(1,speed/4))*(1-.68*speed/top);
      // Keep 88% of power even at full lock so cars accelerate out of corners.
      const drive=1-.12*steer*steer;
      v.speed=approach(before,pedal<0?-manualReverseLimit:top,torque*drive*Math.abs(pedal)*step);
    }
    const mid=(before+v.speed)*.5;
    const handbrakeDrift=brake && Math.abs(mid)>3 ? 1.24 : 1;
    const yawLimit=(2.15/(1+.014*Math.max(0,Math.abs(mid)-16)))*handbrakeDrift;
    const radius=Math.max(wheelbase/manualLock,Math.abs(mid)/yawLimit);
    const travel=mid*step;
    v.steerAngle=Math.atan(wheelbase*v.steering/radius);
    if(travel && driveStep(grid,v,travel,travel*steer/radius)){
      v.speed=0;
      v.brakePressure=0;
      braking=true;
    }
  }
  return braking;
}
