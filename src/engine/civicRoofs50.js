import {squareMesh,drawSquareRoof} from './squareRoofMesh.js';

// U runs parallel to the longest measured wall. V increases to its left
// in the plan view. Distances from the two minima in this frame, in m.
// Gable cross sections are the caps along the short SRF1 returns. Where
// a roof is hidden from the street, use its BU top and GKÚ HRES crease.
const across=(v,lo,hi,rise)=>[[0,rise/(v-lo),-lo*rise/(v-lo)],[0,-rise/(hi-v),hi*rise/(hi-v)]];
const along=(u,lo,hi,rise)=>across(u,lo,hi,rise).map(([,s,y])=>[s,0,y]);
const gable=(span,h)=>across(span/2,0,span,h);
const hip=(a,c,l,r,v,h)=>[...across(v,a,c,h),[h/v,0,-l*h/v],[-h/v,0,r*h/v]];
const tile='roofTerra',steel='roofSlate',white='roofFlatWhite';
// [vertices, reference edge, eave, top material, gable finish, planes]
// Plane constants are relative to the eave. Flat sections use the
// unmodified plan perimeter. Door and window plans live in civicFaces50.
const sections={
  1223:[8,1,16.52,white,'dddada',[]],
  // The two public wings on Šrobárova have matching red verges and
  // distinct roof shapes. The 42 m range has three raised roof lights
  // on each side. The longer block carries a higher central ridge.
  2097:[26,13,12.13,tile,'bb746a',[
    gable(28.21,4.52),
    ...[12,18,24].map(x=>[...along(x,x-2.27,x+2.27,3.98),[0,1.14,-1.7],[0,-.8,11.4]]),
    ...[30.8,36.8,42.8].map(x=>[...along(x,x-2.27,x+2.27,3.98),[0,-1.14,30.46],[0,.8,-11.16]])
  ]],
  2080:[28,12,12.29,tile,'b77169',[
    gable(28.24,4.19),
    [...across(14.1,1.5,26.75,7.18),[3,0,-27],[-3,0,188.4]]
  ]],
  // Daxnerova. L-plan hip and the small transverse pediment on wall 3.
  4473:[6,2,7.12,tile,'dfd0bc',[
    [...across(13.48,9.12,17.84,2.52),[-.58,0,13.43]],
    [...along(17.39,10.36,24.31,2.60),[0,.43,0],[0,-.43,7.67]],
    [...across(9.03,5.25,12.81,2.08),[1,0,-17.9]]
  ]],
  // The Kraskova and Gorkého wall tops are at ~7.6 m. The previously
  // extruded upper floors were occupied by the roofs. Preserve BU peaks.
  4947:[12,11,7.66,tile,'eed7c7',[[...across(11.17,3.24,19.1,6.08),...along(8.5,0,17,6.08)]]],
  4949:[22,21,7.36,tile,'d9c491',[
    hip(.84,15.28,2.8,30.42,8.06,7.47),
    [[0,0,2.45],[0,.63,1.82],[2,0,-16.3],[-2,0,45],[0,-.8,6.3]],
    [[0,0,2.45],[0,-.63,11.7],[2,0,-16.3],[-2,0,45],[0,.8,-6.8]]
  ]],
  // The workshops have gable ends, including the two parallel ranges
  // at 1620 joined by a short perpendicular roof.
  1620:[12,1,3.72,tile,'dcd6cf',[
    gable(11.77,2.73),across(29.56,23.69,35.43,2.73),
    [...along(15.56,11.46,19.66,2.21),[0,.7,-2.66],[0,-.7,22.17]]
  ]],
  1611:[4,1,4.61,white,'dddcd7',[gable(15.21,1.47)]],
  1613:[4,3,3.49,tile,'dfd6ce',[gable(6.18,1.43)]],
  1618:[5,3,3.69,tile,'d6c6bd',[gable(10.96,2.57)]],
  1619:[8,5,3.51,tile,'d9cec6',[across(4.5,.75,8.45,1.76)]],
  1625:[4,1,5.18,steel,'dedcd5',[gable(10.89,1.59)]],
  1626:[4,0,5.06,white,'d1bdaf',[gable(15.23,1.57)]],
  1588:[4,3,6.91,steel,'aba9a4',[gable(15.47,1.39)]],
  3038:[4,1,3.55,tile,'bec2cc',[gable(5.68,1.44)]],
  3047:[4,2,4.95,steel,'dfd9cf',[gable(14.92,1.37)]],
  1607:[4,3,3.54,steel,'c5afa7',[]],
  3035:[4,0,3.48,white,'d7d4d0',[]],
  // MŠ Sídlisko Rimava and the Dobšinského sports wing. The lower
  // connecting roof is visible between the two tall decks in HRES.
  3113:[12,1,4.2,white,'efe0c2',[
    [[0,0,3.86],[-30,0,1117],[0,30,-648]],
    [[0,0,3.86],[30,0,-1499],[0,30,-648]]
  ]],
  1285:[8,2,4.21,white,'d9d9d8',[
    [[0,0,2.92],[-30,0,925],[0,-30,426]],
    [[0,0,2.92],[-30,0,925],[0,30,-600],[30,0,-362]]
  ]]
};
export const civicRoofIds=Object.keys(sections).map(Number);
export function prepareCivicRoofs50(models){
  for(const b of models){
    const s=sections[b.i];
    if(!s||b.p.length!==s[0]||b.ho?.length||b.airborneRoof||b.centreRoof48||b.sectionEave)continue;
    const [,edge,eave,material,,planes]=s;
    if(b.i===1223){
      b.civicRoof50={iceHall:true};
      continue;
    }
    const [x,z]=b.p[edge],[a,c]=b.p[(edge+1)%b.p.length];
    const len=Math.hypot(a-x,c-z),dx=(a-x)/len,dz=(c-z)/len;
    const u=Math.min(...b.p.map(([X,Z])=>(X-x)*dx+(Z-z)*dz));
    const v=Math.min(...b.p.map(([X,Z])=>(Z-z)*dx-(X-x)*dz));
    const wings=planes.map(wing=>wing.map(([s,t,h])=>[s,-t,eave+h-s*u-t*v]));
    b.h=eave;
    if(b.c==='house')b.measuredEave47=eave;
    b.r=material;
    if(planes.length){
      b.civicRoof50=squareMesh(b,{edge,eave,wings});
      b.rf={m:'hip'};
      b.surveyRidge=Number(b.civicRoof50.top.toFixed(2));
      b.rise=Number((b.surveyRidge-eave).toFixed(2));
    }else{
      b.rf={m:'flat'};
      delete b.rise;
      delete b.surveyRidge;
    }
    b.estimate={source:'scan',h:b.h};
    b.calibrated=false;
  }
}
export function renderCivicRoof50(b,builder,yTop,key,color){
  if(b.civicRoof50.iceHall){
    const deck=(indices,y)=>{
      const points=indices.map(k=>[b.p[k][0],y,b.p[k][1]]);
      for(const tri of [[0,1,2],[0,2,3]]){
        const q=tri.map(i=>points[i]);
        builder.addTri(key,...q,...q.map(([x,,z])=>[x/5,z/5]),[0,1,0],color);
      }
    };
    deck([4,5,6,7],yTop-12.72);
    // Follow every near-collinear point of the original north wall.
    const ring=[0,1,2,3,4,7].map(i=>b.p[i]);
    const cx=ring.reduce((s,p)=>s+p[0],0)/6,cz=ring.reduce((s,p)=>s+p[1],0)/6;
    ring.forEach(([x,z],i)=>{
      const [u,v]=ring[(i+1)%6],w=Math.hypot(u-x,v-z);
      builder.addTri(key,[x,yTop+.42,z],[u,yTop+.42,v],[cx,yTop+.42,cz],
        [x/5,z/5],[u/5,v/5],[cx/5,cz/5],[0,1,0],color);
      builder.addQuad('plasterClean',[x,yTop,z],[u,yTop,v],[u,yTop+.42,v],[x,yTop+.42,z],
        [0,0],[w/4,0],[w/4,.1],[0,.1],[(z-v)/w,0,(u-x)/w],[.49,.5,.5]);
    });
    return;
  }
  drawSquareRoof(builder,{...b,squareRoof:b.civicRoof50,square:{color:'#'+sections[b.i][4]}},yTop,key,color);
  if(b.i===3113&&b.civicRoof50?.cells){
    const {cells,eave,x,z,tx,tz}=b.civicRoof50;
    const world=([u,v],h)=>[x+tx*u+tz*v,yTop+(h-eave),z+tz*u-tx*v];
    const frameCol=[.95,.95,.94], sillCol=[.32,.35,.39], trimCol=[.86,.48,.28];
    for(const [poly,f] of cells){
      const topH=f[2];
      if(topH<eave+2.4)continue;
      const cx=poly.reduce((s,p)=>s+p[0],0)/poly.length;
      const cz=poly.reduce((s,p)=>s+p[1],0)/poly.length;
      for(let i=0;i<poly.length;i++){
        const a=poly[i], c=poly[(i+1)%poly.length];
        const du=c[0]-a[0], dv=c[1]-a[1], L=Math.hypot(du,dv);
        if(L<5.0)continue;
        const ut=du/L, vt=dv/L;
        // Outward normal in (u,v) pointing away from cell centroid
        let un=-vt, vn=ut;
        const mu=(a[0]+c[0])/2, mv=(a[1]+c[1])/2;
        if(un*(mu-cx)+vn*(mv-cz)<0){un=-un;vn=-vn;}
        const p=(s,d,h)=>world([a[0]+ut*s+un*d,a[1]+vt*s+vn*d],h);
        const w0=p(0,0,eave), w1=p(L,0,eave);
        const wdx=w1[0]-w0[0], wdz=w1[2]-w0[2], wl=Math.hypot(wdx,wdz)||1;
        // World outward normal matching (un, vn)
        const wn=[tx*un+tz*vn,0,tz*un-tx*vn];
        // Dark coping band at top of 2nd-floor parapet + cheerful terracotta accent stripe
        builder.addQuad('anthraciteMetal',p(0,.04,topH-.22),p(L,.04,topH-.22),p(L,.04,topH+.04),p(0,.04,topH+.04),[0,0],[L/4,0],[L/4,.1],[0,.1],wn);
        builder.addQuad('plasterClean',p(0,.025,eave+.12),p(L,.025,eave+.12),p(L,.025,eave+.44),p(0,.025,eave+.44),[0,0],[L/4,0],[L/4,.1],[0,.1],wn,trimCol);
        // 2nd-floor kindergarten windows every ~2.65 m along the facade
        const nWin=Math.max(2,Math.floor((L-1.6)/2.65));
        const step=(L-1.2)/nWin;
        for(let k=0;k<nWin;k++){
          const sc=.6+(k+.5)*step;
          const hw=Math.min(.92,step*.38);
          const yb=eave+.92, yt=eave+2.58;
          // Crisp white window surround
          builder.addQuad('plasterClean',p(sc-hw-.08,.03,yb-.06),p(sc+hw+.08,.03,yb-.06),p(sc+hw+.08,.03,yt+.08),p(sc-hw-.08,.03,yt+.08),[0,0],[1,0],[1,1],[0,1],wn,frameCol);
          // Glass pane
          builder.addQuad('winGlassModern',p(sc-hw,.045,yb),p(sc+hw,.045,yb),p(sc+hw,.045,yt),p(sc-hw,.045,yt),[0,0],[1,0],[1,1],[0,1],wn);
          // Sill
          builder.addQuad('plasterClean',p(sc-hw-.12,.06,yb-.10),p(sc+hw+.12,.06,yb-.10),p(sc+hw+.12,.06,yb-.02),p(sc-hw-.12,.06,yb-.02),[0,0],[1,0],[1,1],[0,1],wn,sillCol);
        }
      }
    }
  }
}
