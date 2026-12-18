import earcut from 'earcut';
import {Color,Vector3} from 'three';
import {roofBox} from './rimava.js';
import {perforatedWall} from './facadePlan.js';
import {localFacade47} from './retail47.js';

// SRF1, GKÚ/NLC, 1776946093.726974, 1776946090.029277,
// 1776946286.007282 and 1776945921.834009. The fence and hedge hide
// the sills of the lower wing and the feet of the courtyard doors.
// Their levels, finish, thicknesses and rear pitch are approximations.
const plan={
  2082:[[80.3,535],[83.4,536.7],[82.7,537.9],[90.5,542.3],[93.1,537.5],[82.3,531.4]],
  2877:[[341.3,776.8],[336.3,785.3],[334.6,784.3],[331.3,789.8],[331.8,790.2],
    [335.9,792.6],[344.3,778.6],[343,777.8],[343.3,777.1],[342.4,776.6],[342,777.2]]
};
const valid=b=>{
  const ring=plan[b.i];
  return ring&&b.c===(b.i===2082?'house':'garage')&&!b.west&&!b.zbgis&&!b.ho?.length&&!b.airborneRoof&&
    b.p?.length===ring.length&&ring.every(([x,z],i)=>b.p[i][0]===x&&b.p[i][1]===z);
};
export function prepareCourt82(models){
  for(const b of models){
    if(!valid(b)||b.sectionEave||b.roof46||b.westGates)continue;
    const low=b.i===2082;
    if(b.h!==(low?2.77:4.2)||b.rf?.m!==(low?'mansard':'flat'))continue;
    b.h=low?2.51:3.445;
    b.r=low?'roofBitumen':'roofBrownTile';
    b.rf={m:'flat'};
    b.calibrated=false;
    b.estimate={source:'scan',h:b.h};
    b.courtyard82=true;
    if(!low)b.surveyRidge=5.91;
  }
}
const paint=h=>new Color('#'+h).toArray();
const sand=paint('e1b580'),ochre=paint('eca550'),brown=paint('613b29'),black=paint('312829'),
  white=paint('e1dcd5'),grey=paint('9d9a95'),dark=paint('554039'),metal=paint('716d68');
const measured={
  '2082_2':[[.09,2.63,0,1.82,'gate'],[3.36,4.23,0,2.04,'entry'],[5.13,6.31,0,1.68,'shutter']],
  '2877_0':[[1.89,2.84,.93,2.79],[3.77,5.48,.93,2.79],[6.02,6.98,.93,2.79]],
  '2877_2':[[.56,1.58,0,2.77,'entry'],[.60,1.51,4.11,4.87],
    [3.48,5.79,0,2.48,'gate'],[3.56,5.21,3.04,5.04,'balcony']]
};
export function courtFace82(b,i,builder,base,dem,grid){
  if(!b.courtyard82||!valid(b)||b.rf?.m!=='flat'||b.f?.[i]&1)return false;
  const f=localFacade47(b,i,builder,base),{x,z,a,c,n,L}=f;
  const lo=b.i===2082;
  const body=!lo&&i>=1&&i<=4;
  const height=b.h+(body?2.305:0);
  const bays=(measured[b.i+'_'+i]??[]).map(([l,r,s,t,kind])=>({
    l,r,b:s||dem.surfaceAt(...f.at((l+r)/2,0))-base-.04,t,kind
  })).filter(q=>q.t<height-.01);
  perforatedWall(builder,[x,z],[a,c],n,L,base,-3,height,bays,lo?ochre:sand);
  const box=(l,r,s,t,d,e,col)=>roofBox(builder,{x,z,dx:a,dz:c},(l+r)/2,(d+e)/2,base+s,base+t,r-l,e-d,'anthraciteMetal',col);
  for(const {l,r,b:s,t,kind} of bays){
    const trim=kind==='shutter'?white:dark;
    box(l,r,s,t,-.16,-.11,trim);
    for(const u of [l,r])box(u-.025,u+.025,s,t,-.12,.03,trim);
    for(const y of [s,t])box(l,r,y-.022,y+.022,-.12,.03,trim);
    if(kind==='gate'||kind==='shutter'){
      const shade=kind==='shutter'?grey:dark;
      f.face(l+.05,r-.05,s+.07,t-.07,-.10,shade);
      for(let y=s+.35;y<t-.2;y+=.35)box(l+.05,r-.05,y,y+.016,-.11,-.085,trim);
      if(kind==='shutter')box(l-.025,r+.025,t,t+.35,0,.052,white);
    }else if(kind==='entry'){
      f.face(l+.065,r-.065,s+.085,t-.08,-.10,lo?black:brown);
      box(r-.19,r-.145,s+.94,s+1.23,-.11,.012,grey);
      if(!lo)f.face(l+.14,r-.14,1.77,2.49,-.085,undefined,'winGlassModern');
    }else{
      f.face(l+.055,r-.055,s+.065,t-.06,-.10,undefined,'winGlassModern');
      if(r-l>1.3)box((l+r)/2-.024,(l+r)/2+.024,s,t,-.11,.005,trim);
      box(l-.035,r+.035,s-.06,s,0,.105,trim);
    }
  }
  if(lo&&i===2){
    box(3.64,6.58,2.65,2.77,-.03,1.17,ochre);
    box(3.64,6.58,2.75,2.8,1.15,1.21,brown);
  }else if(!lo&&i===2){
    box(.3,1.78,2.9,2.97,0,.61,grey);
    box(2.94,5.77,2.69,3.015,-.03,1.23,sand);
    box(2.94,5.77,3.015,3.065,0,1.23,black);
    box(2.99,5.72,3.05,3.95,1.15,1.2,dark);
    for(const u of [2.98,4.36,5.72])box(u-.024,u+.024,3.02,4.01,1.12,1.22,black);
    box(2.94,5.77,3.97,4.03,1.12,1.22,black);
    for(const u of [2.98,5.72])box(u-.025,u+.025,3.98,4.03,0,1.18,black);
    box(3.08,5.52,5.18,5.25,0,.69,grey);
  }else if(!lo&&i===0){
    for(const u of [1.84,5.74]){
      box(u-.065,u+.065,-.25,2.85,2.14,2.28,brown);
      grid?.addPolygon?.([f.at(u-.065,2.14),f.at(u+.065,2.14),f.at(u+.065,2.28),f.at(u-.065,2.28)]);
    }
    box(.38,L,2.73,2.83,2.12,2.31,brown);
  }
  return true;
}

