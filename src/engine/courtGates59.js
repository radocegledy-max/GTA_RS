import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// XGRIDS 1776946230.941558 (6020_3) and 1776946126.206756 (5898_3).
// Ray projections through the two driveways. Use widths from the coloured
// SRF1 returns where shrubs occlude the right jamb. Do not copy vegetation,
// the foreground fence, stored objects or the neighbouring timber shelter.
// The offset of the entire scan in each yard is not extra building height.
const specs={
  6020:{x:447.2658,z:621.9178,L:9.279,paint:'#d2bebc',center:5.72,width:2.52,height:2.09},
  5898:{x:405.3832,z:693.163,L:5.384,paint:'#cebdaa',center:2.73,width:2.84,height:2.04},
};
export function prepareCourtGates59(models){
  for(const b of models){
    const s=specs[b.i];
    if(!s||b.c!=='garage'||b.west||b.garageEntries||b.f?.[3]&1||
       b.p.length!==4||b.h<2.6||b.rf?.m!=='flat')continue;
    const [x,z]=b.p[3],[a,d]=b.p[0];
    if(Math.hypot(s.x-x,s.z-z)>.002||Math.abs(Math.hypot(a-x,d-z)-s.L)>.002)continue;
    b.garageEntry=3;
    b.gateCounts={3:1};
    b.photoGateSpans={3:[[s.center,s.width]]};
    b.x=s.paint;
    b.courtGate59=true;
  }
}

const paint=hex=>new Color('#'+hex).toArray();
const iron=paint('423939'),edge=paint('817268'),frame=paint('e1dad3'),shade=paint('221b20');
const wine=paint('77263c'),rib=paint('934259'),ochre=paint('bca17c'),sand=paint('dcc39f');
export function renderCourtGate59(b,i,builder,base,dem){
  if(!b.courtGate59||i!==3)return false;
  const s=specs[b.i],f=localFacade47(b,i,builder,base);
  const {box,face,side,slab}=f;
  const l=s.center-s.width/2,r=s.center+s.width/2;
  const ground=u=>dem.surfaceAt(...f.at(u,.03))-base;
  const low=Math.min(ground(l),ground(r),ground(s.center))-.02;
  const t=ground(s.center)+s.height;
  if(!Number.isFinite(t)||t+.28>b.h||low< -1.6)return false;
  const cells=[{l,r,b:low,t}];
  if(b.i===6020)cells.push({l:2.29,r:3.76,b:.91,t:2.09});
  perforatedWall(builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,-2,b.h,cells,paint(s.paint.slice(1)));
  for(const q of cells){
    side(q.l,q.b,q.t,-.135,0,1,edge);
    side(q.r,q.b,q.t,-.135,0,-1,edge);
    slab(q.l,q.r,q.t,-.135,0,[0,-1,0],edge);
    slab(q.l,q.r,q.b,-.135,0,[0,1,0],edge);
  }
  face(l,r,low,t,-.135,shade);
  if(b.i===6020){
    // Steel double gate with a diagonal swage and the two-light window.
    for(const [a,d] of [[l+.035,s.center-.013],[s.center+.013,r-.035]]){
      face(a,d,low+.02,t-.045,-.125,wine);
      box(a,d,t-.073,t-.045,-.126,-.094,rib);
      box(a,d,low+.94,low+.984,-.126,-.094,rib);
      const left=a<s.center;
      const y1=left?t-.09:low+1.01,y2=left?low+1.01:t-.09;
      builder.addQuad('plasterClean',f.p(a,y1-.045,-.098),f.p(d,y2-.045,-.098),
        f.p(d,y2,-.098),f.p(a,y1,-.098),[0,0],[1,0],[1,1],[0,1],f.n,rib);
    }
    const w=cells[1];
    face(w.l,w.r,w.b,w.t,-.132,frame);
    for(const [a,d] of [[2.365,2.985],[3.065,3.685]])
      face(a,d,.987,2.012,-.129,undefined,'winGlassModern');
    box(w.l-.04,w.r+.04,.852,.93,-.135,.11,frame);
    for(const u of [3.01,4.59,5.75])face(u-.048,u+.048,2.46,2.56,.006,iron);
  }else{
    // A shadowed opening, not a row of fabricated red doors.
    box(l-.16,r+.16,t,t+.176,-.04,.225,ochre);
    for(let x=l-.13;x<r+.14;x+=.102)
      face(x,x+.049,t+.006,t+.17,.228,sand);
  }
  return true;
}
