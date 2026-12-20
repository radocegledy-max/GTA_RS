import {Color} from 'three';
import {localFacade47} from './retail47.js';

// Tomašovská 55. The atlas crop ends at the timber soffit. Register the
// three street frames against their recessed SRF1 returns, independently
// of the earlier image scale. The gable scan contains one broad reveal.
const fronts={
  1:[2.56,[[2.67,.82,4.21,2.18]],null,'SRF1'],
  2:[2.56,[[5.51,.94,7.10,2.21],[10.14,.94,11.67,2.21],[14.10,.94,15.55,2.21]],null,'photo+SRF1'],
};
const surveyed=b=>b.i===1438 && b.c==='house' && b.h===2.56 &&
  b.cloudRoof90?.h===b.h && b.cloudRoof90.v.length===6;
export function tomasovskaFront100(b){
  if(!surveyed(b))return;
  for(const i of [1,2]){
    if((b.f?.[i]&1) || b.sectionWindows?.[i])continue;
    (b.sectionWindows??={})[i]=fronts[i];
  }
}

const paint=s=>new Color(s).toArray();
const baseTone=paint('#59403c'),timber=paint('#583929'),metal=paint('#7c7870'),vent=paint('#4c291f');
export function tomasovskaEave100(b,builder,base,key,rgb,walls){
  if(!surveyed(b) || !walls?.[2]?.exposed ||
     b.sectionWindows?.[2]!==fronts[2])return walls;
  const f=localFacade47(b,2,builder,base),{L,p,n}=f;
  for(const i of [1,2]){
    if(!walls[i]?.exposed || b.sectionWindows[i]!==fronts[i])continue;
    const g=i===2?f:localFacade47(b,1,builder,base);
    g.box(0,g.L,-.28,.47,-.003,.014,baseTone);
    // Dark paired mark in the gable, centred above the single window.
    if(i===1){
      for(const u of [3.04,3.28])g.face(u-.067,u+.067,3.50,4.03,.014,vent);
    }
  }
  // The cadastral edge is skew to the ridge. Continue its measured
  // pitch rather than extending a flat strip past either end. Project
  // onto the same texture axes as houseSections.triangle.
  const [a,c]=b.p.slice(2).map(([x,z])=>b.cloudRoof90.v.find(
    ([u,v])=>Math.hypot(u-x,v-z)<.00001
  )[2]);
  const pitch=.764247, low=2.65;
  const left=(a-low)/pitch,right=(c-low)/pitch;
  const gx=f.a*(c-a)/L-pitch*n[0],gz=f.c*(c-a)/L-pitch*n[2],tilt=Math.hypot(gx,gz);
  const uv=([x,y,z])=>[(x*gz-z*gx)/(3.2*tilt),y*Math.hypot(1,tilt)/(3.2*tilt)];
  const A=p(0,a,0),B=p(L,c,0),C=p(L,low,right),D=p(0,low,left);
  builder.addQuad(key,A,D,C,B,uv(A),uv(D),uv(C),uv(B),[-gx,1,-gz],rgb);
  const panel=(a,b,c,d,normal,color)=>builder.addQuad('plasterClean',a,b,c,d,
    [0,0],[1,0],[1,1],[0,1],normal,color);
  const l=p(0,2.48,left),r=p(L,2.48,right);
  panel(l,r,C,D,n,timber);
  panel(p(0,2.48,0),p(L,2.48,0),r,l,[0,-1,0],timber);
  panel(p(0,2.48,0),l,D,A,[-f.a,0,-f.c],timber);
  panel(r,p(L,2.48,0),B,C,[f.a,0,f.c],timber);
  const lip=(s,y,d)=>p(s,y,d+.046);
  panel(lip(0,2.55,left),lip(L,2.55,right),lip(L,2.65,right),lip(0,2.65,left),n,metal);
  panel(lip(0,2.65,left),lip(L,2.65,right),C,D,[0,1,0],metal);
  panel(l,r,lip(L,2.55,right),lip(0,2.55,left),[0,-1,0],metal);
  const x=L-.40;
  f.box(x-.047,x+.047,.10,2.49,.018,.114,metal);
  f.box(x-.047,x+.047,2.42,2.49,.064,right+.02,metal);
  // Suppress only the fascia now replaced by the free street eave.
  const updated=walls.slice();
  updated[2]={...walls[2],exposed:false};
  return updated;
}
