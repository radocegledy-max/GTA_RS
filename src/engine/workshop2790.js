import albedo from '../data/roof-albedo.json' with {type:'json'};
import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {housePitch62} from './houseSections.js';

// The yard between Školská 4B and the Q-service bays. XGRIDS
// 1776946599.811977 and 1776946596.514031 show four dark bays, the
// right-hand window and the upper part of a narrower opening beside it.
// The parked vehicles obscure the sill of that last opening. The sign
// between the middle gates is unreadable. Its artwork is an editor slot.
const rgb=hex=>new Color('#'+hex).toArray();
const wall=rgb('d8d1d1'),shadow=rgb('958983'),trim=rgb('444046'),gate=rgb('2a252e');
const sheet=rgb('c5c6c6'),seam=rgb('a1a1a4'),frame=rgb('564b4a'),glass=rgb('3b343c');
const front=1.04,eave=3.54,peak=4.52;
const matches=b=>b?.i===2790&&(b.c==='house'||b.workshop2790&&b.c==='garage')&&
  !b.zbgis&&!b.ho?.length&&!b.airborneRoof&&
  JSON.stringify(b.p)==='[[230.5,361.4],[229,360.2],[225.7,358.3],[216.4,375.2],[221.2,377.9]]';
export function prepareWorkshop2790(models){
  const b=models.find(q=>q.i===2790);
  if(!matches(b))return;
  b.c='garage';b.h=eave;b.rise=peak-eave;b.surveyRidge=peak;
  b.w='plasterClean';b.x='#d8d1d1';b.r='roofFlatWhite';b.rf={m:'flat'};
  const finish=b.roofFinish44;
  if(finish&&finish.key!==b.r&&albedo[finish.key]&&albedo[b.r])
    b.roofFinish44={...finish,key:b.r,rgb:finish.rgb.map((v,i)=>v*albedo[finish.key][i]/albedo[b.r][i])};
  b.estimate={source:'scan',h:b.h};b.calibrated=false;b.workshop2790=true;
}
const active=b=>b.workshop2790&&b.h===eave&&matches(b);
export function workshopRing2790(b){
  if(!active(b))return b.p;
  // Retain the registered boundary as b.p. The SRF1 piers stand 1.04 m
  // forward, with the right end stopping at the adjoining #2788 wall.
  const f=localFacade47(b,4,null,0);
  return [...b.p,f.at(0,front),f.at(18.81,front)];
}
function openings(f){
  const bays=[[1.57,3.98],[5.50,7.91],[9.43,11.84],[13.36,15.77]];
  const cutouts=[...bays.map(([l,r])=>[l,r,-.62,2.65,.58]),
    [16.54,17.35,1.56,2.24,.84],[17.74,18.34,1.32,2.24,.84]];
  let left=0;
  for(const [l,r,s,t,d] of cutouts){
    const bay=t===2.65;
    f.face(left,l,-2.5,3.50,front,wall);
    f.face(l,r,-2.5,s,front,wall);
    f.face(l,r,t,3.50,front,wall);
    f.side(l,s,t,d,front,1,shadow);f.side(r,s,t,d,front,-1,shadow);
    f.slab(l,r,s,d,front,[0,1,0],shadow);f.slab(l,r,t,d,front,[0,-1,0],trim);
    f.face(l,r,s,t,d,bay?gate:glass);
    if(!bay){
      for(const x of [l,r-.045])f.box(x,x+.045,s,t,d,d+.035,frame);
      for(const h of [s,t-.055])f.box(l,r,h,h+.055,d,d+.035,frame);
    }
    left=r;
  }
  f.face(left,18.81,-2.5,3.50,front,wall);
  f.box(9.43,11.84,2.39,2.47,.60,.70,sheet);
  f.box(.03,.13,-.65,3.37,front,1.15,trim);
  f.box(18.61,18.71,-.65,3.37,front,1.15,trim);
  f.box(-.07,18.77,3.33,3.46,1.36,1.52,trim);
}
export function renderWorkshop2790(b,builder,base,key){
  if(!active(b))return false;
  const f=localFacade47(b,4,builder,base),p=workshopRing2790(b);
  const height=d=>eave+(1.46-d)*(peak-eave)/7.18;
  const depth=([x,z])=>(z-f.z)*f.a-(x-f.x)*f.c;
  openings(f);
  for(let i=0;i<p.length;i++){
    if(i===5)continue;
    const g=localFacade47({p},i,builder,base);
    const h=height(depth(p[i]))-.075,t=height(depth(p[(i+1)%p.length]))-.075;
    builder.addQuad('plasterClean',g.p(0,-2.5,0),g.p(g.L,-2.5,0),g.p(g.L,t,0),g.p(0,h,0),
      [0,0],[g.L/4,0],[g.L/4,t/4],[0,h/4],g.n,wall);
  }
  // Seam pattern visible on Ortofotomozaika SR © GKÚ Bratislava, NLC.
  const corners=[[-.08,1.46],[18.76,1.46],[19.25,-1.90],[19.29,-5.72],[-.08,-5.72]];
  const roof=corners.map(([u,d])=>f.p(u,height(d),d));
  for(let i=1;i<4;i++)housePitch62(builder,key,b.roofFinish44?.rgb??sheet,roof[0],roof[i],roof[i+1]);
  const soffit=roof.map(([x,y,z])=>[x,y-.08,z]);
  for(let i=0;i<5;i++){
    const j=(i+1)%5;
    const a=roof[j][0]-roof[i][0],c=roof[j][2]-roof[i][2],L=Math.hypot(a,c);
    builder.addQuad('plasterClean',soffit[i],soffit[j],roof[j],roof[i],
      [0,0],[1,0],[1,1],[0,1],[-c/L,0,a/L],seam);
    if(i>0&&i<4)builder.addTri('roofSoffit',soffit[0],soffit[i+1],soffit[i],
      [0,0],[2,0],[0,2],[0,-1,0]);
  }
  for(let i=1;i<18;i++){
    const u=i*1.04,d=1.46,e=-5.66;
    const at=(x,z)=>f.p(x,height(z)+.017,z);
    builder.addQuad('plasterClean',at(u,d),at(u+.045,d),at(u+.045,e),at(u,e),
      [0,0],[1,0],[1,1],[0,1],[0,.991,.135],seam);
  }
  return true;
}
