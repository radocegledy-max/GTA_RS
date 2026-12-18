import earcut from 'earcut';
import {Color} from 'three';
import {perforatedWall} from './facadePlan.js';
import {localFacade47} from './retail47.js';

// Okružná 4183/25 and 2826/30A. Registered SRF1, GKÚ/NLC orthophoto.
// See scripts/west_sections55_check.py for the observed strips and residuals.
// Require the original winding and starting vertex as well as the footprint.
const plans={
  1156:[[-1312,622],[-1306.1,615.2],[-1313.4,608.9],[-1313.9,609.4],[-1316.3,607.3],
    [-1322.6,614.4],[-1320.2,617],[-1318.4,618.7],[-1317.3,617.7]],
  1756:[[-1494.4,535.2],[-1500.9,544.4],[-1494.1,549.2],[-1487.3,539.4],[-1491.8,536.3],[-1492.1,536.8]]
};

function gable(p){
  // The illuminated slope and both slopes at the street end are visible.
  // Across the concealed rear half, continue the section of the end gable.
  const y=[3.7482,4.3375,5.8651,6.4018,7.1935,7.2787];
  const v=p.map(([x,z],i)=>[x,z,y[i]]);
  for(const [i,t] of [[1,.50160247],[3,.65041420]]){
    const [x,z]=p[i],[u,w]=p[i+1];
    v.push([x+(u-x)*t,z+(w-z)*t,9.60]);
  }
  return {h:3.74,crest:9.60,v,t:[[6,2,3],[6,3,7],[6,7,4],[6,4,5],[6,5,0],[6,0,1]]};
}

export function prepareWestSections55(models){
  for(const b of models){
    const p=plans[b.i];
    if(!p||b.c!=='house'||b.zbgis||b.square||b.west||b.ho?.length||b.ringHeights||
       b.roof46||b.sectionEave||b.airborneRoof||b.roofMesh44||b.roofMesh45||
       b.rf?.m!=='mansard'||b.p.length!==p.length||
       Math.abs(b.h-(b.i===1156?3.8:3.58))>.001||
       !b.p.every(([x,z],j)=>Math.hypot(x-p[j][0],z-p[j][1])<.001))continue;
    b.okruzna55=true;
    if(b.i===1756){
      const s=gable(b.p);
      b.roof46=s;
      b.h=s.h;
      b.surveyRidge=s.crest;
      b.rf={m:'hip',e:b.p};
      b.r='roofBrownTile';
    }else{
      // Keep the 3.80 m ground-floor section with its measured openings
      // and gate intact. The garage and living space have separate roofs.
      b.surveyRidge=8.37;
      b.rf={m:'flat'};
      b.r='roofBitumen';
    }
    b.sectionEave=b.h;
    b.rise=b.surveyRidge-b.h;
    b.estimate={source:'scan',h:b.h};
    b.calibrated=false;
  }
}

const paint=s=>new Color('#'+s).toArray();
const oak=paint('613a2a'),cap=paint('733833'),blind=paint('dfd7d1'),metal=paint('a89383');

function upstairs(b,j,builder,base,top,tint,openings){
  const f=localFacade47(b,j,builder,base);
  const cells=openings.map(([l,r,b,t])=>({l,r,b,t}));
  perforatedWall(builder,b.p[j],[f.a,f.c],f.n,f.L,base,b.sectionEave,top,cells,tint);
  for(const {l,r,b:s,t} of cells){
    f.face(l,r,s,t,-.16,undefined,'winGlassModern');
    f.side(l,s,t,-.16,0,1,oak);
    f.side(r,s,t,-.16,0,-1,oak);
    f.slab(l,r,s,-.16,.06,[0,1,0],oak);
    f.slab(l,r,t,-.16,0,[0,-1,0],oak);
    const mid=j===8?3.61:(l+r)*.5;
    for(const x of [l,mid,r])f.box(x-.04,x+.04,s,t,-.16,.024,oak);
    f.box(l-.04,r+.04,t-.05,t+.045,-.16,.025,oak);
    f.box(l-.07,r+.07,s-.055,s+.075,-.15,.13,oak);
    if(j===8)f.face(mid+.04,r-.04,s+.075,t-.05,-.14,blind);
  }
  f.box(.005,f.L-.005,top-.31,top,.001,.064,cap);
}

export function renderWestSections55(b,yTop,builder,key,rgb,walls){
  if(!b.okruzna55||b.i!==1156||b.c!=='house')return false;
  const base=yTop-b.sectionEave;
  const p=[...b.p,[-1319.4764,615.8874]];
  const pt=(i,h)=>[p[i][0],base+h,p[i][1]];
  const wall=(i,j,lo,h1,h2=h1,k=i)=>{
    const x=p[j][0]-p[i][0],z=p[j][1]-p[i][1],L=Math.hypot(x,z);
    builder.addQuad('plasterClean',pt(i,lo),pt(j,lo),pt(j,h2),pt(i,h1),
      [0,lo/4.2],[L/4.2,lo/4.2],[L/4.2,h2/4.2],[0,h1/4.2],[-z/L,0,x/L],walls?.[k]?.tint);
  };
  function roof(indices,heights){
    const tris=earcut(indices.flatMap(i=>p[i]));
    const uv=i=>[p[i][0]/3.2,p[i][1]/3.2];
    for(let n=0;n<tris.length;n+=3){
      const ids=tris.slice(n,n+3).map(i=>indices[i]);
      builder.addTri(key,...ids.map(i=>pt(i,heights[i])),...ids.map(uv),[0,1,0],rgb,true);
    }
  }
  // Opposite fasciae at 7.71 m and 8.37 m. The low pitch connecting
  // them and the short return behind the parapet are interpolated.
  roof([0,1,2,3,9,8],{0:8.37,1:7.71,2:7.71,3:7.76,9:8.37,8:8.37});
  roof([3,4,5,6,9],{3:4.05,4:4.05,5:4.05,6:4.05,9:4.05});
  roof([6,7,8,9],{6:4.19,7:4.19,8:4.19,9:4.19});
  const h=b.sectionEave;
  wall(0,1,h,8.37,7.71);
  upstairs(b,1,builder,base,7.71,walls?.[1]?.tint,[[2.20,3.83,5.36,6.70],[6.40,7.86,5.33,6.64]]);
  wall(2,3,h,7.71,7.76);
  wall(3,9,4.05,7.76,8.37,4);
  wall(9,8,4.19,8.37,8.37,8);
  upstairs(b,8,builder,base,8.37,walls?.[8]?.tint,[[2.91,4.92,5.23,6.72]]);
  for(const i of [3,4,5])wall(i,i+1,h,4.05);
  wall(9,6,4.05,4.19,4.19,6);
  for(const i of [6,7]){
    wall(i,i+1,h,4.19);
    const {box,L}=localFacade47(b,i,builder,base);
    box(0,L,4.19,5.24,-.11,0,oak);
    box(0,L,5.24,5.29,-.13,.02,metal);
  }
  return true;
}
