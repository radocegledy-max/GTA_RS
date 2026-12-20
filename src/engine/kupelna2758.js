import {Color} from 'three';
import {localFacade47} from './retail47.js';

// Kúpeľná 1. 1776946814.378433, 1776946814.678247, 1776946816.377189,
// 1776946786.495788 and 1776946819.675136. The upper door sits a metre
// behind the wall, not on the front rail. The screen of #2753 conceals
// the threshold and part of the lower garden window. Omit movable items.
const colour=h=>new Color('#'+h).toArray();
const wall=colour('dfb9aa'),shade=colour('c99f90'),reveal=colour('bc9b91');
const cream=colour('f4f1e8'),glass=colour('5f6674'),slate=colour('3a393f');
const timber=colour('6f4436'),metal=colour('aaa8a1'),dark=colour('392924');
const frame=(b,builder,base)=>localFacade47({p:[b.p[3],b.p[0]]},0,builder,base);
const posts=[2.19,4.36];
const atLeft=4.66,atRight=9.58,back=-1.05,rail=.24;
export const plot2758=b=>b?.i===2758&&b.c==='house'&&!b.zbgis&&!b.ho?.length&&!b.west&&
  JSON.stringify(b.p)==='[[186.7,464.2],[176.9,458.8],[172,467.7],[181.8,473.1],[183.1,470.7],[183.8,471.1],[184.8,469.4],[184.1,469]]';
const active=b=>plot2758(b)&&b.h===4.9&&b.streetSurvey55?.roof?.crest===8.44&&
  b.rf?.m==='hip'&&b.sectionEave===4.9&&b.surveyRidge===8.44;

export function courtCollision2758(b,grid){
  if(!active(b))return false;
  grid.addPolygon(b.p.slice(0,4));
  const f=frame(b);
  for(const u of posts){
    const [x,z]=f.at(u,1.22);
    grid.addOrientedBox?.(x,z,.065,.065,Math.atan2(-f.c,f.a));
  }
  grid.addCeiling?.([f.at(1.82,0),f.at(1.82,1.51),f.at(4.93,1.51),f.at(4.93,0)],b.yg+.14+2.56);
  return true;
}

function apertures(f,x0,x1,y0,y1,v,cells,tint){
  let x=x0;
  const panel=(l,r,s,t)=>{if(r-l>.001&&t-s>.001)f.face(l,r,s,t,v,tint);};
  for(const [l,r,s,t,n] of cells){
    const z=v-.16;
    panel(x,l,y0,y1);panel(l,r,y0,s);panel(l,r,t,y1);
    f.side(l,s,t,z,v,1,reveal);f.side(r,s,t,z,v,-1,reveal);
    f.slab(l,r,t,z,v,[0,-1,0],reveal);
    f.slab(l,r,s,z,v,[0,1,0],reveal);
    const sill=n?s:s+1.04;
    const lip=s<0?timber:cream;
    if(!n)f.face(l,r,s,sill,z,lip);
    f.face(l,r,sill,t,z,glass,'winGlassModern');
    for(const a of [l,r-.062])f.box(a,a+.062,s,t,z,z+.034,lip);
    for(const y of [sill,t-.062])f.box(l,r,y,y+.062,z,z+.034,lip);
    if(s>0)f.box(l-.07,r+.07,s-.055,s,z,v+.06,cream);
    for(let i=1;i<n;i++){
      const m=l+(r-l)*i/n;
      f.box(m-.038,m+.038,s,t,z,z+.053,cream);
    }
    x=r;
  }
  panel(x,x1,y0,y1);
}

function porch(f){
  const quad=(p,n,col)=>f.builder.addQuad('plasterClean',...p,[0,0],[1,0],[1,1],[0,1],n,col);
  const x=3.38,v=1.51;
  for(const u of posts)f.box(u-.065,u+.065,-1.2,2.77,1.155,1.285,timber);
  for(const dir of [-1,1]){
    const a=x+dir*1.56;
    const top=d=>[f.p(x,3.98,d),f.p(a,2.70,d)];
    const slope=1.28/1.56;
    const n=[dir*f.a*slope,1,dir*f.c*slope].map(q=>q/Math.hypot(slope,1));
    quad([...top(0),...top(v).reverse()],n,slate);
    f.box(a-.034,a+.034,2.61,2.71,0,v,dark);
    f.builder.addTri('plasterClean',f.p(x,3.98,v),f.p(a,2.7,v),f.p(x,2.7,v),
      [0,1],[1,0],[0,0],f.n,timber);
  }
  f.box(1.82,4.94,2.58,2.71,0,v,timber);
}

