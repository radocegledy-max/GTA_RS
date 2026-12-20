import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// Mlynská 1030/4. Rectified panoramas 1776945857.673983 (5),
// 1776945887.955116 (1), 1776945785.518950 (4) and SRF1. Units are
// metres in the unmodified ring. The rear wing stops at the two
// transverse walls, well short of either end of the ground floor.
const front=6.45,back=25.46,side=6.78,high=10.87;
const rgb=h=>new Color('#'+h).toArray();
const clay=rgb('a96e69'),sand=rgb('b4a499'),rose=rgb('996462'),stone=rgb('928785');
const shadow=rgb('574e4c'),metal=rgb('635956'),cream=rgb('c5bcb1'),dark=rgb('433b39');
const ring=[[45.3,537.1],[32.2,529.8],[23,546.3],[14.7,541.7],[8,553.1],[29.3,565.2]];
export function works106(b){
  return b.i===2024&&b.c==='industrial'&&b.industrialRoof&&b.h===4.52&&b.p.length===6&&
    ring.every(([x,z],i)=>b.p[i][0]===x&&b.p[i][1]===z)&&![1,4,5].some(i=>b.f?.[i]&1);
}
export function worksRoof106(b,builder,top,key,tint,drawSection){
  const [a,c,d,e,g,h]=b.p;
  const f=localFacade47(b,5,builder,top),start=f.at(front,0),end=f.at(back,0);
  const mid=localFacade47(b,1,builder,top).at(side,0),corner=f.at(front,-14.83);
  const base=top-b.h;
  function cap(p,y,boxes=[]){
    drawSection({p},builder,base+y,key,tint,{points:[[0,y],[200,y]],angle:209.657,boxes});
  }
  cap([a,c,mid,end],b.h);
  cap([d,e,g,h,start,corner],b.h);
  // Preserve the measured tower in world coordinates after splitting.
  const theta=209.657*Math.PI/180,tx=Math.cos(theta),tz=Math.sin(theta);
  const upper=[end,mid,d,corner,start];
  const origin=(q,x,z)=>Math.min(...q.map(v=>v[0]*x+v[1]*z));
  const du=origin(upper,tx,tz)-origin(b.p,tx,tz);
  const dv=origin(upper,-tz,tx)-origin(b.p,-tz,tx);
  cap(upper,high,[[5.84-du,9.7-du,11.64-dv,14.55-dv,high,13.43]]);
  for(const [u,v] of [[end,mid],[d,corner],[corner,start]]){
    const L=Math.hypot(v[0]-u[0],v[1]-u[1]),x=(v[0]-u[0])/L,z=(v[1]-u[1])/L;
    perforatedWall(builder,u,[x,z],[-z,0,x],L,base,b.h,high,[],clay);
  }
  return true;
}
const pane=(x,w,b,t,n=2,m=1,trim=metal,gate=false)=>({l:x-w/2,r:x+w/2,b,t,n,m,trim,gate});
function wall(f,l,r,y,h,openings,color){
  const {a,c,builder,n,face,slab,side,box}=f;
  perforatedWall(builder,f.at(l,0),[a,c],n,r-l,y,-3,h,
    openings.map(s=>({...s,l:s.l-l,r:s.r-l})),color);
  for(const s of openings){
    const {l:x,r:u,b,t,n,m,trim}=s,d=-.182;
    side(x,b,t,d,0,1,shadow);side(u,b,t,d,0,-1,shadow);
    slab(x,u,b,d,0,[0,1,0],stone);slab(x,u,t,d,0,[0,-1,0],shadow);
    if(s.gate){
      face(x,u,b,t,d,trim);
      box((x+u)/2-.025,(x+u)/2+.025,b,t,d,d+.035,dark);
      continue;
    }
    face(x,u,b,t,d,rgb('3d4c55'),'sashPane');
    const g=n>=5?.016:.031;
    for(let i=0;i<=n;i++){
      const v=x+g+i*(u-x-2*g)/n;
      box(v-g,v+g,b,t,d,d+.04,trim);
    }
    for(let i=0;i<=m;i++){
      const v=b+g+i*(t-b-2*g)/m;
      box(x,u,v-g,v+g,d+.04,d+.057,trim);
    }
    if(b>.5)box(x-.04,u+.04,b-.055,b,-.04,.102,metal);
  }
  box(l,r,h-.101,h,-.025,.108,metal);
}
export function worksFace106(b,i,builder,y,dem){
  if(!works106(b)||![1,4,5].includes(i))return false;
  const f=localFacade47(b,i,builder,y),{L,box}=f;
  const grade=u=>dem.surfaceAt(...f.at(u,0))-y-.04;
  if(i===4){
    wall(f,0,L,y,b.h,[1.36,3.98,7,10.02,13.04,16.04,19.04,22.07].map((x,j)=>
      pane(x,j===0?1.54:2.16,2.1,3.61,3,1,cream)),rgb('c5ab95'));
  }else if(i===1){
    wall(f,0,side,y,b.h,[2.23,5.25].map(x=>pane(x,1.35,1.68,3.41,1,2,cream)),stone);
    const lights=[8.73,11.74,14.72,17.64].flatMap(x=>
      [pane(x,2.27,4.87,6.56,3,1,cream),pane(x,2.27,8.08,9.81,3,1,cream)]);
    wall(f,side,L,y,high,[...lights,pane(8.35,1.4,1.68,3.41,1,2,cream),
      pane(11.71,2.38,2.74,3.39,3),pane(11.71,2.58,grade(11.71),2.34,2,1,dark,true),
      pane(14,.79,2.25,3.38,1),pane(15.54,1.08,grade(15.54),2.14,1,1,dark,true),
      pane(16.95,.8,2.22,3.36,1)],clay);
    box(0,L,4.02,4.18,-.03,.14,cream);
    for(const x of [8.72,11.73,14.72,17.62])box(x-.105,x+.105,7.44,7.67,0,.048,dark);
  }else{
    wall(f,0,front,y,b.h,[pane(1.82,1.55,grade(1.82),3.12,2,1,dark,true)],rose);
    const centers=[8.49,11.54,14.56,17.56,20.56];
    const lights=centers.flatMap((x,j)=>[
      pane(x,2.34,5.01,6.77,3,1,cream),pane(x,2.34,8.23,9.96,3,1,cream),
      pane(x,2.39,j===1||j===2?grade(x):1.55,3.4,j<3?3:6,j<3?2:4,dark)]);
    wall(f,front,22.37,y,high,lights,sand);
    wall(f,22.37,back,y,high,[1.8,3.34,4.96,6.44,7.85,9.5].map(t=>pane(23.77,1.54,t-.24,t+.24,3)),rose);
    wall(f,back,L,y,b.h,[],stone);
    for(const x of centers){
      for(const h of [4.42,7.61])box(x-.14,x+.14,h-.18,h+.18,0,.065,shadow);
      for(const h of [3.8,7.14])box(x-1.28,x+1.28,h,h+.085,0,.083,stone);
    }
    for(const x of [front+.11,10,13.05,16.05,19.05,22.2])box(x-.104,x+.104,.2,high-.16,0,.106,stone);
    box(front,16.3,3.45,3.77,0,.16,shadow);
    box(.52,3.1,3.46,3.56,-.01,.71,cream);
  }
  return true;
}
