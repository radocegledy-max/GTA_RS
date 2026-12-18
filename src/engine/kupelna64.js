import {renderHouseFront58} from './houseFronts58.js';
import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';
import {renderYardSections54} from './yardSections54.js';

// Kúpeľná 1006/9. The street house and the smaller red pitch in the
// courtyard are two registered objects. The orthophoto and SRF1 show
// the wing and the low white link between them beyond both plans.
// Keep the survey footprints and parcel attributes intact.
const c=x=>new Color('#'+x).toArray();
const cream=c('f4deae'),light=c('ffedc5'),oak=c('754637'),brown=c('622f25');
const basecoat=c('b09c91'),metal=c('473b39'),tile=c('aa483d'),up=[0,1,0];
const crest=7.76;

function house(b){
  return b.i===2769&&b.c==='house'&&b.r==='roofTerra'&&b.rf?.m==='mansard'&&b.h===5&&
    b.p?.length===8&&b.p[1][0]===141.7&&b.p[2][1]===530.5&&b.p[6][0]===146.8;
}
function yard(b){
  return b.i===5835&&b.c==='garage'&&b.yardSection54&&b.h===4.02&&b.surveyRidge===6.64&&
    b.p?.length===4&&b.p[0][0]===152.1811&&b.p[2][1]===533.2583;
}
export function prepareKupelna64(models){
  for(const b of models){
    if(b.ho?.length||b.west||b.square||b.airborneRoof||!Number.isFinite(b.yg))continue;
    if(house(b)){
      b.surveyRidge=crest;b.rise=crest-b.h;
    }else if(!yard(b))continue;
    b.kupelna64=true;
  }
}
function facade(f,base,a,b){
  return localFacade47({p:[f.at(...a),f.at(...b)]},0,f.builder,base);
}
function wall(f,base,height,windows=[],bottom=-2){
  const cells=windows.map(([l,r,b,t])=>({l,r,b,t}));
  perforatedWall(f.builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,bottom,height,cells,cream);
  if(bottom<0)f.face(0,f.L,-2,.75,.004,basecoat);
  for(const [l,r,b,t,split] of windows){
    f.side(l,b,t,-.16,0,1,light);f.side(r,b,t,-.16,0,-1,light);
    f.slab(l,r,t,-.16,0,[0,-1,0],light);f.slab(l,r,b,-.16,0,up,light);
    f.face(l,r,b,t,-.16,oak);
    const divider=l+(r-l)*(split||0);
    for(const [L,R] of (split?[[l,divider],[divider,r]]:[[l,r]])){
      f.face(L+.065,R-.065,b+.071,t-.055,-.15,undefined,'winGlassModern');
      f.box(L+.011,R-.011,b+.012,b+.063,-.15,-.125,oak);
    }
    f.box(l-.046,r+.046,b-.05,b,-.15,.095,brown);
  }
}
function rooflight(f,x,z,run,slope,h){
  const t=(z0,d)=>h+(z0-z)*slope+d;
  const panel=(l,r,s,e,d,col,mat)=>{
    const point=(u,v)=>f.p(u,t(v,d),v);
    const q=Math.hypot(slope,1);
    f.builder.addQuad(mat,point(l,s),point(r,s),point(r,e),point(l,e),
      [0,0],[1,0],[1,1],[0,1],[-slope*f.n[0]/q,1/q,-slope*f.n[2]/q],col);
  };
  panel(x-.485,x+.485,z-run,z+run,.052,metal,'plasterClean');
  panel(x-.398,x+.398,z-run+.078,z+run-.078,.07,undefined,'winGlassModern');
}
function triangle(f,a,b,c){
  f.builder.addTri('plasterClean',f.p(...a,0),f.p(...b,0),f.p(...c,0),[0,0],[1,0],[.5,1],f.n,cream);
}
function end(f,base,windows){
  wall(f,base,5,windows?[[1.58,3.32,1.8,3.45,.49]]:[]);
  triangle(f,[0,5],[1.84,5],[1.84,6.91]);
  triangle(f,[3.86,5],[5.7,5],[3.86,6.91]);
  const top=facade(f,base,[1.84,0],[3.86,0]);
  wall(top,base,6.91,windows?[[.97,1.958,5.16,6.36]]:[],5);
  for(const [l,r,h,k]of [[0,1.84,5,6.91],[1.84,3.86,6.91,6.91],[3.86,5.7,6.91,5]]){
    const p=(u,v)=>f.p(u,v,.048);
    f.builder.addQuad('plasterClean',p(l,h-.184),p(r,k-.184),p(r,k-.05),p(l,h-.05),[0,0],[1,0],[1,1],[0,1],f.n,light);
    f.builder.addQuad('plasterClean',p(l,h-.05),p(r,k-.05),p(r,k),p(l,h),[0,0],[1,0],[1,1],[0,1],f.n,brown);
  }
}
function frontHouse(b,builder,base,key,rgb,grid){
  // +X back from the kerb, +Z along wall 1. Eave traces on the two
  // long sides of the extension sit at Z=0.1 and Z=9.2. The street
  // elevation has two brown casements, no front door (1776946727.732363).
  const street=localFacade47(b,1,builder,base);
  const f=facade(street,base,[0,0],[0,-1]);
  const face=(a,b)=>facade(f,base,a,b);
  const L=street.L,W=5.7,E=12.48,S=9.19,M=3.18;
  grid.addPolygon([[W,0],[W,S],[E,S],[E,0]].map(p=>f.at(...p)));
  // Keep the 1776946726.533110 survey on wall 1, including its
  // recessed joinery, exterior surrounds and measured plinth.
  if(!renderHouseFront58(b,1,builder,base,[]))wall(street,base,5,[[1.94,3.92,1.8,3.45,.49],[6.62,8.64,1.8,3.45,.49]]);
  street.box(.09,.69,.97,1.61,.008,.075,basecoat);
  street.face(.115,.665,1,1.58,.081,c('bea388'));
  end(face([0,L],[W,L]),base,true);
  end(face([W,0],[0,0]),base,false);
  wall(face([E,0],[W,0]),base,5);
  wall(face([W,L],[W,S]),base,5);
  wall(face([W,S],[E,S]),base,5,[[2.53,3.76,1.85,3.43]]);
  const back=face([E,S],[E,0]);
  wall(back,base,5);
  triangle(back,[0,5],[S,5],[S-M,crest]);

  // A clipped gable at each end of the front roof, and a cross-ridge
  // defining both valleys. Each interior edge has two incident faces.
  const A=[0,0,5],B=[0,L,5],C=[W,L,5],D=[W,0,5],J=[W,S,5];
  const a=[1.84,0,6.91],d=[3.86,0,6.91],g=[1.84,L,6.91],e=[3.86,L,6.91];
  const north=[2.85,.94,crest],south=[2.85,L-.94,crest],mid=[2.85,M,crest];
  const j=[E,0,5],k=[E,S,5],t=[E,M,crest];
  function patch(...pts){
    for(let i=1;i<pts.length-1;i++){
      const tri=[pts[0],pts[i],pts[i+1]];
      builder.addTri(key,...tri.map(([x,z,y])=>f.p(x,y,z)),...tri.map(([x,z])=>[x/3,z/3]),up,rgb,true);
    }
  }
  patch(A,B,g,a);patch(a,g,south,mid,north);
  patch(a,north,d);patch(g,e,south);
  patch(d,north,mid,D);patch(e,C,J,mid,south);
  patch(D,mid,t,j);patch(mid,J,k,t);
  f.box(-.29,.01,4.87,4.99,-.06,L+.06,light);
  f.box(-.33,.01,4.99,5.04,-.06,L+.06,tile);
  f.box(-.365,-.29,4.89,5.02,-.06,L+.06,brown);
  for(const z of [-.11,S+.04])f.box(W,E,4.87,5.03,z,z+.09,brown);
  // Rooflights from opposite views 1776946734.028441 / 1776946720.836657.
  for(const x of [8.6,10.47])rooflight(f,x,1.6,.47,(crest-5)/M,5+1.6*(crest-5)/M);
  rooflight(f,8.91,6.93,.55,(5-crest)/(S-M),5+(S-6.93)*(crest-5)/(S-M));
  // The masonry chimney is distinct in the end view and SRF1. Ignore
  // isolated point clusters over the other roof surfaces.
  f.box(4.29,4.68,6.05,8.06,9.42,9.82,cream);
  f.box(4.22,4.75,8.06,8.13,9.35,9.89,metal);
  f.box(4.4,4.57,8.13,8.32,9.53,9.71,metal);
  f.box(4.29,4.67,8.32,8.36,9.42,9.82,metal);
}
function courtyard(b,builder,base,key,rgb,grid){
  // Frame of cadastral wall 0. U=1.905 and V=-.583 reproduce the
  // cut and ridge of yardSections54. The measured wall is under the
  // existing eave, 1.95 m beyond the cadastral edge. The rooflight
  // and high horizontal window are clear on 1776946720.836657.
  const f=localFacade47(b,0,builder,base);
  const x=1.90458,d=1.95,w=8.99,cap=1.68;
  const fall=v=>6.64-.78*(v+.58294);
  const face=(a,b)=>facade(f,base,a,b);
  const join=v=>(12.48-14.51279215-.0390281*v)/.99923811;
  const l=[join(-4.04),-4.04],r=[join(cap),cap];
  const corner=[-.01397,-4.04122];
  const plan=ring=>grid.addPolygon(ring.map(q=>f.at(...q)));
  plan([corner,l,r,[x,cap],[x,0],[0,0]]);
  plan([[x,0],[x,d],[w,d],[w,0]]);
  wall(localFacade47(b,1,builder,base),base,b.h);
  wall(localFacade47(b,2,builder,base),base,b.h);
  wall(face([w,0],[f.L,0]),base,b.h);
  wall(face([x,d],[w,d]),base,fall(d)-.045,[
    // The hedge masks the left reveal of the first window. Retain
    // the visible right edge and sill, estimate the concealed width.
    [.22,1.56,1.74,3.10],[3.46,5.48,2.38,3.17]
  ]);
  for(const [u,start,dir] of [[x,cap,-1],[w,0,1]]){
    const l=dir<0?start:d,r=dir<0?d:start;
    const g=face([u,l],[u,r]);
    wall(g,base,fall(d)-.045);
    const slope=fall(d)-.045;
    triangle(g,[0,slope],[g.L,slope],[dir<0?0:g.L,fall(start)-.045]);
  }
  // Close the gable above the flat link all the way to the soffit.
  const g=face([x,0],[x,cap]);
  wall(g,base,fall(cap)-.045,[],4.1);
  triangle(g,[0,fall(cap)-.045],[cap,fall(cap)-.045],[0,fall(0)-.045]);
  wall(face([corner[0],corner[1]],l),base,4.1);
  wall(face(r,[x,cap]),base,4.1);
  // Two non-overlapping additions to the white cap. The same strip
  // closes the junction under the pitch, without any street gate.
  for(const ring of [[l,corner,[0,0],[join(0),0]],[[join(0),0],[x,0],[x,cap],r]]){
    builder.addQuad('roofFlatWhite',...ring.map(([u,v])=>f.p(u,4.1,v)),...ring.map(([u,v])=>[u/3,v/3]),up);
  }
  f.box(join(cap),x,4,4.12,cap,cap+.07,metal);
  f.box(x,w,4.29,4.42,2.23,2.3,brown);
  rooflight(f,6.76,1.075,.44,-.78,fall(1.075));
  renderYardSections54(b,base+b.h,builder,key,rgb);
}
export function renderKupelna64(b,builder,base,key,rgb,grid){
  if(!b.kupelna64||b.ho?.length||b.f?.[1]&1)return false;
  if(house(b))frontHouse(b,builder,base,key,rgb,grid);
  else if(yard(b))courtyard(b,builder,base,key,rgb,grid);
  else return false;
  return true;
}
