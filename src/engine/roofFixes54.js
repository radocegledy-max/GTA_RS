// Roofs of several parts, measured building by building on the state
// airborne scan (DMP 1.0 / DMR 5.0, ÚGKK SR, CC BY 4.0, flown 2019–2020)
// and the 2024 orthophoto (Ortofotomozaika SR, GKÚ Bratislava, NLC).
// Continues roofFixes53.js; every entry of roof-fixes54.json belongs to one
// building and carries the numbers read on that building.
//   q   one body: parts of the roof as in roof-fixes53.json
//   b   several bodies with their own eave, each
//     p   ring of the body inside the plan
//     e   plan edge carrying each edge of the ring (+1000: a share of it,
//         -1: a cut between two bodies)
//     q   parts of its roof, m roofing, c colour from the photo
//     rail  [height, edges of the body] of the railing of a roof terrace
//   heights h: eave or flat roof above the street; d: shift of a measured
//           section; with the numbers of the scan and the former value
//   levels  yg: street base of the building above datum, measured on the
//           terrain of the scan around its walls
//   lidar  n cells, fit and was: mean error in cm of the fitted and of
//          the former roof against the scan; eave and ridge above terrain
// Regenerate with scripts/roofs54/.
import data from '../data/roof-fixes54.json' with {type:'json'};
import {applyRoofFix53} from './roofFixes53.js';
import {splitAerial} from './aerialBuildings.js';

export const roofFixes54=data.roofs;

export function useRoofFixes54(models){
  let count=0;
  for(const b of models){
    // Street base of a building whose stored datum misses the ground.
    const level=data.levels?.[b.i];
    if(level&&Number.isFinite(b.yg)){
      b.y0=Math.min(b.y0??level.yg,level.yg);
      b.yg=level.yg;
    }
    // Height of a whole volume: h sets the eave or flat roof, d moves a
    // measured section (eave and ridge together), as aerialBuildings does.
    const t=data.heights?.[b.i];
    if(t&&Number.isFinite(b.h)){
      const d=t.h!=null?t.h-b.h:t.d;
      b.h=+(b.h+d).toFixed(3);
      for(const key of ['surveyRidge','sectionEave','blockHeight'])if(Number.isFinite(b[key]))b[key]+=d;
      b.estimate={source:'aerial',h:b.h};
      b.calibrated=false;
    }
    const f=data.roofs[b.i];
    if(!f||b.aerial||b.surveyWings||b.partOf!=null||!b.p||b.p.length<3)continue;
    count++;
    if(f.hand)delete b[f.hand];
    if(!f.b){applyRoofFix53(b,f);continue;}
    const photo=b.photoRoof;
    const bodies=f.b.map(q=>({p:q.p,e:q.e,h:q.q[0].y,...(q.m?{r:q.m,c:q.c}:{})}));
    splitAerial(b,bodies,(part,q)=>{
      const body=f.b[bodies.indexOf(q)];
      applyRoofFix53(part,{q:body.q});
      if(body.rail)part.terraceRail54=body.rail;
      if(!body.m&&photo)part.photoRoof=photo;
      // Share of a wall of the whole plan: [edge, metres from its start],
      // for openings measured along that wall (measuredFronts.js).
      q.e.forEach((e,j)=>{
        if(e<1000)return;
        const k=e%1000,[x,z]=b.p[k],[u,v]=b.p[(k+1)%b.p.length],len=Math.hypot(u-x,v-z);
        (part.front54??={})[j]=[k,((part.p[j][0]-x)*(u-x)+(part.p[j][1]-z)*(v-z))/len];
      });
    });
    const main=b.surveyWings.reduce((a,p)=>p.h>a.h?p:a);
    const top=Math.max(...b.surveyWings.map(p=>p.surveyRidge??p.h));
    Object.assign(b,{h:main.h,surveyRidge:top,rise:Math.max(0,top-main.h),rf:main.rf,
      estimate:{source:'aerial',h:main.h}});
  }
  return count;
}

// Railing of a roof terrace along the listed edges of its body
// (white on the 2024 aerial photo of 4224).
export function renderTerraceRail54(b,yTop,builder){
  const rail=b.terraceRail54;
  if(!rail)return;
  const [h,edges]=rail,p=b.p,n=p.length,white=[.93,.93,.91];
  for(const i of edges){
    const [x,z]=p[i],[a,c]=p[(i+1)%n],len=Math.hypot(a-x,c-z);
    if(len<.3)continue;
    const nx=(c-z)/len,nz=-(a-x)/len;
    const at=(t,y,d)=>[x+(a-x)*t+nx*d,yTop+y,z+(c-z)*t+nz*d];
    const quad=(P,Q,R,S,N)=>builder.addQuad('trimWhite',P,Q,R,S,[0,0],[1,0],[1,1],[0,1],N,white);
    const bar=(lo,hi,l,r)=>{
      quad(at(l,lo,.03),at(r,lo,.03),at(r,hi,.03),at(l,hi,.03),[nx,0,nz]);
      quad(at(r,lo,-.03),at(l,lo,-.03),at(l,hi,-.03),at(r,hi,-.03),[-nx,0,-nz]);
      quad(at(l,hi,.03),at(r,hi,.03),at(r,hi,-.03),at(l,hi,-.03),[0,1,0]);
    };
    bar(h-.06,h,0,1);
    bar(.42,.47,0,1);
    const posts=Math.max(1,Math.round(len/1.2));
    for(let k=0;k<=posts;k++){
      const t=k/posts,w=.03/len;
      bar(0,h,Math.max(0,t-w),Math.min(1,t+w));
    }
  }
}
