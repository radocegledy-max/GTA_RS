// Sobôtka 5315, Cukrovarská. The small sector of 1777536606.699351
// faces edge 0 (camera U -24.07, normal +46.49), NOT edge 4. The van
// masks the rest of that loading area. Edge 4 is visible separately
// in the colour samples of passes 1 and 2. Edge 5 includes the red
// personnel entrance and upper pane in 1777536618.891728.
import { Color } from 'three';
const rgb = hex => new Color(hex).toArray();
const red=rgb('#c3153e'), dark=rgb('#34383f'), panel=rgb('#dadee1'),
  frame=rgb('#f6f7f8'),grey=rgb('#939ba4'), brow=rgb('#812237');
export const docks=[12.6,15.6,18.6,21.6,24.6];

export function depotWall(b,edge,builder,dem,grid){
  if(b.i!==6082 || b.p?.length!==6 || b.c!=='industrial' || b.p[4][0]!==-2134.16 ||
     b.p[4][1]!==-706.16 || b.p[5][0]!==-2120.26 || b.p[5][1]!==-739.29)return false;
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
  function clearance(l,r,d,h){
    const plan=[[l,0],[r,0],[r,d],[l,d]].map(([u,v])=>[x+tx*u-tz*v,z+tz*u+tx*v]);
    grid?.addCeiling?.(plan,base+h*k);
  }
  function loading(u){
    const bottom=sill(u);
    box(dark,u-.67,u+.67,bottom-.2,2.7,.045);
    box(red,u-.61,u+.61,bottom-.15,2.64,.073);
    for(const v of [-1.22,1.22])box(dark,u+v-.1,u+v+.1,bottom-.22,.48,.28);
    for(let j=1;j<7;j++){
      const y=bottom+(2.64-bottom)*j/7;
      box(brow,u-.61,u+.61,y-.01,y+.01,.079);
    }
  }
  function canopy(l,r){
    box(grey,l,r,3.54,3.70,.96);
    box(brow,l,r,3.51,3.71,1.01,.96);
    for(let u=l+.26;u<r-.07;u+=2.99){
      box(dark,u-.05,u+.05,3.43,3.54,.95);
      for(const s of [-.04,.04])quad(dark,s>0?side:other,
        [u+s,2.96,0],[u+s,3.42,.84],[u+s,3.49,.84],[u+s,3.03,0]);
    }
    clearance(l,r,1.01,3.43);
  }
  // The parcel and lettering together cover ~3 m of cladding.
  function sign(start){
    const scale=.59;
    const facet=(col,pts)=>quad(col,front,...pts.map(([u,y])=>[start+u*scale,4.78+y*scale,.075]));
    facet(red,[[0,1.66],[.99,1.11],[.99,0],[0,.54]]);
    facet(brow,[[1.04,0],[2.03,.54],[2.03,1.66],[1.04,1.11]]);
    facet(red,[[0,1.72],[1.02,2.25],[2.03,1.72],[1.02,1.17]]);
    for(let j=0;j<3;j++){
      const u=start+(2.41+j*.93)*scale;
      const stroke=(l,r,b,t)=>box(dark,u+l*scale,u+r*scale,4.99+b*scale,4.99+t*scale,.085,.02);
      stroke(.08,.72,0,.135);stroke(.08,.72,.69,.825);
      stroke(0,.15,j===1?-.4:.07,.76);stroke(.65,.8,.07,j===1?.76:1.28);
    }
  }
  if(edge===4){
    // U 11.32–35.11 under the front lip on pass 2. The outer plane
    // of the lip is 1.49–1.69 m, wall .58–.60 m. Preserve the BU
    // outline, measuring depth from the face on the same pass.
    canopy(11.18,35.39);
    for(const u of docks)loading(u);
    sign(24.67);
    for(const u of [14.06,18.64,23.13])win(u,5.48,1.03,.58);
    // Two lower, smaller dark slots, not another row of tall lights.
    for(const u of [6.45,11.02])box(dark,u-.29,u+.29,5.18,5.5,.04);
    win(9.48,1.42,1.2,1.15);
    const low=sill(4.62);
    box(dark,3.58,5.76,low-.18,3.06,.055);
    box(red,3.72,5.62,low-.12,2.98,.082);
    for(let j=1;j<8;j++)box(brow,3.74,5.6,low+(2.98-low)*j/8-.015,low+(2.98-low)*j/8+.015,.09);
    box(brow,3.38,5.94,3.1,3.23,.69);
    clearance(3.38,5.94,.69,3.10);
  }else if(edge===0){
    // Only the two red bays wholly visible before the vehicle. The end
    // of the canopy remains approximate where the view is obscured.
    canopy(2.2,26.72);
    sign(9.85);
    for(const u of [12.6,15.6])loading(u);
  }else if(edge===5){
    const s=sill(.99);
    box(brow,.30,1.68,s-.10,2.4,.09);
    box(red,.36,1.62,s-.07,2.33,.12);
    box(dark,.61,1.37,1.22,2.08,.135);
    box(brow,.16,1.84,2.4,2.49,.81);
    clearance(.16,1.84,.81,2.4);
    win(.99,2.61,.80,.61);
    win(4.14,1.49,1.06,1.12);
  }
  return true;
}
