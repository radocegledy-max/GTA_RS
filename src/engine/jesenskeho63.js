import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// Jesenského 63/1. Passes 20 and 31 give the same front plane and
// 11 m coping after subtracting their respective pavement datums.
// The cadastral spur on 5–7 is not a full-height extension.
// Keep all source vertices for lookup and all nine original edge IDs.
const source=[[18.7,-313.7],[10.7,-320.6],[-.2,-329.7],[-8.5,-319.5],[10.3,-304],
  [14.8,-309],[15.7,-308.2],[17.2,-309.9],[16.2,-310.8]];
const same=(p,q)=>p.length===q.length&&p.every(([x,z],i)=>Math.hypot(x-q[i][0],z-q[i][1])<.001);
const tint=v=>new Color('#'+v).toArray();
const pale=tint('e8e5e2'),slate=tint('60626a'),steel=tint('706e71'),baseRed=tint('b64f43');

function outline(){
  const p=source.slice();
  p[4]=localFacade47({p:source},4,null,0).at(0,.514);
  const f=localFacade47({p:[p[4],p[0]]},0,null,0);
  [5.51,7.8,9,11.86].forEach((u,i)=>p[i+5]=f.at(u,0));
  return p;
}
const fitted=outline();
export function prepareJesenskeho63(b){
  if(b.h!==9.31||b.i!==4736||b.c!=='commercial'||b.ho?.length||b.sectionEave||
    b.rf?.m!=='flat'||b.surveyRidge||b.zbgis||b.square||b.west||b.airborneRoof||
    b.f?.some(f=>f&1))return;
  // Reloading the survey resets the height but retains the fitted
  // footprint. Reapply the datum without moving the eight posts again.
  if(b.source4736){
    if(!same(b.source4736,source)||!same(b.p,fitted))return;
  }else{
    if(!same(b.p,source))return;
    b.source4736=b.p;b.p=outline();
  }
  b.h=10.58;b.estimate={source:'scan',h:b.h};b.calibrated=false;
}

function covers(f,base,grid){
  // The return along the front and the longer walk meet at a right
  // angle. Their soffit is continuous. The far tip is only partly
  // sampled. Stop at the diagonal limit shared by the two scans.
  const quad=(q,n,col)=>f.builder.addQuad('plasterClean',...q,
    [0,0],[1,0],[1,1],[0,1],n,col,true);
  const section=(points,skip=[])=>{
    const foot=points.map(([u,d])=>f.at(u,d));
    const at=h=>points.map(([u,d])=>f.p(u,h,d));
    const upper=at(3.21),lower=at(2.97);
    quad(upper,[0,1,0],slate);
    quad(lower,[0,-1,0],steel);
    for(let i=0;i<4;i++){
      if(skip.includes(i))continue;
      const j=(i+1)%4,[x,z]=foot[i],[a,c]=foot[j],L=Math.hypot(a-x,c-z);
      quad([lower[i],lower[j],upper[j],upper[i]],[(c-z)/L,0,(x-a)/L],steel);
    }
    grid?.addCeiling?.(foot,base+2.97);
  };
  section([[5.52,0],[7.89,0],[7.83,2.61],[5.46,2.61]],[1,2]);
  section([[7.89,0],[11.85,0],[11.85,2.61],[7.83,2.61]],[3]);
  section([[5.46,2.61],[7.83,2.61],[7.62,11.91],[5.23,13.69]],[0]);
  for(const [u,d] of [[5.67,2.46],[7.63,2.44],[11.69,2.39],[5.49,7.25],[7.54,7.23],
    [5.49,9.66],[7.54,9.66],[5.42,12.01]]){
    const l=u-.08,r=u+.08,s=d-.08,t=d+.08;
    f.box(l,r,-.8,2.97,s,t,steel);
    grid?.addPolygon?.([f.at(l,s),f.at(l,t),f.at(r,t),f.at(r,s)]);
  }
}
function valid(b){
  return b.i===4736&&b.source4736&&b.h===10.58&&b.c==='commercial'&&
    b.rf?.m==='flat'&&!b.square&&!b.zbgis&&!b.airborneRoof&&!b.ho?.length&&same(b.p,fitted);
}

export function jesenskehoFront(b,i,builder,base,grid,recess){
  if(i<4||i>8||!valid(b))return false;
  if(i!==4)return true;
  const f=localFacade47({p:[b.p[4],b.p[0]]},0,builder,base);
  const upper=[[4.59,6.27],[7.91,9.56]].map(([b,t])=>({l:6.87,r:8.73,b,t,n:2}));
  const lower={l:6.94,r:8.68,b:.25,t:2.96};
  perforatedWall(builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,-3,b.h,[lower,...upper],pale);
  for(const q of upper)recess(f,q,pale,false,-.20);
  // A continuous panel at street level is visible behind the canopy.
  // Leave the opening type and lettering unresolved.
  f.side(lower.l,lower.b,lower.t,-.19,0,1,steel);
  f.side(lower.r,lower.b,lower.t,-.19,0,-1,steel);
  f.slab(lower.l,lower.r,lower.b,-.19,0,[0,1,0],steel);
  f.slab(lower.l,lower.r,lower.t,-.19,0,[0,-1,0],steel);
  f.face(lower.l,lower.r,lower.b,lower.t,-.19,tint('8a8683'));
  f.face(0,5.35,-1,.29,.012,baseRed);
  f.face(0,5.14,1.14,1.22,.016,tint('b57a71'));
  f.box(6.89,8.7,6.79,7.01,0,.24,steel);
  covers(f,base,grid);
  return true;
}

export function jesenskehoRoom(b,builder,base){
  if(!valid(b))return;
  // The measured side is on the original edge-3 axis. Its rear limit
  // is occluded. The old plan depth is retained, independently of height.
  const {box}=localFacade47({p:b.source4736},3,builder,base);
  box(3,6.3,10.62,13.91,-5.04,-2,pale);
  box(2.94,6.36,13.91,14.08,-5.1,-1.94,slate);
}
