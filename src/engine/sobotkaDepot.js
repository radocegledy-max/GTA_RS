// Sobôtka 5315, SRF1 cross-section and April 2026 photos of the Cukrovarská
// delivery yard. The five 3 m loading axes, canopy, upper lights and sign
// are fixed to the building. Vehicles in the photos are not part of it.
import { Color } from 'three';
const rgb = hex => new Color(hex).toArray();
const red=rgb('#c3153e'), dark=rgb('#34383f'), panel=rgb('#dadee1'),
  frame=rgb('#f6f7f8'),grey=rgb('#939ba4'), brow=rgb('#812237');
export const docks=[12.6,15.6,18.6,21.6,24.6];

export function depotWall(b,edge,builder,dem){
  if(b.i!==6082) return false;
  const [x,z]=b.p[edge],[a,c]=b.p[(edge+1)%b.p.length];
  const L=Math.hypot(a-x,c-z), tx=(a-x)/L, tz=(c-z)/L;
  const base=b.yg+.14, k=b.h/6.9;
  const point=([u,y,v])=>[x+tx*u-tz*v,base+(y>0?y*k:y),z+tz*u+tx*v];
  const front=[-tz,0,tx], side=[tx,0,tz], other=[-tx,0,-tz];
  function quad(col,n,...vs){
    const glass=col==='glass';
    const uv=vs.map(([u,y,d])=>[(u+d)/4,y/4]);
    builder.addQuad(glass?'shopGlass':'plasterClean',...vs.map(point),...uv,n,glass?null:col,true);
  }
  function box(col,l,r,lo,hi,d,back=0){
    const p=[l,lo,d],q=[r,lo,d],s=[r,hi,d],t=[l,hi,d];
    const P=[l,lo,back],Q=[r,lo,back],S=[r,hi,back],T=[l,hi,back];
    quad(col,front,p,q,s,t);
    quad(col,other,P,p,t,T);quad(col,side,q,Q,S,s);
    quad(col,[0,1,0],t,s,S,T);quad(col,[0,-1,0],P,Q,q,p);
    if(back>0)quad(col,[tz,0,-tx],Q,P,T,S);
  }
  const sill=u=>Math.min(.4,dem.surfaceAt(x+tx*u,z+tz*u)-base);
  const win=(u,y,w,h)=>{
    box(frame,u-w/2-.07,u+w/2+.07,y-.06,y+h+.06,.065);
    box(dark,u-w/2,u+w/2,y,y+h,.068,.064);
    box('glass',u-w/2+.04,u+w/2-.04,y+.045,y+h-.045,.072,.067);
    box(grey,u-w/2-.09,u+w/2+.09,y-.09,y-.05,.14);
  };
  box(panel,0,L,-3,6.9,0,-.17);
  box(grey,0,L,-3,.29,.02);
  // Folded sheet seams and the exposed zinc cap.
  for(let u=1;u<L-.2;u+=1.02)box(grey,u-.008,u+.008,.29,6.85,.012);
  box(grey,0,L,6.8,6.9,.13);
  if(edge===4){
    for(const u of [2.4,8.35,17.1,22.94,30.7])win(u,5.49,1.62,.86);
    for(const u of [1.73,7.44,9.43,27.7,30.13])win(u,1.22,1.16,1.16);
    const low=sill(4.3);
    box(dark,3.04,5.56,low-.18,3.10,.055);
    box(grey,3.12,5.48,low-.12,3,.082);
    for(let j=1;j<8;j++)box(panel,3.14,5.46,low+(3-low)*j/8-.015,low+(3-low)*j/8+.015,.09);
    for(const u of docks){
      const bottom=sill(u);
      box(dark,u-.76,u+.76,bottom-.2,2.7,.045);
      box(red,u-.7,u+.7,bottom-.15,2.64,.073);
      for(const v of [-1.22,1.22])box(dark,u+v-.1,u+v+.1,bottom-.22,.48,.28);
      for(let j=1;j<7;j++){
        const y=bottom+(2.64-bottom)*j/7;
        box(brow,u-.7,u+.7,y-.01,y+.01,.079);
      }
    }
    const l=2.2,r=26.72;
    box(grey,l,r,3.61,3.75,1.42);
    box(brow,l,r,3.57,3.76,1.49,1.42);
    for(let u=l+.26;u<r;u+=2.99){
      box(dark,u-.05,u+.05,3.48,3.61,1.39);
      for(const s of [-.04,.04])quad(dark,s>0?side:other,
        [u+s,2.97,0],[u+s,3.47,1.15],[u+s,3.54,1.15],[u+s,3.04,0]);
    }
    // Raised parcel symbol and lower-case depot lettering.
    const facet=(col,pts)=>quad(col,front,...pts.map(([u,y])=>[u+10.55,y+4.18,.075]));
    facet(red,[[0,1.66],[.99,1.11],[.99,0],[0,.54]]);
    facet(brow,[[1.04,0],[2.03,.54],[2.03,1.66],[1.04,1.11]]);
    facet(red,[[0,1.72],[1.02,2.25],[2.03,1.72],[1.02,1.17]]);
    for(let j=0;j<3;j++){
      const u=12.96+j*.93;
      const stroke=(l,r,b,t)=>box(dark,u+l,u+r,4.44+b,4.44+t,.085,.02);
      stroke(.08,.72,0,.135);stroke(.08,.72,.69,.825);
      stroke(0,.15,j===1?-.4:.07,.76);stroke(.65,.8,.07,j===1?.76:1.28);
    }
  }else if(edge===5){
    for(const u of [1.5,4.62,8.01])win(u,1.68,1.05,1.05);
    const s=sill(2.84);
    box(brow,2.19,3.5,s-.1,2.42,.09);
    box(red,2.26,3.43,s-.07,2.33,.12);
    box(dark,2.43,3.26,1.31,2.16,.135);
    box(brow,2.01,3.74,2.44,2.53,.85);
  }
  return true;
}
