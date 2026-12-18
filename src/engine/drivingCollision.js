import {inWorld} from './worldBounds.js';

// Planar, vehicle-local collision. The scene keeps its terrain pitch and
// roll. The extra clearance covers those tilts and the path between poses.
const clearance=.16;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const smooth=t=>t*t*(3-2*t);

export function vehicleHull(spec,meshSize) {
  const w=Math.max(spec.width,meshSize?.x??0)*.5+clearance;
  const l=Math.max(spec.length,meshSize?.z??0)*.5+clearance;
  return {w,l,radius:Math.hypot(w,l)};
}

// Separating axes for an oriented rectangle against a finite segment:
// the two normals of the car and the normal of the wall. This works at
// both ends of a car and at corners of concave building plans.
function contact(grid,x,z,heading,body) {
  const sx=Math.sin(heading),sz=Math.cos(heading);
  const {w,l,radius}=body;
  let best=0,nx=0,nz=0;
  grid.visitWalls(x,z,radius,s=>{
    const ax=x-s.ax,az=z-s.az;
    const normal=az*s.tx-ax*s.tz;
    const along=s.tx*sx+s.tz*sz,across=s.tx*sz-s.tz*sx;
    const depth=w*Math.abs(along)+l*Math.abs(across)-Math.abs(normal);
    if(depth<=best)return;
    const du=ax*sz-az*sx-.5*s.length*across;
    const u=w+.5*s.length*Math.abs(across)-Math.abs(du);
    if(u<=best)return;
    const dv=ax*sx+az*sz-.5*s.length*along;
    const v=l+.5*s.length*Math.abs(along)-Math.abs(dv);
    if(v<=best)return;
    if(depth<=u && depth<=v){
      const sign=normal<0?-1:1;
      best=depth; nx=-s.tz*sign; nz=s.tx*sign;
    }else if(u<v){
      const sign=du<0?-1:1;
      best=u; nx=sz*sign; nz=-sx*sign;
    }else{
      const sign=dv<0?-1:1;
      best=v; nx=sx*sign; nz=sz*sign;
    }
  });
  for(const c of grid.circles){
    const dx=x-c.x,dz=z-c.z;
    if(dx*dx+dz*dz>(radius+c.r)**2)continue;
    const u=dx*sz-dz*sx,v=dx*sx+dz*sz;
    const a=u-clamp(u,-w,w),b=v-clamp(v,-l,l),d=Math.hypot(a,b);
    if(d>0){
      if(c.r-d<=best)continue;
      best=c.r-d; nx=(a*sz+b*sx)/d; nz=(-a*sx+b*sz)/d;
    }else if(w-Math.abs(u)<l-Math.abs(v)){
      if(c.r+w-Math.abs(u)<=best)continue;
      const sign=u<0?-1:1;
      best=c.r+w-Math.abs(u); nx=sign*sz; nz=-sign*sx;
    }else{
      if(c.r+l-Math.abs(v)<=best)continue;
      const sign=v<0?-1:1;
      best=c.r+l-Math.abs(v); nx=sign*sx; nz=sign*sz;
    }
  }
  return best>0 ? {depth:best,nx,nz} : null;
}

