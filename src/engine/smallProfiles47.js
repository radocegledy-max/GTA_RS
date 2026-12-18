// Registered SRF1 returns, checked against the GKÚ orthomosaic.
// [wall, crest, ridge in world XZ]. Thin closed rings keep the existing
// triangulator and, importantly, leave street-facing doors and photos intact.
import {roofBox} from './rimava.js';
const profiles = {
  // 688 and 489 returns on two close scan passes of the same pitched plane.
  1025:[4.43,6.91,[[-1486.13,444.603],[-1478.004,453.877],[-1478.094,453.956],[-1486.22,444.682]]],
  // Roof actually runs across the short dimension (410 returns at pitch .435).
  1396:[4.18,6.04,[[-949.826,433.092],[-949.736,433.171],[-953.351,437.277],[-953.441,437.197]]],
  // Two independent faces at slopes .588 and .582, 1080 and 592 returns.
  1426:[5.17,7.61,[[-997.812,705.054],[-997.409,705.255],[-998.281,706.999],[-998.684,706.798]]],
  // Shared hip. The opposite half belongs to the adjoining houses.
  2573:[6.15,9.24,[[-26.965,206.746],[-26.457,199.935],[-26.328,199.945],[-26.835,206.756]]],
  // Short street wing of the L plan, 423 inliers on the steep front.
  2583:[4.11,8.48,[[395.505,361.635],[395.575,361.538],[401.129,365.565],[401.058,365.662]]],
  // Trhové námestie, 305/219 returns. Adjacent unit continues the ridge.
  2804:[6.15,8.96,[[60.983,188.532],[61.049,188.432],[65.708,191.52],[65.641,191.62]]],
  // Continue the other street ridges up to the party lines. A second
  // scan pass duplicates the pitches 5–6 m higher. Use the ground-
  // registered lower layers (510/380 and 392/258 returns respectively).
  2822:[6.18,8.99,[[53.422,183.521],[53.513,183.437],[61.023,188.415],[60.957,188.515]]],
  2814:[6.20,8.96,[[56.355,166.929],[56.499,166.998],[52.109,176.131],[51.958,176.076]]],
  // Corner roof, two street planes of slopes .622 and .605.
  2816:[6.2,8.96,[[51.942,176.108],[52.093,176.163],[50.074,180.364],[53.525,182.878],[53.415,183.014],[49.864,180.43]]],
  // 332 points on a low, nearly flat plane. 41 bright blue returns
  // at 17.48 m trace a narrow line across the property, not the house.
  5633:[3.35,3.83,[[645.809,-1224.175],[645.885,-1227.904],[649.065,-1227.839],[648.989,-1224.11]]],
};

export function prepareSmallProfiles47(models){
  for(const b of models){
    const row=profiles[b.i];
    if(row && b.c==='house'){
      const [eave,peak,cap]=row;
      b.h=eave;
      b.measuredEave47=eave;  // retain surveyed opening heights in metres
      b.surveyRidge=peak;
      b.rf={m:'mansard',e:b.p,k:[[cap,[]]]};
    }else if(b.i===3919 || b.i===3901 || b.i===3216){
      // Three contiguous parts of the filling station. Keep ground, footprint
      // and the original IDs. Absolute ceiling elevations are shared at seams.
      b.c='canopy';
      b.coveredLink47=true;
      b.h=(b.i===3919?-.42:b.i===3901 ? .16 : .01)-b.y0;
      b.surveyRidge=(b.i===3919?1.86:2.06)-b.y0;
      delete b.rf;
    }else continue;
    b.calibrated=false;
    b.rise=b.surveyRidge-b.h;
    b.estimate={source:'scan',h:b.h};
  }
}

const frame={x:1004.93262,z:987.83208,dx:.7011399518130744,dz:-.7130236798112385};
function at(u,v){
  return [frame.x+frame.dx*u-frame.dz*v,frame.z+frame.dz*u+frame.dx*v];
}
function rect(l,r,a,b){return [at(l,a),at(r,a),at(r,b),at(l,b)];}
const red=[.39,.025,.03];

