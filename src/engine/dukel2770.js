import {Color} from 'three';
import {localFacade47} from './retail47.js';

// Dukelských hrdinov 946/3. 1776945928.329963 and 1776945923.932702
// show the terrace and eastern awning. 1776945925.231892, 1776945923.033262
// and SRF1 locate the carport, the split gate and the cream fence. The
// underside, hedge-obscured post feet and the rear roof joint are estimates.
const colour=hex=>new Color('#'+hex).toArray();
const timber=colour('703932'),roof=colour('89817b'),wood=colour('5f3b2b'),
  cream=colour('e6dab2'),panel=colour('f2dcc2'),gate=colour('ae6258'),
  steel=colour('514943'),shade=colour('87776f');
function awning(f,l,r,left,right,height){
  const outline=[[l,-.015],[r,-.015],[r,right],[l,left]];
  const points=d=>outline.map(([u,v])=>f.p(u,height(u,v)+d,v));
  const above=points(0),below=points(-.066);
  const quad=(p,q,r,s,n,tint)=>f.builder.addQuad('anthraciteMetal',p,q,r,s,
    [0,0],[1,0],[1,1],[0,1],n,tint,true);
  const a=height(0,0)-height(1,0),b=height(0,0)-height(0,1),len=Math.hypot(a,b,1);
  const normal=[(a*f.a-b*f.c)/len,1/len,(b*f.a+a*f.c)/len];
  quad(...above,normal,roof);
  quad(...below,normal.map(n=>-n),shade);
  for(let i=0;i<4;i++){
    const j=(i+1)%4,[x,,z]=above[i],[u,,v]=above[j],L=Math.hypot(u-x,v-z);
    quad(above[i],above[j],below[j],below[i],[(v-z)/L,0,(x-u)/L],steel);
  }
}
function entrance(f,base,grid){
  const v=u=>3.765+.343*u;
  const [x,z]=f.at(0,v(0)),[a,c]=f.at(5,v(5));
  const wall=localFacade47({p:[[x,z],[a,c]]},0,f.builder,base),k=wall.L/5;
  const box=(l,r,s,t,d,col)=>wall.box(k*l,k*r,s,t,-d,d,col);
  box(0,1.96,-.7,.50,.085,panel);
  for(let i=0;i<12;i++)box(.083+i*.147,.226+i*.147,.49,1.74,.048,panel);
  for(const u of [.05,1.92]){
    box(u-.085,u+.085,-.7,1.84,.103,panel);
    box(u-.105,u+.105,1.84,1.92,.133,shade);
  }
  for(const l of [2.03,3.52]){
    box(l,l+1.472,.01,1.42,.033,gate);
    for(const h of [.11,.75,1.42,1.83])box(l,l+1.472,h,h+.045,.051,gate);
    for(let i=0;i<16;i++)box(l+i*.094,l+i*.094+.048,1.46,1.83,.028,gate);
  }
  const [mx,mz]=wall.at(wall.L*.5,0);
  grid?.addOrientedBox?.(mx,mz,wall.L*.5,.087,Math.atan2(-wall.c,wall.a));
}
export function dukel2770(b,builder,base,grid){
  const s=b.roof46;
  if(b.i!==2770||b.c!=='house'||b.zbgis||b.west||b.ho?.length||b.airborneRoof||
    b.h!==3.93||b.sectionEave!==3.93||b.rf?.m!=='hip'||s?.crest!==7.2829||
    !s.terrace||s.v.length!==19||b.sectionWindows?.[1]?.[3]!=='pano+SRF1'||
    JSON.stringify(b.p)!=='[[87.6,550.9],[83.6,557.9],[98,566],[102,559.1],[99.2,557.6]]')return;
  const f=localFacade47(b,1,builder,base);
  for(const u of [14.14,15.28,16.42])f.box(u-.043,u+.043,3.91,4.79,-.157,-.07,timber);
  for(const h of [3.99,4.26,4.54]){
    f.box(14.08,16.48,h,h+.149,-.079,-.027,timber);
    f.box(16.425,16.49,h,h+.149,-4.51,-.07,timber);
  }
  for(const v of [-1.57,-3.01,-4.46])f.box(16.36,16.444,3.92,4.75,v-.044,v+.044,timber);
  awning(f,13.07,16.11,1.26,1.26,(_,v)=>3.41-.328*v);
  const height=(u,v)=>2.931+.019*u-.126*v;
  awning(f,1.48,5.78,4.31,5.65,height);
  for(const [u,v] of [[1.63,4.11],[5.32,3.99]]){
    f.box(u-.074,u+.074,-.6,height(u,v)-.04,v-.074,v+.074,wood);
    const [x,z]=f.at(u,v);
    grid?.addOrientedBox?.(x,z,.074,.074,Math.atan2(-f.c,f.a));
  }
  entrance(f,base,grid);
}

// Close the step whenever the fitted roof renders, even after a manual
// edit of the windows. The vertices include the editor's height offset.
export function closeDukel2770(b,builder,vertices){
  const f=localFacade47(b,1,builder,0);
  const side=(ids,n)=>builder.addQuad('plasterClean',...ids.map(i=>vertices[i]),
    [0,0],[1,0],[1,1],[0,1],n,cream,true);
  side([6,13,12,14],[f.a,0,f.c]);
  builder.addTri('plasterClean',vertices[15],vertices[12],vertices[18],
    [0,0],[0,1],[1,1],[f.a,0,f.c],cream,true);
  side([14,15,17,16],f.n);
}
