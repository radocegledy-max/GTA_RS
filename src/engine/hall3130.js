import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {housePitch62} from './houseSections.js';

// 3130_2, XGRIDS 1778490919.491632, 1778490921.990077 and 1778490953.270608.
// The earlier aerial photograph shows a roofless construction site. The
// newer parking views and the two SRF1 height bands agree on one slope.
// Extend it to the registered back wall. The last 6 m are not resolved.
// Keep the registered use. Neither the use nor the alley doors are known.
const rgb=hex=>new Color('#'+hex).toArray();
const wall=rgb('837f7d'),baseStrip=rgb('d4ccc4'),metal=rgb('373b44');
const matches=b=>b?.i===3130&&b.c==='house'&&!b.zbgis&&!b.ho?.length&&!b.airborneRoof&&
  JSON.stringify(b.p)==='[[200.8,407.3],[192.2,402.3],[181.4,421.2],[190,426.1]]';
const top=u=>5.18-.102*u;
export function prepareHall3130(models){
  const b=models.find(q=>q.i===3130);
  if(!matches(b))return;
  b.h=4.16;b.surveyRidge=5.18;b.rise=1.02;
  b.w='plasterClean';b.x='#837f7d';b.rf={m:'flat'};b.r='roofFlatWhite';
  b.roofFinish44={key:b.r,rgb:metal};
  b.calibrated=false;b.estimate={source:'scan',h:b.h};
  b.hall3130=true;
}
export function renderHall3130(b,builder,base,key){
  if(!b.hall3130||!matches(b)||b.h!==4.16)return false;
  const front=localFacade47(b,2,builder,base);
  const u=([x,z])=>(x-front.x)*front.a+(z-front.z)*front.c;
  const pts=b.p.map(([x,z])=>[x,base+top(u([x,z])),z]);
  const lip=[[0,0],[0,0],[0,.19],[.32,.19]];
  for(let i=0;i<4;i++){
    const side=localFacade47(b,i,builder,base);
    const j=(i+1)%4,L=side.L,h=top(u(b.p[i])),t=top(u(b.p[j]));
    const sill=i===2?.14:-2;
    if(i===2)side.face(0,L,-2,sill,0,baseStrip);
    builder.addQuad('plasterClean',side.p(0,sill,0),side.p(L,sill,0),side.p(L,t-.14,0),side.p(0,h-.14,0),
      [0,0],[L/4,0],[L/4,t/4],[0,h/4],side.n,wall);
    const [du,dv]=lip[i];
    pts[i][0]+=du*front.a-dv*front.c;
    pts[i][2]+=du*front.c+dv*front.a;
    pts[i][1]=base+top(u([pts[i][0],pts[i][2]]));
  }
  const soffit=pts.map(([x,y,z])=>[x,y-.14,z]);
  housePitch62(builder,key,metal,pts[0],pts[1],pts[2]);
  housePitch62(builder,key,metal,pts[0],pts[2],pts[3]);
  builder.addQuad('roofSoffit',...soffit,[0,0],[2,0],[2,2],[0,2],[0,-1,0]);
  for(let i=0;i<4;i++){
    const j=(i+1)%4;
    builder.addQuad('plasterClean',soffit[i],soffit[j],pts[j],pts[i],
      [0,0],[1,0],[1,1],[0,1],localFacade47(b,i,builder,base).n,metal);
  }
  return true;
}