// Integrate the *rear axle* along a circular arc, then move the body
// centre back in front of it. Both axles roll in their wheel directions
// even in a tight reverse turn. Distance is signed rear-wheel travel.
export function driveStep(grid,car,distance,turn) {
  if(!distance)return 0;
  const {pos,hull}=car;
  const rear=(car.spec?.wheelbase??0)*.5;
  // Bound corner travel between poses even at full lock. The hull's
  // clearance is larger than a single step, including on narrow poles.
  const steps=Math.ceil((Math.abs(distance)+(hull.radius+Math.max(rear,hull.l))*Math.abs(turn))/clearance);
  const ds=distance/steps,dYaw=turn/steps;
  let x,z,heading,hit;
  function clear(fraction,yaw,pivot=rear){
    const half=yaw*fraction*.5;
    heading=car.heading+half*2;
    const chord=ds*fraction*(half ? Math.sin(half)/half : 1);
    const swing=2*pivot*Math.sin(half);
    const sx=Math.sin(car.heading+half),sz=Math.cos(car.heading+half);
    x=pos.x+sx*chord+sz*swing;
    z=pos.z+sz*chord-sx*swing;
    if(!inWorld(x,z)){hit=null;return false;}
    hit=contact(grid,x,z,heading,hull);
    return !hit;
  }
  function turnAway(){
    if(!hit || !dYaw)return false;
    const sx=Math.sin(car.heading),sz=Math.cos(car.heading);
    const lateral=hit.nx*sz-hit.nz*sx,forward=hit.nx*sx+hit.nz*sz;
    if(lateral*Math.sign(ds*dYaw)<.98 || forward*Math.sign(ds)<-1e-9)return false;
    // At a parallel wall the trailing overhang would swing into it.
    // Rolling straight forever never gains the clearance to turn. Trace
    // the same arc at the trailing bumper instead, checking the entire
    // hull again. In reverse it is the front bumper that must stay clear.
    return clear(1,dYaw,Math.sign(ds)*hull.l);
  }
  for(let i=0;i<steps;i++){
    if(!clear(1,dYaw) && !turnAway()){
      // Roll straight only if clear. Otherwise stop at first contact.
      if(!dYaw || !clear(1,0)){
        let lo=0,hi=1;
        for(let j=0;j<12;j++){
          const mid=(lo+hi)*.5;
          if(clear(mid,dYaw))lo=mid;
          else hi=mid;
        }
        if(lo>0){
          clear(lo,dYaw);
          pos.x=x;pos.z=z;car.heading=heading;
        }
        return 1;
      }
    }
    pos.x=x;pos.z=z;car.heading=heading;
  }
  return 0;
}

// Distance along a finite ray before a disc touches a wall face or its
// rounded end. A point-ray test alone leaves the camera near plane exposed.
export function armLength(grid,a,b,radius) {
  const dx=b.x-a.x,dz=b.z-a.z,total=Math.hypot(dx,dz);
  if(total<1e-8)return 0;
  const ux=dx/total,uz=dz/total;
  let limit=total;
  function cap(x,z,r){
    const along=x*ux+z*uz;
    if(along<=0 || along>limit+r)return;
    const cross=x*uz-z*ux;
    const disc=r*r-cross*cross;
    if(disc>0)limit=Math.min(limit,Math.max(0,along-Math.sqrt(disc)));
  }
  grid.visitWalls((a.x+b.x)*.5,(a.z+b.z)*.5,total*.5+radius,s=>{
    const x=s.ax-a.x,z=s.az-a.z;
    const dist=x*s.tz-z*s.tx, rate=ux*s.tz-uz*s.tx;
    if(dist*rate>0){
      const t=Math.max(0,(Math.abs(dist)-radius)/Math.abs(rate));
      if(t<limit){
        const along=(t*ux-x)*s.tx+(t*uz-z)*s.tz;
        if(along>=0 && along<=s.length)limit=t;
      }
    }
    cap(x,z,radius);
    cap(s.bx-a.x,s.bz-a.z,radius);
  });
  for(const c of grid.circles)cap(c.x-a.x,c.z-a.z,c.r+radius);
  return limit;
}

