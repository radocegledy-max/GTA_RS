import earcut from 'earcut';
import {Color} from 'three';

// #6335. Two offset ridges are visible in both orthophotos. The
// previous footprint skeleton crossed the two north-facing dormers.
// Retain the BU walls and collision ring. The vertical profile uses
// the existing peak estimate and a continuous pitch on the south.
export function isDormers118(b){
  return b.i===6335&&b.west==='bu/A4F7339D-7567-4680-A0F0-E53EF7192C75'&&
    b.c==='house'&&b.rf?.m==='hip'&&b.p.length===16&&b.rf.e?.length===16&&
    b.p[0][0]===-2469.26&&b.p[14][1]===-296.68&&b.p[6][0]===-2464.46;
}

function frame([x,z],[a,c]){
  const w=Math.hypot(a-x,c-z),tx=(a-x)/w,tz=(c-z)/w;
  const depth=([s,t])=>12*((s-x)*tz-(t-z)*tx);
  const point=(f,d)=>[x+f*(a-x)+tz*d/12,z+f*(c-z)-tx*d/12];
  const normal=grade=>[-tz*grade,1,tx*grade].map(t=>t/Math.hypot(1,grade));
  return {depth,point,normal};
}

export function dormers118(b,builder,top,rise,key,rgb,slope){
  const ring=b.p.slice().reverse(),at=([x,z],h)=>[x,top+h,z];
  const west=frame(ring[0],ring[15]),east=frame(ring[15],ring[14]);
  const cut=(i,j,fn,val)=>{
    const a=ring[i],c=ring[j],f=(val-fn(a))/(fn(c)-fn(a));
    return a.map((q,k)=>q+f*(c[k]-q));
  };
  const high=east.depth(ring[9]),low=58;
  const left=cut(0,1,west.depth,low),joint=cut(15,2,west.depth,low);
  const upper=cut(15,2,east.depth,high);
  const lowerRise=rise*east.depth(joint)/high;
  const l=at(left,lowerRise),j=at(joint,lowerRise),u=at(upper,rise);
  const e=ring.map(p=>at(p,0));
  const north=east.depth(ring[3]);
  const front=p=>rise*(north-east.depth(p))/(north-high);
  const tip=east.point(.458,102);
  const near=frame(ring[7],ring[8]),run=near.depth(ring[9]);
  const a=at(tip,rise*near.depth(tip)/run),q=at(ring[2],front(ring[2]));
  for(let i=9;i<=13;i++)e[i]=at(ring[i],rise*east.depth(ring[i])/high);
  for(const face of [[e[15],e[0],l,j],[e[14],e[15],j,u,...e.slice(9,14)],
    [e[3],e[4],a,e[7],e[8],e[9],u,q],[e[4],e[5],a],[e[5],e[6],a],[e[6],e[7],a]]){
    slope(builder,key,face,rgb);
  }
  const paint=new Color(b.x).toArray();
  const wall=(p,q,r,t)=>{
    const d=Math.hypot(q[0]-p[0],q[2]-p[2]);
    const n=[(q[2]-p[2])/d,0,(p[0]-q[0])/d];
    const tri=(A,B,C)=>builder.addTri('plasterClean',A,B,C,[0,0],[.5,0],[.25,.25],n,paint,true);
    if(q[1]!==r[1])tri(p,q,r);
    if(p[1]!==t[1])tri(p,r,t);
  };
  wall(e[0],at(left,0),l,e[0]);
  wall(at(left,0),e[1],e[1],l);
  for(let i=8;i<14;i++)wall(at(ring[i],0),at(ring[i+1],0),e[i+1],e[i]);
  wall(e[2],e[3],e[3],q);
  wall(j,e[2],q,u);

  // Local image coordinates on each side of the step. The two
  // dormers cut separate triangular holes in the north roof plane.
  const westAt=(s,t)=>west.point((s+3.5)/93.5,(137.5-t)*110.7/137.5);
  const northAt=(s,t)=>{
    const p=westAt(s,t);
    return at(p,lowerRise*(110.7-west.depth(p))/(110.7-low));
  };
  const points=[e[1],e[2],j,l],holes=[];
  for(const [x,t] of [[30,19.5],[62,18.5]]){
    const p=northAt(x-12.5,t),q=northAt(x+12.5,t),back=northAt(x,t+18.5);
    const peak=northAt(x,t);
    peak[1]=back[1];
    holes.push(points.length);
    points.push(p,q,back);
    slope(builder,key,[p,peak,back],rgb);
    slope(builder,key,[peak,q,back],rgb);
    const len=Math.hypot(p[0]-q[0],p[2]-q[2]);
    builder.addTri('plasterClean',p,q,peak,[0,0],[.36,0],[.18,.23],
      [(q[2]-p[2])/len,0,(p[0]-q[0])/len],paint,true);
  }
  const tris=earcut(points.flatMap(([x,,z])=>[x,z]),holes);
  const dx=e[2][0]-e[1][0],dz=e[2][2]-e[1][2],width=Math.hypot(dx,dz);
  const tex=([x,y,z])=>[((x-e[1][0])*dx+(z-e[1][2])*dz)/width/3.2,
    Math.hypot(((z-e[1][2])*dx-(x-e[1][0])*dz)/width,y-top)/3.2];
  for(let i=0;i<tris.length;i+=3){
    const [r,s,t]=tris.slice(i,i+3).map(i=>points[i]);
    builder.addTri(key,r,s,t,tex(r),tex(s),tex(t),[0,1,0],rgb,true);
  }

  // The dark field is uninterrupted at HRES resolution. Frame heights
  // are for relief only. The third bright area is on the north slope.
  for(const [left,right,t,bottom,plane,grade] of [
    [46,84,105,126,west,lowerRise/low],
    [111,121,86,94,east,rise/high],[151,161,86,99,east,rise/high],
    [167.5,175.5,-9,-2,near,rise/run]
  ]){
    const mark=(x,z,h)=>{
      const p=plane===near?near.point((x-162)/31,run*(z+21)/61.5):
        plane===east?east.point((x-90)/103,high*(134-z)/93.5):westAt(x,z);
      return at(p,grade*plane.depth(p)+h);
    };
    for(const [gap,h,col] of [[0,.035,[.25,.30,.34]],[.68,.055,plane!==west?[.91,.96,.98]:[.136,.174,.221]]]){
      const x=left+gap,z=t+gap,r=right-gap,d=bottom-gap;
      builder.addQuad('plasterClean',mark(x,z,h),mark(r,z,h),mark(r,d,h),mark(x,d,h),
        [0,0],[.22,0],[.22,.16],[0,.16],plane.normal(grade*12),col,true);
    }
  }
}