export function renderCoveredLink47(b,builder,dem,grid){
  if(!b.coveredLink47)return false;
  if(b.i!==3919 && b.i!==3901 && b.i!==3216)return false;
  function box(u,v,y0,y1,w,d,k,c){roofBox(builder,frame,u,v,y0,y1,w,d,k,c);}
  if(b.i!==3919){
    // Roof return medians at y=.21 and -.01. The vertical red fascia is
    // supported from y=.21 to 2.19, along v=-2.1, over both pump lanes.
    const left=b.i===3901, l=left?-7.18:7.18, r=left?7.18:15.05;
    const floor=left ? .16 : .01, m=(r+l)/2;
    box(m,1.04,floor,1.99,r-l,6.24,'plasterClean',[.66,.68,.67]);
    box(m,1.04,1.99,2.06,r-l,6.24,'roofFlatWhite');
    box(m,-2.09,floor-.01,2.05,r-l,.12,'plasterClean',red);
    grid.addCeiling?.(rect(l,r,-2.15,4.16),floor);
    // Six measured uprights. The low object between the first two
    // islands has no returns above 1.72m (parked car), leave it open.
    for(const [u,a,z] of left?[[-6.06,.30,3.57],[1.33,.36,3.63]]:[[11.82,.30,3.72]]){
      const ground=dem.heightAt(...at(u,1.95));
      const v=(a+z)/2;
      box(u,v,ground-.3,ground+.16,1.06,z-a+1.22,'plinthArch');
      box(u,v,ground+.15,ground+2.10,.66,1.72,'plasterClean',[.42,.45,.5]);
      box(u,v,ground+1.26,ground+1.7,.69,1.15,'anthraciteMetal');
      box(u,v,ground+2.10,ground+2.28,.72,1.82,'plasterClean',red);
      for(const post of [a,z]){
        box(u,post,ground+.15,floor,.42,.46,'anthraciteMetal');
        box(u,post,ground+.14,ground+.36,.53,.58,'plasterClean',red);
      }
      grid.addPolygon(rect(u-.53,u+.53,a-.61,z+.61));
    }
    return true;
  }
  // 22 cm sections through the underside give a quarter-arc, followed
  // by a shallow return to the vertical red edge of the pump roof.
  const heights=[4.8,5.21,5.53,5.84,6.12,6.36,6.55,6.73,6.86,6.98,7.04,7.09,7.10];
  const [a,c,d,e]=b.p;
  const lerp=([x,z],[s,t],f)=>[x+(s-x)*f,z+(t-z)*f];
  function quad(k,p,q,r,s,tint){
    const [x,y,z]=q.map((v,i)=>v-p[i]),[u,v,w]=s.map((v,i)=>v-p[i]);
    const n=[y*w-z*v,z*u-x*w,x*v-y*u],len=Math.hypot(...n);
    const l=Math.hypot(x,y,z)/4,h=Math.hypot(u,v,w)/4;
    builder.addQuad(k,p,q,r,s,[0,0],[l,0],[l,h],[0,h],n.map(v=>v/len),tint);
  }
  const stationBase=b.y0;
  let previous;
  for(let i=0;i<=heights.length;i++){
    const f=i/(heights.length-1);
    const [l,r,h]=i===heights.length?[at(-7.18,-2.09),at(5.69,-2.09),6.82]:
      [lerp(e,a,f),lerp(d,c,f),heights[i]];
    const y=stationBase+h,high=y+.1;
    const point=([x,z],k)=>[x,k,z];
    const A=point(l,high),B=point(r,high),C=point(l,y),D=point(r,y);
    if(previous){
      const [P,Q,R,S]=previous;
      quad('roofFlatWhite',P,A,B,Q,[.67,.70,.72]);
      quad('roofSoffit',R,S,D,C);
      quad('anthraciteMetal',R,C,A,P);
      quad('anthraciteMetal',S,Q,B,D);
      grid.addCeiling?.([R,S,D,C].map(([x,,z])=>[x,z]),Math.min(y,R[1]));
    }else quad('anthraciteMetal',C,A,B,D);
    previous=[A,B,C,D];
  }
  return true;
}