// The tall end is flat and reaches 5.85 m. The street wing has a
// tiled pitch (fit 0.679) and a shallower metal canopy (fit 0.208).
export function courtRoof82(b,builder,top,key,rgb){
  if(!b.courtyard82||b.i!==2877||!valid(b)||b.rf?.m!=='flat')return false;
  const p=b.p,base=top-3.445;
  const {x,z,a,c,L}=localFacade47(b,0,builder,base);
  const local=([u,v])=>[(u-x)*a+(v-z)*c,(v-z)*a-(u-x)*c];
  const xyz=([u,v],h)=>[x+u*a-v*c,base+h,z+u*c+v*a];
  const pts=p.map(local);
  const cut=(s,t,k,d)=>s.map((v,i)=>v+(d-s[k])/(t[k]-s[k])*(t[i]-v));
  const split=cut(pts[5],pts[6],0,L);
  const main=[...pts.slice(1,6),split];
  const lower=[pts[0],pts[1],split,...pts.slice(6)];
  const ridge=-1.73;
  const cap=([u,v])=>3.445+.679*(1.73-Math.abs(v-ridge));
  const face=(material,A,B,C,D,color)=>{
    const P=new Vector3(...A),Q=new Vector3(...B),R=new Vector3(...C);
    const w=Q.distanceTo(P)/3,h=Q.distanceTo(R)/3;
    const n=Q.sub(P).cross(R.sub(P)).normalize().toArray();
    builder.addQuad(material,A,B,C,D,[0,0],[w,0],[w,h],[0,h],n,color);
  };
  function deck(poly,level,material,color){
    const ix=earcut(poly.flat());
    const uv=([u,v])=>[u/3.5,v/3.5];
    for(let i=0;i<ix.length;i+=3){
      const ids=ix.slice(i,i+3).reverse();
      const [A,B,C]=ids.map(j=>xyz(poly[j],level(poly[j])));
      const n=new Vector3(...B).sub(new Vector3(...A)).cross(new Vector3(...C).sub(new Vector3(...A))).normalize().toArray();
      builder.addTri(material,A,B,C,...ids.map(j=>uv(poly[j])),n,color,true);
    }
  }
  deck(main,()=>5.91,'roofFlatWhite',grey);
  for(const sign of [-1,1]){
    const strip=[];
    for(let j=0;j<lower.length;j++){
      const s=lower[j],t=lower[(j+1)%lower.length];
      if(sign*(s[1]-ridge)>=0)strip.push(s);
      if((s[1]-ridge)*(t[1]-ridge)<0)strip.push(cut(s,t,1,ridge));
    }
    deck(strip,cap,key,rgb);
  }
  // Join both roof levels and close the gables over the lower eave.
  const side=(s,t,lo,hi,material,color)=>{
    const A=xyz(s,lo(s)),B=xyz(t,lo(t)),C=xyz(t,hi(t)),D=xyz(s,hi(s));
    if(Math.abs(A[1]-D[1])<1e-5&&Math.abs(B[1]-C[1])<1e-5)return;
    const n=[-(B[2]-A[2]),0,B[0]-A[0]],length=Math.hypot(...n);
    const tri=(P,Q,R)=>builder.addTri(material,P,Q,R,[0,0],[1,0],[1,1],n.map(v=>v/length),color);
    if(Math.abs(B[1]-C[1])>1e-5)tri(A,B,C);
    if(Math.abs(A[1]-D[1])>1e-5)tri(A,C,D);
  };
  const crest=cut(pts[1],split,1,ridge);
  for(const [s,t] of [[split,crest],[crest,pts[1]]])side(s,t,cap,()=>5.75,'plasterClean',sand);
  for(const [s,t] of [[pts[4],pts[5]],[pts[5],split]])side(s,t,()=>3.445,()=>5.75,'plasterClean',sand);
  for(let j=0;j<main.length;j++)side(main[j],main[(j+1)%main.length],()=>5.75,()=>5.91,'anthraciteMetal',metal);
  for(let j=2;j<lower.length;j++){
    const s=lower[j],t=lower[(j+1)%lower.length];
    const parts=[s,t];
    if((s[1]-ridge)*(t[1]-ridge)<0)parts.splice(1,0,cut(s,t,1,ridge));
    for(let k=1;k<parts.length;k++)side(parts[k-1],parts[k],()=>3.445,cap,'plasterClean',sand);
  }
  const cover=[[.38,2.4],[L,2.4],[L,-.02],[.38,-.02]];
  const panel=(pt,d)=>xyz(pt,3.368-.208*pt[1]+d);
  face('anthraciteMetal',...cover.map(p=>panel(p,0)),grey);
  face('anthraciteMetal',...cover.map(p=>panel(p,-.078)).reverse(),metal);
  for(let i=0;i<4;i++){
    const s=cover[i],t=cover[(i+1)%4];
    face('anthraciteMetal',panel(s,-.078),panel(t,-.078),panel(t,0),panel(s,0),metal);
  }
  return true;
}
