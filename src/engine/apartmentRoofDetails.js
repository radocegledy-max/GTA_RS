import {roof4620} from './service4620.js';
import {roofBox} from './rimava.js';

// Registered SRF1 returns in a plan-aligned frame, checked against the
// GKÚ/NLC 2024 orthomosaic. The street photographs are cropped below
// the ridges. Leave BU wall heights and every window axis untouched.
//
// Malohontská steps from W to E. Columns: axis, main rectangle, transverse
// tilt of the eave in plan, cap height over existing folded rim, centres.
// The point strips with the red metal finish measure 4.6–4.8 m wide. Their
// front edges are a better height constraint than the second drive whose
// duplicate street wall and ground are both displaced by about 4 metres.
// Tops are local to the eaves so that an editor height change carries them.
const malohontska = {
  2230:[.814452,.580231, 0,37.28, 0,14.01,0,1.90, [10.02,28.10]],
  2232:[.816641,.577146, .32,55.25, .65,14.78,.22,2.03, [9.85,27.90,45.98]],
  2233:[.814665,.579931, .26,37.33, .54,14.51,.05,1.97, [9.99,28.01]],
  2231:[.814665,.579931, .29,37.25, .54,14.53,.1,2.14, [9.95,27.98]],
  2229:[.816024,.578017, .26,37.5, .52,14.51,.1,2.13, [9.97,27.93]]
};

// Axis, width, depth, estimated rise over flat parapet, [u,v] centres.
// On Jánošíkova and Bartóka the two end rooms are visible from the street
// scan. Photogrammetric plan spacing places the occluded central copies.
// Do not extrapolate on Mikszátha, where the image has only one housing.
const lifts = {
  607:[.77527,-.63163,4.04,4.02,1.84, [[9.07,4.48],[27.10,4.22],[45.12,3.98]]],
  2542:[-.99941,-.03428,3.92,3.98,2.44, [[9.1,8.7],[27.15,8.65],[45.17,8.58]]],
  4605:[-.85046,-.52604,4.15,3.8,2.72, [[9.15,8.20]]]
};

// Vent boxes have a much smaller plan than a stairwell or plant room.
// In particular, the narrow returns above 4347 are an aerial, not a flue.
const vents = {
  4347:[.02846,.99959,.78,1.06,[[13.11,3.36,.98],[15.96,3.52,.98],
                               [12.94,10.48,1.87],[15.72,10.58,1.08]]],
  4707:[.54183,-.84049,.57,1.19,[[8.85,4.69,1.43],[11.68,4.69,1.43],[11.68,11.44,1.43],
                                 [27.42,4.76,1.43],[30.22,4.76,1.43],[30.22,11.47,1.43]]]
};

function frame(p,ux,uz){
  const len=Math.hypot(ux,uz),dx=ux/len,dz=uz/len;
  const a=Math.min(...p.map(([x,z])=>x*dx+z*dz));
  const b=Math.min(...p.map(([x,z])=>z*dx-x*dz));
  return (u,v)=>({x:(a+u)*dx-(b+v)*dz,z:(a+u)*dz+(b+v)*dx,dx,dz});
}

function foldedCaps(b,builder,base,row){
  const [dx,dz,a,c,v0,v1,skew,cap,centres]=row;
  const at=frame(b.p,dx,dz);
  const flashing=base+b.h+b.foldedRim, deck=base+b.h+.04;
  // The orthophoto shows a low centre ridge with hips only on the two
  // free ends. Interpolate the unseen centre below the observed housings.
  const eave=flashing-.1, ridge=flashing+cap*.43;
  const front=v0-.15,back=v1+.15,mid=(v0+v1)/2;
  const point=([u,v,y])=>{
    const {x,z}=at(u,v+skew*(u-a)/(c-a));
    return [x,y,z];
  };
  const top=(...p)=>{
    const uv=p.map(([u,v])=>[u/4,v/4]);
    if(p.length===3)builder.addTri('burgundyRoof',...p.map(point),...uv,[0,1,0],null,true);
    else builder.addQuad('burgundyRoof',...p.map(point),...uv,[0,1,0],null,true);
  };
  const side=(p,q,normal)=>{
    const w=Math.hypot(q[0]-p[0],q[1]-p[1])/4;
    builder.addQuad('burgundyRoof',point([p[0],p[1],deck]),point([q[0],q[1],deck]),
      point(q),point(p),[0,0],[w,0],[w,(q[2]-deck)/4],[0,(p[2]-deck)/4],normal,null,true);
  };
  const A=[a,front,eave],B=[c,front,eave],C=[c,back,eave],D=[a,back,eave];
  const L=[a+(b.i===2230?mid-front:0),mid,ridge];
  const R=[c-(b.i===2229?mid-front:0),mid,ridge];
  top(A,B,R,L);
  top(D,L,R,C);
  side(A,B,[dz,0,-dx]);side(C,D,[-dz,0,dx]);
  if(b.i===2230){top(A,L,D);side(D,A,[-dx,0,-dz]);}
  else {side(D,L,[-dx,0,-dz]);side(L,A,[-dx,0,-dz]);}
  if(b.i===2229){top(B,C,R);side(B,C,[dx,0,dz]);}
  else {side(B,R,[dx,0,dz]);side(R,C,[dx,0,dz]);}

  for(const u of centres){
    const y=flashing+cap;
    // The small red roofs terminate on the common ridge. Their diagonal
    // change of slope is visible in all eleven square plan projections.
    const lo=u-2.33,hi=u+2.33,v=v0+2.86;
    const P=[lo,v,y],Q=[hi,v,y-.09],S=[lo,mid,y-.09],T=[hi,mid,ridge+.06];
    top(P,Q,S);top(Q,T,S);
    side(P,Q,[dz,0,-dx]);side(Q,T,[dx,0,dz]);
    side(T,S,[-dz,0,dx]);side(S,P,[-dx,0,-dz]);
  }
}

export function renderApartmentRoofDetails(b,builder,base){
  if(b.c!=='cinziak'||b.rf?.m!=='flat')return;
  if(b.i===2383&&b.source4620)return roof4620(b,builder,base);
  const folded=malohontska[b.i];
  if(folded&&b.foldedRim)return foldedCaps(b,builder,base,folded);
  if(b.blockRoof||b.series?.rooms?.length)return;
  const row=lifts[b.i]??vents[b.i];
  if(!row)return;
  const [dx,dz,w,d]=row,at=frame(b.p,dx,dz);
  const lift=!!lifts[b.i];
  const start=base+b.h+.06;
  for(const [u,v,rise] of (lift?row[5]:row[4])){
    const room=at(u,v);
    const y=base+b.h+.42+(lift?row[4]:rise);
    const lip=lift?.16:.09;
    roofBox(builder,room,0,0,start,y-.08,w,d,'plasterClean',[.66,.64,.60]);
    roofBox(builder,room,0,0,y-.09,y,w+lip,d+lip,lift?'roofFlatWhite':'anthraciteMetal');
  }
  if(b.i===4347){
    const mast=at(15.47,5.25);
    const end=base+b.h+8.64;
    builder.antennaPass?.(true);
    roofBox(builder,mast,0,0,start,end,.12,.12,'anthraciteMetal');
    roofBox(builder,mast,0,0,end-1.48,end-1.39,1.75,.12,'anthraciteMetal');
    builder.antennaPass?.(false);
  }
}
