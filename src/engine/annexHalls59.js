import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {renderGable} from './houseGables.js';
import {roofBox} from './rimava.js';

// Surveyed gable maxima at 0.25 m intervals and GKÚ/NLC orthophoto.
// BU 4 m and 6 m are retained as independent registry values. The
// coloured SRF1 gables extend above both of them. See annex_halls59_check.py.
const rows={
  2898:{start:[359,879.6],edge:0,eave:5.47,peak:7.38,paint:'#748ca6',category:'hall'},
  3851:{start:[768.9,880.7],edge:1,eave:6.33,peak:7.62,paint:'#b1b8bf',category:'industrial'},
};
export function prepareAnnexHalls59(models){
  for(const b of models){
    const s=rows[b.i];
    if(!s||b.annexHall59||b.c!=='house'||b.zbgis||b.west||b.ho?.length||
       b.p.length!==4||b.airborneRoof||b.sectionEave||
       b.p[0].some((x,i)=>Math.abs(x-s.start[i])>.001))continue;
    b.c=s.category;
    b.h=s.eave;
    b.rise=s.peak-s.eave;
    b.surveyRidge=s.peak;
    b.rf={m:'hip',e:b.p};
    b.r='roofFlatWhite';
    b.x=s.paint;
    b.estimate={source:'scan',h:b.h};
    b.calibrated=false;
    b.annexHall59=true;
  }
}

const paint=hex=>new Color('#'+hex).toArray();
const zinc=paint('9ca5af'),navy=paint('4d6c92'),shadow=paint('343b43');
const blue=paint('748ca6'),steel=paint('818998'),silver=paint('d5d9dc'),stone=paint('a89990');
const trim=paint('757b82'),rib=paint('595e63'),grey=paint('b9bdc2');
// The recesses are clear in plan. No through passage is established.
// Keep the backs closed and the original solid collision footprint.
function recess(f,l,r,h){
  const d=-.27;
  f.face(l,r,-2,h,d,shadow);
  f.side(l,-2,h,d,0,1,steel);
  f.side(r,-2,h,d,0,-1,steel);
  f.slab(l,r,h,d,0,[0,-1,0],trim);
  f.box(l-.055,r+.055,h,h+.11,-.012,.045,trim);
}
export function renderAnnexHallFace59(b,i,builder,base){
  if(!b.annexHall59)return false;
  const f=localFacade47(b,i,builder,base);
  const small=b.i===2898;
  const wall=(small?[zinc,blue,stone,zinc]:[stone,navy,silver,grey])[i];
  const openings=small&&i===2?[[5.32,9.30,3.54],[11.68,13.93,3.54]]:
    !small&&i===1?[[.73,4.03,4.42],[5.30,8.52,4.42],[9.28,13.17,4.42],[14.16,17.38,4.42]]:[];
  let s=0;
  for(const [l,r,h] of openings){
    f.face(s,l,-2,b.h,0,wall);
    f.face(l,r,h,b.h,0,wall);
    recess(f,l,r,h);
    s=r;
  }
  f.face(s,f.L,-2,b.h,0,wall);
  const rail=small?4.06:4.48;
  f.box(0,f.L,rail,rail+.075,-.014,.046,trim);
  f.box(0,f.L,b.h-.104,b.h,-.01,.066,steel);
  for(const u of [.04,f.L-.04])f.box(u-.04,u+.04,-1,b.h,-.014,.035,trim);
  return true;
}

export function renderAnnexHallRoof59(b,yTop,builder,pitchTriangle){
  if(!b.annexHall59)return false;
  const s=rows[b.i];
  if(!renderGable(s,b,yTop,builder,pitchTriangle,paint(s.paint.slice(1))))return false;
  if(b.i===3851){
    // A compact rectangular return above the southwest pitch, not a
    // raised ridge. The cap and dark vertical bands are visible in SRF1.
    const [x,z]=b.p[1],[a,c]=b.p[2],L=Math.hypot(a-x,c-z);
    const frame={x,z,dx:(a-x)/L,dz:(c-z)/L};
    const block=(u,d,lo,hi,w,depth,color)=>
      roofBox(builder,frame,u,d,yTop+lo,yTop+hi,w,depth,'plasterClean',color);
    block(7.94,-1.86,.02,3.10,2.22,1.08,trim);
    block(7.94,-1.86,3.10,3.21,2.38,1.25,zinc);
    for(const u of [6.91,7.38,7.87,8.35,8.91])
      block(u,-1.30,.22,3.08,.054,.084,rib);
  }
  return true;
}