// Apply this AFTER camera damping, so neither the desired pose nor the
// interpolated pose can place the viewer behind a wall. Shorten in one
// frame and let normal damping restore the distance on pulling away.
export function constrainChase(grid,anchor,eye,target,distance,inCar,near,aspect,fov) {
  const dx=eye.x-anchor.x,dz=eye.z-anchor.z;
  const len=Math.hypot(dx,dz);
  const nearRadius=near*Math.hypot(1,Math.tan(fov*Math.PI/360)*Math.hypot(1,aspect));
  // The lifted chase view sits at first-floor height when reversing.
  // Clear the 1.16 m projecting balcony slabs as well as the near plane.
  const guard=inCar ? 1.18+nearRadius : Math.max(.48,nearRadius+.05);
  const arm=armLength(grid,anchor,eye,guard);
  if(arm<len){
    eye.x=anchor.x+dx*arm/len;
    eye.z=anchor.z+dz*arm/len;
  }
  const ceiling=grid.ceilingAlong(anchor,eye)-Math.max(.52,nearRadius);
  if(inCar){
    // As the boom shortens, raise the camera on a smooth arc. At the wall
    // both bumpers fit inside the 54 degree view, including the longest
    // car. Use the actual damped arm on the way out and cap it indoors.
    const lift=smooth(clamp((5.5-arm)/4.3,0,1));
    if(lift>0)eye.y=Math.max(eye.y,anchor.y+2.2+5.9*lift);
    // In portrait mode, leave enough depth to fit both rear corners.
    if(aspect<1){
      const widthDepth=1.11/(Math.max(.53,aspect)*Math.tan(fov*Math.PI/360));
      const extra=Math.sqrt(Math.max(0,widthDepth**2-Math.max(0,arm-2.5)**2));
      eye.y=Math.max(eye.y,anchor.y+1.25+extra);
    }
    eye.y=Math.min(eye.y,ceiling);
    const center=smooth(clamp((Math.min(distance,7.4)-arm)/1.6,0,1));
    if(center>0 && len>1e-6){
      // Aim midway between the bumper angles rather than looking ahead
      // past the bonnet. Leave a small margin below the top toolbar.
      const height=Math.max(.1,eye.y-target.y);
      const nearAngle=Math.atan2(arm-2.5,arm>2.5 ? height+.95 : height);
      const farAngle=Math.atan2(arm+2.5,height);
      const offset=height*Math.tan((nearAngle+farAngle)*.5+.03)-arm;
      target.x+=(anchor.x-dx/len*offset-target.x)*center;
      target.z+=(anchor.z-dz/len*offset-target.z)*center;
    }
  }else{
    const short=clamp(1-arm/(.85*distance),0,1);
    if(short>0){
      eye.y=Math.max(eye.y,anchor.y+2.08+short*1.52);
      target.x+=(anchor.x-target.x)*short;
      target.z+=(anchor.z-target.z)*short;
    }
    eye.y=Math.min(eye.y,ceiling);
  }
}

export function canOccupy(grid,x,z,heading,hull){
  if(!inWorld(x,z)||grid.contains(x,z))return false;
  return hull ? !contact(grid,x,z,heading,hull) : !grid.resolve({x,z},.55).hit;
}

// Map picks, destinations and stopping a tour can otherwise start a car
// behind all the perimeter segments. Search only at placement time.
export function safePlacement(grid,x,z,heading,hull) {
  if(canOccupy(grid,x,z,heading,hull))return {x,z};
  for(let r=.5;r<=100;r+=r<10?.5:1.5){
    const count=Math.ceil(Math.PI*2*r);
    for(let i=0;i<count;i++){
      const angle=Math.PI*2*i/count;
      const px=x+r*Math.sin(angle),pz=z+r*Math.cos(angle);
      if(canOccupy(grid,px,pz,heading,hull))return {x:px,z:pz};
    }
  }
  return null;
}

export function exitSpot(grid,car){
  const {heading,pos,hull}=car;
  const sx=Math.sin(heading),sz=Math.cos(heading);
  for(const [u,v] of [[-2.1,0],[2.1,0],[-hull.w-.62,0],[hull.w+.62,0],[0,-hull.l-.72],[0,hull.l+.72]]){
    const x=pos.x+u*sz+v*sx,z=pos.z-u*sx+v*sz;
    if(canOccupy(grid,x,z) && armLength(grid,pos,{x,z},.55)>=Math.hypot(x-pos.x,z-pos.z)-1e-6)return {x,z};
  }
  return null;
}