function balcony(f){
  const left=atLeft,right=atRight;
  f.box(left-.06,right+.06,3.08,3.32,back,.36,shade);
  f.box(left-.07,right+.07,3.29,3.34,back,.37,cream);
  for(let i=0;i<=4;i++){
    const u=left+(right-left)*i/4;
    f.box(u-.021,u+.021,3.33,4.37,rail-.021,rail+.021,metal);
  }
  for(const h of [3.50,3.66,3.82,3.98,4.14,4.32]){
    const w=h===4.32?.042:.016;
    f.box(left,right,h,h+w,rail-w/2,rail+w/2,metal);
    for(const u of [left,right])f.box(u-w/2,u+w/2,h,h+w,0,rail,metal);
  }
}

function chimney(f,builder){
  // Ridge crossing at V=-2.62. The small metal terminal is above
  // the square masonry chimney and has a separate audit bound.
  f.box(4.44,5.04,7.77,9.01,-2.93,-2.33,shade);
  f.box(4.34,5.14,9.01,9.10,-3.03,-2.23,slate);
  builder.antennaPass?.(true);
  f.box(4.67,4.81,9.10,9.41,-2.7,-2.56,dark);
  f.box(4.57,4.91,9.41,9.48,-2.8,-2.46,slate);
  builder.antennaPass?.(false);
}

export function court2758(b,i,builder,base,walls){
  if(i<3||!active(b))return false;
  // This spans edges 3 through 7. The protrusion in the source is
  // the canopy, not an enclosed stretch of the first storey.
  if(walls)walls[i]={tint:wall,exposed:false,cutStrip:()=>true};
  if(i!==3)return true;
  const f=frame(b,builder,base);
  const cap=6.85,leftCap=2.73;
  apertures(f,0,f.L,-2,3.08,0,[[3.08,4.02,-1,2.53,0],[6.38,8.06,1.45,2.59,2]],wall);
  f.face(0,leftCap,3.08,4.90,0,wall);
  apertures(f,leftCap,atLeft,3.08,5.84,0,[[3.12,4.23,4.46,5.63,2]],wall);
  apertures(f,atLeft,8.31,3.32,5.84,back,[[5.55,6.45,3.35,5.62,0],[6.49,8.09,4.31,5.62,2]],shade);
  const ceiling=(l,r,a,b,d,e)=>{
    f.builder.addQuad('plasterClean',f.p(l,a,d),f.p(r,b,d),f.p(r,b,e),f.p(l,a,e),
      [0,0],[1,0],[1,1],[0,1],[0,-1,0],timber);
  };
  const top=(l,r,y,z,t,h,v,col)=>f.builder.addQuad('plasterClean',f.p(l,y,v),f.p(r,z,v),f.p(r,h,v),f.p(l,t,v),
    [0,0],[1,0],[1,1],[0,1],f.n,col);
  const high=u=>u<=cap?7.27:7.27-(u-cap)*2.37/(f.L-cap);
  // Clipped gable ends and recessed loggia. A separate narrow lower
  // strip lets the tall window clear the sloped eave on the left.
  f.builder.addTri('plasterClean',f.p(0,4.9,0),f.p(leftCap,4.9,0),f.p(leftCap,6.83,0),
    [0,0],[1,0],[1,1],f.n,wall);
  top(leftCap,atLeft,5.84,5.84,6.83,7.27,0,wall);
  top(atLeft,cap,5.84,5.84,7.27,7.27,back,shade);
  top(cap,8.31,5.84,5.84,7.27,high(8.31),back,shade);
  top(8.31,atRight,3.32,3.32,high(8.31),high(atRight),back,shade);
  top(atRight,f.L,3.08,3.08,high(atRight),4.90,0,wall);
  f.side(atLeft,3.32,7.27,back,0,1,shade);
  f.side(atRight,3.32,high(atRight),back,0,-1,shade);
  ceiling(atLeft,cap,7.27,7.27,back,0);
  ceiling(cap,atRight,7.27,high(atRight),back,0);
  ceiling(leftCap,atLeft,6.83,7.27,0,.81);
  porch(f);balcony(f);chimney(f,builder);
  f.box(f.L-.23,f.L-.13,-.09,4.91,.02,.13,metal);
  return true;
}
