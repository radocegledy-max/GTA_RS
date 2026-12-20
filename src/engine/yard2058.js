import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// XGRIDS 1776946095.226041 and 1776946280.110954 show the upper
// edges and the separating pier. The lower edges are behind wood and
// vehicles. Take both gates down to the ground without assuming fittings.
const plan=[[356.1,774],[352.2,780.3],[357.6,783.6],[361.4,777.2]];
const matches=b=>b?.i===2058&&b.c==='house'&&b.rf?.m==='flat'&&!b.zbgis&&
  b.p.length===4&&b.p.every(([x,z],i)=>Math.hypot(x-plan[i][0],z-plan[i][1])<.001);
const wall=new Color('#b5aaa5').toArray(),shade=new Color('#786e6c').toArray();
const gates=[
  {l:.28,r:2.61,b:-.6,t:2.41,depth:.10,rgb:new Color('#574f51').toArray()},
  {l:3.58,r:5.94,b:-.6,t:2.44,depth:.12,rgb:new Color('#585c6a').toArray()}
];

export function prepareYard2058(models){
  const b=models.find(q=>q.i===2058);
  if(!matches(b)||b.h!==1.55||b.yg!==-6.45||b.surveyRidge!=null)return;
  // The flat cap adds its own 42 cm parapet.
  b.h=3.24;
  b.estimate={source:'scan',h:b.h};
  b.surveyRidge=3.66;
  b.rise=.42;
  b.x='#b5aaa5';
}

export function yardFace2058(b,i,builder,base){
  if(!matches(b)||b.h!==3.24||b.surveyRidge!==3.66)return false;
  const f=localFacade47(b,i,builder,base);
  if(i){
    f.face(0,f.L,-3,b.h,0,wall);
    return true;
  }
  perforatedWall(builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,-3,b.h,gates,wall);
  for(const {l,r,b:s,t,depth,rgb} of gates){
    f.side(l,s,t,-depth,0,1,shade);
    f.side(r,s,t,-depth,0,-1,shade);
    f.slab(l,r,t,-depth,0,[0,-1,0],shade);
    f.slab(l,r,s,-depth,0,[0,1,0],shade);
    f.face(l,r,s,t,-depth,rgb);
  }
  // Small wall mounting above the centre pier.
  f.box(3.04,3.17,2.77,3.04,0,.086,shade);
  return true;
}
