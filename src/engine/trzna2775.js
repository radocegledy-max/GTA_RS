import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {housePitch62} from './houseSections.js';

// 1776946810.181045, 1776946813.279117 and 1776946814.378433, plus
// Ortofotomozaika SR (GKÚ Bratislava, NLC). Roof colour and slope are
// also present in SRF1. The wall below the low edge is mostly hidden
// by the flowering tree and boundary wall. No openings are inferred.
const rgb=hex=>new Color('#'+hex).toArray();
const roof=rgb('be4447'),board=rgb('745446'),dark=rgb('523c32');
const concrete=rgb('b3a397'),cap=rgb('cebcab'),joint=rgb('89796d');
const gate=rgb('7a7c77'),steel=rgb('42484a');
const matches=b=>b?.i===2775&&b.c==='house'&&!b.zbgis&&!b.ho?.length&&!b.airborneRoof&&
  b.p?.length===4&&b.p[0][0]===217.9&&b.p[0][1]===447.4&&b.p[2][0]===208.9&&b.p[2][1]===449.9;
export function prepareTrzna2775(models){
  const b=models.find(q=>q.i===2775);
  if(!matches(b))return;
  b.h=2.81;b.surveyRidge=4.57;b.rise=1.76;
  b.rf={m:'flat'};b.r='roofFlatWhite';b.roofFinish44={key:b.r,rgb:roof};
  b.calibrated=false;b.estimate={source:'scan',h:b.h};
  b.trzna2775=true;
}
function fence(f,grid){
  // The return of the adjacent extension at #2793 ends at u=-6.70.
  // The narrow metal wicket remains closed in all three views.
  for(const [l,r] of [[-6.67,-6.10],[-5.08,6.91]]){
    f.box(l,r,-.86,1.98,-20.01,-19.81,concrete);
    f.box(l-.03,r+.03,1.98,2.053,-20.06,-19.77,cap);
    for(let i=0;i<8;i++){
      const y=.04+.245*i;
      f.face(l,r,y,y+.009,-19.805,joint);
      f.box(l,r,y,y+.009,-20.015,-20.008,joint);
    }
  }
  for(const u of [-6.55,-5.17,-1.34,2.32,6.15,6.81]){
    f.box(u-.095,u+.095,-.86,1.98,-20.066,-19.73,concrete);
    f.box(u-.116,u+.116,1.98,2.06,-20.087,-19.71,cap);
  }
  f.box(-6.10,-5.08,-.24,1.91,-19.92,-19.85,gate);
  for(let i=0;i<=8;i++){
    const u=-6.10+i*1.02/8;
    f.box(u-.012,u+.012,-.24,1.91,-19.937,-19.836,steel);
  }
  for(const y of [.04,.62,1.87])f.box(-6.10,-5.08,y,y+.037,-19.946,-19.829,steel);
  grid.addPolygon([f.at(-6.67,-20.06),f.at(6.91,-20.06),f.at(6.91,-19.73),f.at(-6.67,-19.73)]);
}
export function renderTrzna2775(b,builder,base,grid,key){
  if(!b.trzna2775||!matches(b)||b.h!==2.81)return false;
  const f=localFacade47(b,0,builder,base);
  const height=d=>4.57+.271*d;
  const depth=([x,z])=>(z-f.z)*f.a-(x-f.x)*f.c;
  for(let i=0;i<4;i++){
    const side=localFacade47(b,i,builder,base),L=side.L;
    const h=height(depth(b.p[i])),t=height(depth(b.p[(i+1)%4]));
    builder.addQuad('plasterClean',side.p(0,-2,0),side.p(L,-2,0),side.p(L,t-.07,0),side.p(0,h-.07,0),
      [0,0],[L/4,0],[L/4,t/4],[0,h/4],side.n,i===1?board:dark);
  }
  const pitch=[[0,0],[7,0],[7,-7.65],[-.12,-7.65]].map(([u,d])=>f.p(u,height(d),d));
  const underside=pitch.map(([x,y,z])=>[x,y-.07,z]);
  housePitch62(builder,key,roof,pitch[0],pitch[1],pitch[2]);
  housePitch62(builder,key,roof,pitch[0],pitch[2],pitch[3]);
  builder.addQuad('roofSoffit',...underside,[0,0],[2,0],[2,2],[0,2],[0,-1,0]);
  for(let i=0;i<4;i++){
    const j=(i+1)%4,n=localFacade47(b,i,builder,base).n;
    builder.addQuad('plasterClean',underside[i],underside[j],pitch[j],pitch[i],
      [0,0],[1,0],[1,1],[0,1],n,roof);
  }
  fence(f,grid);
  return true;
}
