import {Color} from 'three';
import sections from '../data/house-sections58.json' with {type:'json'};
import fronts from '../data/house-openings58.json' with {type:'json'};
import {perforatedWall} from './facadePlan.js';
import {localFacade47} from './retail47.js';

// XGRIDS panoramas and the corresponding SRF1 wall slices, measured in metres.
// Each address has its own openings, joinery, colours and exterior hardware.
// Reuse the construction details only. Do not copy openings to a neighbour.
// Roof returns show three or four hip faces. Rear hips can be extrapolated.
const eligible=b=>b.c==='house' && !b.west && !b.zbgis && !b.square;
const paint=hex=>new Color('#'+hex).toArray();
const white=paint('eae3d9'),iron=paint('57443f'),grey=paint('8b8783');

export function prepareHouseFronts58(models){
  for(const b of models){
    const s=sections[b.i];
    if(!s || !eligible(b) || b.sectionEave || b.roof46 || b.airborneRoof ||
       b.ringHeights || b.ho?.length || Math.abs(b.h-s.previous[0])>.001 ||
       b.p.length!==s.edges ||
       !b.p.every(([x,z])=>s.v.some(([u,v])=>Math.hypot(u-x,v-z)<.00002)))continue;
    if(s.h!==b.h){
      b.estimate={source:'scan',h:s.h};
      b.calibrated=false;
    }
    b.h=b.sectionEave=s.h;
    b.rf={m:'hip',e:b.p};
    b.surveyRidge=s.crest;
    b.rise=s.crest-b.h;
    b.roof46=s;
  }
}

// Finish a stripe at each reveal, even at the low windows on Nová 907/8.
function stripe(f,cuts,b,t,colour){
  let x=0;
  for(const q of cuts.filter(q=>q.b<t && q.t>b).sort((a,c)=>a.l-c.l)){
    if(q.l>x)f.face(x,q.l,b,t,.009,colour);
    x=Math.max(x,q.r);
  }
  if(x<f.L)f.face(x,f.L,b,t,.009,colour);
}

function inset(f,cut,trim,rim,blind){
  const {box}=f,{l,r,b,t,posts}=cut;
  f.side(l,b,t,-.145,0,1,rim);
  f.side(r,b,t,-.145,0,-1,rim);
  f.slab(l,r,b,-.145,0,[0,1,0],rim);
  f.slab(l,r,t,-.145,0,[0,-1,0],rim);
  box(l-.036,r+.036,b-.03,t+.03,-.16,-.14,trim);
  f.face(l+.058,r-.058,b+.058,t-.058,-.139,undefined,'winGlassModern');
  for(const u of posts){
    const x=l+(r-l)*u;
    box(x-.034,x+.034,b+.014,t-.012,-.136,-.092,trim);
  }
  box(l-.044,r+.044,b-.049,b,-.084,.078,trim);
  if(blind){
    box(l-.05,r+.05,t-.121,t+.034,-.09,.064,trim);
    for(let d=.12;d<blind;d+=.061)
      box(l+.012,r-.012,t-d-.06,t-d,-.061,-.032,trim);
  }
}

function unit(f,l,s){
  const {box}=f,r=l+.94,t=s+.59;
  box(l,r,s,t,.012,.345,white);
  box(l+.05,l+.57,s+.041,t-.04,.345,.359,grey);
  for(let i=0;i<8;i++){
    const y=s+.06+i*.062;
    box(l+.058,l+.565,y,y+.021,.358,.375,white);
  }
  for(const x of [l+.13,r-.16])box(x,x+.05,s-.062,s,0,.33,iron);
}

