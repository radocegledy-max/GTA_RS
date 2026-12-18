import {Color} from 'three';
import {localFacade47} from './retail47.js';

// Kpt. Šmála 5238/2A, SRF1 colour points, GKÚ/NLC orthophoto and DMR.
// Source y is about .94 m higher than the terrain of this model. Keep
// heights above the local ground. See scripts/west_sections57_check.py.
const plan=[[-1051.4,575.4],[-1061.6,570.5],[-1064.9,577.5],[-1054.7,582.4]];
const paint=new Color('#ce8147').toArray();
function section(p){
  // Rows follow the wall on p[2]→p[3]. The left end slopes from
  // 7.40 to 6.00 m. The higher rear edge is only visible on the right.
  // Interpolate across the blind part of the rear pitch. The small
  // raised section has its own pitch, not a ridge across the whole lot.
  const along=[0,1.44,1.49,3.31,3.36,5.08,5.24,11.316];
  const depth=[0,2.14,2.20,4.27,5.39,5.45,7.739];
  const v=[],t=[];
  for(const [j,z] of depth.entries()){
    for(const [i,x] of along.entries()){
      const a=x/11.316,b=z/7.739;
      const at=k=>((1-a)*p[2][k]+a*p[3][k])*(1-b)+((1-a)*p[1][k]+a*p[0][k])*b;
      let y=7.40-1.40*b;
      if(i>=6&&z>4.27)y=6.63+.51*(z-4.27)/3.469;
      if((i===2||i===3)&&j>=2&&j<=4)y=[7.30,8.48,8.13][j-2];
      const k=v.length,prev=k-along.length;
      v.push([at(0),at(1),y]);
      if(i&&j)t.push([prev-1,prev,k],[prev-1,k,k-1]);
    }
  }
  return {h:6,crest:8.48,v,t};
}

export function prepareWestSections57(models){
  for(const b of models){
    if(b.i!==1811||b.c!=='house'||b.zbgis||b.square||b.west||b.ho?.length||
       b.roof46||b.sectionEave||b.airborneRoof||b.roofMesh44||b.roofMesh45||
       b.ringHeights||b.rf?.m!=='hip'||Math.abs(b.h-3.8)>.001||
       Math.abs(b.yg+4.40)>.01||b.p.length!==4||b.sectionWindows?.[1]||b.sectionWindows?.[2]||
       !b.p.every(([x,z],i)=>Math.hypot(x-plan[i][0],z-plan[i][1])<.001))continue;
    const s=section(b.p);
    b.smala57=true;
    b.h=b.sectionEave=s.h;
    b.roof46=s;
    b.rise=s.crest-s.h;
    b.surveyRidge=s.crest;
    b.estimate={source:'scan',h:b.h};
    b.calibrated=false;
    b.rf={m:'hip',e:b.p};
    b.r='roofFlatWhite';
    b.sectionPaint={...b.sectionPaint,1:'#bac6d4',2:'#b5c5d8'};
    // The lower reveals are occluded below 1.80 m. The window heads
    // and both jambs are observed. Only the lower sills are inferred.
    b.sectionWindows={...b.sectionWindows,
      1:[s.h,[[6.75,.97,7.59,2.58],[6.75,3.88,7.59,5.42]],null,'SRF1'],
      2:[s.h,[[.15,.98,1.77,2.61],[4.77,.44,7.04,2.30],[9.96,.98,11.16,2.61],
        [.15,3.82,1.77,5.43],[4.99,3.19,6.52,5.43],[9.96,3.88,11.16,5.43]],null,'SRF1']
    };
  }
}

export function renderWestDetails57(b,i,builder,base,bays){
  if(!b.smala57||b.i!==1811||i!==2)return;
  // Split the coloured render round the actual aperture bounds so
  // neither of the recessed centre windows is covered.
  const {face}=localFacade47(b,i,builder,base);
  const patches=bays.filter(q=>q.r>3.52&&q.l<8.24).sort((a,b)=>a.b-b.b);
  if(patches.length!==2)return;
  const panel=(l,r,s,t)=>{if(r>l&&t>s)face(l,r,s,t,.012,paint);};
  let y=1.96;
  for(const q of patches){
    panel(3.52,8.24,y,q.b);
    panel(3.52,q.l,Math.max(y,q.b),q.t);
    panel(q.r,8.24,Math.max(y,q.b),q.t);
    y=q.t;
  }
  panel(3.52,8.24,y,5.92);
}
