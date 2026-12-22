import {localFacade47} from './retail47.js';

// L. Svobodu 1670/13–16. Colab wall 5872_3, package 808677f17aad3977dcbf56a8.
// The 232 x 256 crop is not at isotropic scale. Register each axis to the
// green returns on the end wall. Edge 1 is measured separately in SRF1.
// No screenshot, vehicle or tree pixels are used by the renderer.
const white=[.813,.822,.843],pearl=[.686,.709,.749],ash=[.444,.463,.512];
const slate=[.287,.305,.366],base=[.339,.361,.407],green=[.166,.578,.309];
const darkGreen=[.106,.394,.225],panel=[.365,.401,.467];
const cores=[2,6,11,15];

export function prepareSvobodu90(b){
  if(b.i!==5872||b.p?.length!==4||b.series?.floors!==8||b.series.entrances?.length!==4)return;
  // A 2.8 m step is correct. The former 5.40 m origin, however, put
  // glazing in opaque panels. Edge 2 returns recede at 4.1–5.4 m,
  // then 6.9–8.2 m. Edge 0 shows green floor lips every 2.8 m from 3.3.
  Object.assign(b.series,{svobodu90:true,sill:4.15,serviceBand:[1.32,2.50],basement:base});
}

function gable(i,L,H,stripe){
  const mirror=i===1;
  // Both gables have the same order of colours facing the porch side.
  // The unlit end has a small lateral registration difference of its own.
  const rect=(l,r,b,t,c)=>{
    if(mirror){
      l=L+.32-l;r=r===11.58?0:L+.32-r;
      stripe(Math.max(0,r),Math.min(L,l),b,t,c);
    }else stripe(l,r,b,t,c);
  };
  stripe(0,L,0,2.60,base);
  stripe(0,L,19.92,H,ash);
  stripe(0,L,22.72,Math.max(22.9,H-.82),pearl);
  stripe(0,L,Math.max(22.9,H-.82),H,ash);
  rect(0,3.83,22.72,H,ash);
  rect(10.24,11.58,22.72,H,ash);
  rect(2.28,9.15,5.08,21.40,ash);
  rect(2.75,5.46,5.08,8.29,white);
  rect(3.90,7.56,6.65,22.75,slate);
  rect(2.28,6.00,mirror?8.01:8.25,24.30,green);
}

// Measured colour bands across a complete face, not repeating one design
// on every core. The outer and inner pairs are mirror images. The centre
// of each shaft stays solid, even where a grey inset looks like a window.
function stairSide(L,H,stripe){
  const w=L/18;
  stripe(0,L,0,3.38,base);
  stripe(0,L,3.38,5.49,ash);
  stripe(0,L,22.12,H,pearl);
  for(const sign of [-1,1]){
    const rect=(a,c,b,t,color=green)=>sign<0?
      stripe((18-c)*w,(18-a)*w,b,t,color):stripe(a*w,c*w,b,t,color);
    rect(2,3,5.5,H,ash);rect(6,7,5.5,H,ash);
    rect(2,3,8.55,21.94);
    rect(2.18,2.82,11.91,17.33,ash);
    rect(2.18,2.82,11.91,14.57,slate);
    rect(6,7,8.38,22.02);
    rect(6.18,6.82,8.38,11.89,ash);
    rect(6.18,6.82,17.19,19.97,ash);
    for(const y of [10.98,16.58])rect(1.11,2,y,y+1.41);
    rect(3,3.60,13.83,15.17);
    for(const y of [10.98,13.78,16.58])rect(4.03,4.96,y,y+1.42);
    for(const y of [10.98,16.58])rect(5.36,6,y,y+1.42);
    for(const y of [8.36,13.78,19.48])rect(7,7.95,y,y+1.42);
  }
}
function balconySide(L,H,stripe){
  const w=L/18;
  stripe(0,L,0,3.28,base);
  stripe(0,L,3.28,5.64,ash);
  for(const j of cores){
    stripe(j*w,(j+1)*w,9.25,H,green);
    for(const y of [14.50,18.49])stripe((j-.53)*w,(j+1.48)*w,y,y+.78,green);
  }
}
export function svobodu90(b,i,bays,L,H,stripe){
  if(!b.series?.svobodu90||H<25.5)return;
  if(i===1||i===3){
    gable(i,L,H,stripe);
    return {paint:slate,bays};
  }
  if(i===2)stairSide(L,H,stripe);
  else balconySide(L,H,stripe);
  const source=i===0
    ? bays.filter(c=>!c.cellar||!cores.includes(Math.floor(18*(c.l+c.r)*.5/L)))
    : bays;
  const cells=source.map(c=>{
    if(c.cellar)return {...c,skol60:true,panes:2};
    if(!c.balcony)return {...c,skol60:true,panes:3};
    // SRF1: six projecting stacks, ~1.12 m beyond the plaster line.
    // The top green lip is a cover at 25.7 m, not another storey.
    const x=(c.l+c.r)/2,deck=Math.min(3.46,2*x-.08,2*(L-x)-.08);
    return {...c,skol60:true,panes:3,deck,reach:1.13,slabPaint:darkGreen,panel,
      hood:c.row===7,transom:true,transomHeight:.80};
  });
  return {paint:pearl,bays:cells};
}

// A green frame around each canopy is visible in the lower returns.
// Attach it to the actual porch rather than projecting it to scan Y.
// The existing stairs, door, landing and collision hull stay unchanged.
export function porchPaint90(b,builder,baseY,entries){
  const f=localFacade47(b,2,builder,baseY);
  for(const {edge,x,stairs:s} of entries){
    if(edge!==2||!s)continue;
    const {base:y,half,back,lip}=s;
    const d=lip+.132;
    for(const u of [x-half+.08,x+half-.08]){
      f.box(u-.079,u+.079,y,y+2.35,.002,back+.034,green);
    }
    f.box(x-half-.08,x+half+.08,y+2.34,y+2.57,d-.026,d,darkGreen);
  }
}
