import {Color} from 'three';
import {annex2792,clerestory2792} from './branch2792.js';
import {drawSection} from './industrialRoofs.js';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// XGRIDS 1776946590.617701, 1776946592.716394 and 1776946594.215461.
// The two Q-Service signs are on different buildings. The one in the
// foreground is 11 m closer and belongs to the low reception at #2786.
const rgb=hex=>new Color('#'+hex).toArray();
const wall=rgb('d8d6d3'),grey=rgb('968e92'),metal=rgb('49484d'),dark=rgb('27272c');
const U=15.46,V=-13.84;
const length=Math.hypot(17.5,10.1),ux=-17.5/length,uz=-10.1/length;
const u=([x,z])=>(x-258.5)*ux+(z-403.3)*uz;
const v=([x,z])=>(z-403.3)*ux-(x-258.5)*uz;
const at=(s,d)=>[258.5+ux*s-uz*d,403.3+uz*s+ux*d];
const cut=(p,q,fn,t)=>p.map((x,i)=>x+(q[i]-x)*(t-fn(p))/(fn(q)-fn(p)));

// The cadastral ring includes the open rear corner. Preserve it for
// identification. Use the same inset in the roof, collision and walls.
function split(b){
  const [p0,p1,p2,p3,p4,p5,p6]=b.p;
  const A=cut(p0,p1,u,U),B=at(U,0),C=cut(p6,p0,v,V),D=at(U,V);
  return {main:[A,p1,p2,p3,B],lean:[B,p4,p5,p6,C,D],ring:[A,p1,p2,p3,p4,p5,p6,C,D]};
}
function recess(f,l,r,b,t,d){
  f.side(l,b,t,d,0,1,grey);f.side(r,b,t,d,0,-1,grey);
  f.slab(l,r,b,d,0,[0,1,0],grey);f.slab(l,r,t,d,0,[0,-1,0],grey);
}
function glazing(f,q,posts=0){
  const {l,r,b,t,d}=q;
  recess(f,l,r,b,t,d);
  f.face(l,r,b,t,d,metal);
  f.face(l+.052,r-.052,b+.052,t-.052,d+.006,undefined,'winGlassModern');
  for(let i=1;i<=posts;i++){
    const x=l+i*(r-l)/(posts+1);
    f.box(x-.034,x+.034,b+.04,t-.04,d+.01,d+.05,metal);
  }
  f.box(l-.03,r+.03,b-.035,b,d+.01,.073,grey);
}
function bay(f,q){
  const {l,r,b,t,d}=q;
  recess(f,l,r,b,t,d);
  f.face(l,r,b,t,d,dark);
  for(const x of [l,r])f.box(x-.056,x+.056,b,t,.004,.065,grey);
  f.box(l-.056,r+.056,t,t+.105,.004,.065,grey);
}
export const section2792={angle:29.4275,points:[[0,7.75],[13.34,10.04],[21.43,8.54],[21.43,5.94],[26.87,4.68]]};
export function roofService2792(b,builder,base,key,rgb){
  const {main,lean}=split(b);
  const a=section2792.angle*Math.PI/180;
  const coordinate=([x,z])=>Math.cos(a)*x+Math.sin(a)*z;
  const shift=coordinate(main[0])-coordinate(b.p[0]);
  const points=section2792.points.map(([x,y],j)=>j?[x-shift,y]:[0,8.38]);
  points.at(-1)[0]=coordinate(main[1])-coordinate(main[0]);
  const section={angle:section2792.angle,points,fullHeightFaces:new Set([0,3])};
  const principal={...b,p:main};
  const filtered=clerestory2792(principal,builder,base,section);
  drawSection(principal,filtered,base+b.h,key,rgb,section);
  // Replace the gable infill on both ends. The rear includes the
  // lower pitch, so keep its wall separate beyond the vertical seam.
  for(const i of [0,3]){
    const f=localFacade47(principal,i,builder,base);
    const start=coordinate(main[i])-coordinate(main[0]);
    const end=coordinate(main[i+1])-coordinate(main[0]);
    for(let j=1;j<points.length;j++){
      const [x,y]=points[j-1],[u,w]=points[j];
      if(u===x||Math.max(start,end)<=x||Math.min(start,end)>=u)continue;
      const clamp=v=>Math.max(x,Math.min(v,u));
      const distance=v=>f.L*(v-start)/(end-start);
      const h=v=>y+(v-x)*(w-y)/(u-x);
      const l=distance(clamp(start)),r=distance(clamp(end));
      const sill=j<3?8.23:b.h;
      const p=f.p(l,sill,0),q=f.p(r,sill,0);
      const s=f.p(r,h(clamp(end)),0),t=f.p(l,h(clamp(start)),0);
      const uv=([x,y,z])=>[(x*ux+z*uz)/4,y/4];
      if(s[1]>q[1]+1e-6)builder.addTri('plasterClean',p,q,s,uv(p),uv(q),uv(s),f.n,wall);
      if(t[1]>p[1]+1e-6)builder.addTri('plasterClean',p,s,t,uv(p),uv(s),uv(t),f.n,wall);
    }
  }
  // The fourth bay has its own pitch falling towards the parking area.
  // Its rear part is only constrained by the end cap and the last
  // measured returns. Do not extrapolate the high gable through it.
  drawSection({...b,p:lean},builder,base+b.h,key,rgb,{
    angle:Math.atan2(-ux,uz)*180/Math.PI,
    points:[[0,b.h],[9.48,6.27],[13.84,6.32]],fullHeightFaces:new Set([5])
  });
  return true;
}
function front(b,builder,base){
  const f=localFacade47(b,3,builder,base);
  const windows=[2.92,7.30,11.86].map((x,i)=>({l:x-1.55,r:x+1.55,b:5.92,t:7.32,d:[-.16,-.20,-.23][i]}));
  const gates=[[.97,4.45,-.66],[5.60,8.95,-.68],[10.12,13.50,-.70],[16.27,19.61,-.69]]
    .map(([l,r,d])=>({l,r,d,t:4.34,b:-.6}));
  perforatedWall(builder,[f.x,f.z],[ux,uz],f.n,U,base,-3,8.23,[...gates.slice(0,3),...windows],wall);
  perforatedWall(builder,f.at(U,0),[ux,uz],f.n,f.L-U,base,-3,b.h,
    [{...gates[3],l:gates[3].l-U,r:gates[3].r-U}],wall);
  for(const q of gates)bay(f,q);
  windows.forEach((q,i)=>glazing(f,q,i===2?0:2));
  f.box(.03,U,4.97,5.19,.003,.57,metal);
  f.box(U,f.L,4.72,5.29,-.15,.39,wall);
  f.box(U,f.L,4.62,4.72,.002,.41,metal);
  f.box(U-.05,U+.05,-.36,8.27,.013,.142,dark);
}
function rear(b,builder,base){
  const {main}=split(b);
  const f=localFacade47({p:main},0,builder,base);
  const q=(x,w,b,t,d)=>({l:(U-x-w*.5)*f.L/(U-u(main[1])),r:(U-x+w*.5)*f.L/(U-u(main[1])),b,t,d:-d});
  const high=[q(2.94,2.77,2.36,4.01,.26),q(6.51,2.38,2.36,4.01,.23),q(10.73,2.87,2.36,4.01,.08),
    q(2.56,3.10,6.16,7.38,.26),q(6.54,2.48,6.16,7.38,.18),q(10.81,2.77,6.16,7.38,.08)];
  const low=q(-3.64,2.34,2.36,4.01,.28);
  const a=29.4275*Math.PI/180;
  const span=([x,z])=>(x-b.p[0][0])*Math.cos(a)+(z-b.p[0][1])*Math.sin(a);
  const seam=(21.43-span(main[0]))*f.L/(span(main[1])-span(main[0]));
  perforatedWall(builder,[f.x,f.z],[f.a,f.c],f.n,seam,base,-3,8.23,high,wall);
  perforatedWall(builder,f.at(seam,0),[f.a,f.c],f.n,f.L-seam,base,-3,b.h,
    [{...low,l:low.l-seam,r:low.r-seam}],wall);
  for(const c of [...high,low])glazing(f,c);
}
export function service2792(b,builder,grid){
  if(b.i!==2792||!b.commercial45||b.h!==4.68||b.p.length!==7)return false;
  const {main,lean,ring}=split(b),base=b.yg+.14;
  grid.addPolygon(ring);
  front(b,builder,base);
  rear(b,builder,base);
  annex2792(b,builder,base);
  for(const [p,i] of [[main,2],[main,4],[lean,1],[lean,2],[lean,3],[lean,4]]){
    const f=localFacade47({p},i,builder,base);
    f.face(0,f.L,-3,b.h,0,wall);
  }
  return roofService2792(b,builder,base,b.r);
}