// The sloping upper wall is split wherever the roof triangulation intersects
// its edge. Cut *each* strip, including short ones through the middle of a
// window. The jambs, glazing and sill are then built only once per opening.
function upperStrip(f,cuts,tint,l,r,yTop,pTop,qTop){
  if(!cuts.some(q=>q.r>l && q.l<r))return false;
  const height=x=>pTop+(qTop-pTop)*(x-l)/(r-l)-f.base;
  const fill=(a,b,s,cap)=>{
    if(b-a<.000001)return;
    const A=f.p(a,s,0),B=f.p(b,s,0),C=f.p(b,cap(b),0),D=f.p(a,cap(a),0);
    f.builder.addQuad('plasterClean',A,B,C,D,[0,0],[1,0],[1,1],[0,1],f.n,tint);
  };
  let at=l;
  const bottom=yTop-f.base;
  for(const q of cuts){
    if(q.r<=l || q.l>=r)continue;
    const x=Math.max(q.l,l),z=Math.min(q.r,r);
    fill(at,x,bottom,height);
    fill(x,z,bottom,()=>q.b);
    fill(x,z,q.t,height);
    at=z;
  }
  fill(at,r,bottom,height);
  return true;
}

function balcony(f){
  const {box}=f,l=2.96,r=7.24;
  box(l,r,4.35,4.53,0,.98,white);
  box(l,r,5.46,5.51,.931,.98,iron);
  box(l,r,4.58,4.626,.931,.98,iron);
  for(let j=0;j<=23;j++){
    const u=l+.03+(r-l-.06)*j/23;
    box(u-.014,u+.014,4.53,5.46,.939,.967,iron);
  }
  for(const x of [l,r-.044]){
    box(x,x+.044,5.46,5.51,0,.963,iron);
    for(let i=1;i<=5;i++)box(x,x+.037,4.53,5.46,i*.15,i*.15+.031,iron);
  }
}

export function renderHouseFront58(b,i,builder,base,sectionWalls){
  const key=b.i+'_'+i,w=fronts[key];
  if(!w || !eligible(b) || Math.abs(w.h-b.h)>.005 || !b.p[i] ||
     (b.f?.[i]&1) || b.sectionWindows?.[i] || b.westGates?.[i] ||
     [...b.p[i],...b.p[(i+1)%b.p.length]].some((v,j)=>Math.abs(v-w.plan[j])>.002))return false;
  const f=localFacade47(b,i,builder,base);
  const {box,L}=f;
  const tint=paint(w.plaster),trim=paint(w.trim),edge=w.rim?paint(w.rim):tint;
  const cuts=w.windows.map(([l,b,r,t,...posts])=>({l,b,r,t,posts}));
  if(sectionWalls)sectionWalls[i]={tint,street:false,exposed:true};
  perforatedWall(builder,f.at(0,0),[f.a,f.c],f.n,L,base,-3,b.h,cuts,tint);
  stripe(f,cuts,-.47,w.line,paint(w.plinth));
  if(w.band)stripe(f,cuts,w.band[0],w.band[1],paint(w.band[2]));
  for(const q of cuts){
    const {l,r,b:s,t}=q;
    inset(f,q,trim,edge,w.shutters);
    if(w.rim){
      const size=key==='2738_0'?.195:.095;
      box(l-size,l,s-size,t+size,.002,.034,edge);
      box(r,r+size,s-size,t+size,.002,.034,edge);
      box(l,r,t,t+size,.002,.034,edge);
      box(l,r,s-size,s,.002,.034,edge);
    }
  }
  for(const x of w.pipes??[]){
    box(x-.048,x+.048,.09,b.h,.021,.122,iron);
    for(let y=.43;y<b.h-.2;y+=1.84)box(x-.062,x+.062,y,y+.033,.012,.137,grey);
  }
  for(const x of w.lamps??[])box(x-.069,x+.069,3.54,3.652,.008,.115,iron);
  if(w.air)unit(f,...w.air);
  if(w.upper && b.roof46 && b.roof46.crest===sections[b.i]?.crest && sectionWalls){
    const upper=w.upper.map(([l,b,r,t,...posts])=>({l,b,r,t,posts}));
    f.base=base;
    sectionWalls[i].cutStrip=(...args)=>upperStrip(f,upper,tint,...args);
    for(const q of upper)inset(f,q,trim,tint);
    if(key==='2638_7')balcony(f);
  }
  return true;
}
