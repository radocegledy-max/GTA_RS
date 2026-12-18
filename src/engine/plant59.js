import {Color} from 'three';
import {localFacade47,inset} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

const tint=h=>new Color('#'+h).toArray();
const chalk=tint('e7e5df'),steel=tint('616870'),lead=tint('424750'),silver=tint('bbbec4');
const coral=tint('eda78c'),ochre=tint('99333a'),cerise=tint('b82433'),cream=tint('e6ddd6');
const sites={
  1360:['commercial',10,-1028.1,604.8,4.55],
  1796:['industrial',10,-1513.7,232.5,3.58],
  4052:['industrial',20,-914.8,-204.3,3.42],
  4053:['commercial',6,-917,-218,6.71],
  4060:['commercial',6,-704.8,-317.9,5.13]
};
function match(b){
  const r=sites[b.i];
  return r&&!b.zbgis&&!b.ho?.length&&!b.airborneRoof&&!b.square&&
    b.c===r[0]&&b.p?.length===r[1]&&b.p[0][0]===r[2]&&b.p[0][1]===r[3];
}
export function preparePlant59(models){
  for(const b of models){
    if(b.i!==4060||!match(b))continue;
    // 4060_4. SRF1 returns at 5.0–5.3 on the eave and 9.32–9.55
    // on the ridge. The small group at 13.29 is a roof aerial.
    b.h=5.13;b.estimate={source:'scan',h:b.h};b.calibrated=false;
    b.r='roofSlate';b.rf={m:'hip'};b.surveyRidge=9.43;b.rise=4.3;
    b.plantHip59=true;
  }
}
const slot=(x,w,b,t)=>({l:x-w/2,r:x+w/2,b,t});
const gate=(x,w,t)=>({...slot(x,w,null,t),kind:'gate'});
const plans={
  // School link. Both passes show two broad paired openings and
  // one narrow light beside the deep threshold. Elevations include
  // +.04 m from yg+.14 to terrain along edge 8. The west side is lower.
  '1796_4':[cream,[{...slot(9.18,1.05,.94,2.21),revealDepth:.18}]],
  '1796_6':[cream,[{...slot(1.74,1.1,1.13,2.44),revealDepth:.2}]],
  '1796_8':[cream,[
    {...slot(2.04,2.2,1.11,2.42),lights:2,revealDepth:.34},
    {...slot(4.55,1.07,null,2.39),kind:'door',revealDepth:1.2},
    {...slot(6.7,1.16,1.11,2.42),revealDepth:.5},
    {...slot(10.08,2.13,1.11,2.42),lights:2,revealDepth:.5}
  ]],
  '4052_18':[cream,[gate(2.42,3.49,3.31),slot(6.39,1.35,.93,1.91)]],
  '4053_1':[silver,[1.49,4.36,8.03,10.72].map(x=>slot(x,1.25,2.87,3.34))],
  '4060_4':[coral,[gate(1.59,2.35,3.26),slot(4.92,1.16,1.29,3.22),slot(7.21,1.1,1.27,3.19)]]
};
export function renderPlantFace59(b,i,builder,base,dem){
  const key=b.i+'_'+i,plan=plans[key];
  if(!plan||(b.f?.[i]&1)||!match(b)||Math.abs(b.h-sites[b.i][4])>.01)return false;
  const f=localFacade47(b,i,builder,base),{x,z,a,c,n,L}=f;
  const holes=plan[1].map(s=>({...s,b:s.b??dem.surfaceAt(...f.at((s.r+s.l)*.5,0))-base-.04}));
  perforatedWall(builder,[x,z],[a,c],n,L,base,-3,b.h,holes,plan[0]);
  for(const s of holes){
    inset(f,s,b.i);
    if(b.i===4060&&s.kind==='gate'){
      f.face(s.l,s.r,s.b,s.t,-.11,cerise);
      f.face(1.57,1.61,s.b,s.t,-.102,ochre);
      f.box(1.34,1.53,1.09,1.14,-.11,-.06,steel);
    }else if(!s.kind){
      f.box(s.l-.04,s.r+.04,s.b-.06,s.b,.008-(s.revealDepth??.14),.078,steel);
    }
  }
  if(b.i===4052)f.box(.33,4.54,3.56,3.71,0,.3,steel);
  if(b.i===4060)f.box(.015,L-.015,4.5,4.78,-.01,.17,lead);
  return true;
}

// The orthophoto and SRF1 are measured in the same frame. The first
// coordinate increases along the edge; V=0 is at the opposite eave.
function frame(b,i,builder,base,u,v){
  const g=localFacade47(b,i,builder,base);
  return localFacade47({p:[g.at(-u,-v),g.at(1-u,-v)]},0,builder,base);
}
function surface(f,key,a,b,c,d,col,normal=[0,1,0]){
  const span=(l,r)=>Math.hypot(...l.map((x,i)=>x-r[i]))/3.6;
  const u=key==='roofSlate'?span(a,b):1,v=key==='roofSlate'?span(a,d):1;
  f.builder.addQuad(key,a,b,c,d,[0,0],[u,0],[u,v],[0,v],normal,col,true);
}

function hip4060(b,builder,top,pitch){
  const base=top-b.h;
  // Use the exact perpendicular position of vertex 5 for the ridge.
  const g=localFacade47(b,5,builder,base);
  const toDepth=([x,z])=>(z-g.z)*g.a-(x-g.x)*g.c;
  const depth=-toDepth(b.p[4]),f=frame(b,5,builder,base,0,depth);
  const [a,c,d,e,h,j]=b.p.map(([x,z])=>[x,top,z]);
  const split=(v,y)=>{
    const t=(v-depth-toDepth(b.p[3]))/(toDepth(b.p[2])-toDepth(b.p[3]));
    return [e[0]+t*(d[0]-e[0]),base+y,e[2]+t*(d[2]-e[2])];
  };
  const G=split(depth,b.h),R=split(5.08,b.h+4.3),A=g.p(5.86,b.h+4.3,5.08-depth);
  pitch(e,h,A);pitch(e,A,R);pitch(h,j,A);pitch(j,G,R);pitch(j,R,A);
  // The shallow annex and the gable share the slanted line through
  // vertices 3 and 2, which continues inwards to the party wall.
  pitch(G,a,c);pitch(G,c,d);
  const n=localFacade47(b,2,builder,base).n;
  builder.addTri('plasterClean',e,G,R,[0,0],[3,0],[1.5,1.4],n,coral);
  f.box(14.43,14.88,b.h+3.33,b.h+5.25,4.96,5.51,silver);
  f.box(14.38,14.93,b.h+5.25,b.h+5.4,4.91,5.56,steel);
  builder.antennaPass?.(true);
  f.box(17.16,17.26,b.h+3.6,b.h+8.76,5.25,5.35,steel);
  f.box(15.57,18.36,b.h+8.11,b.h+8.19,5.26,5.34,steel);
  for(const u of [16.4,17.79])f.box(u-.036,u+.036,b.h+8.18,b.h+8.26,4.52,6.4,steel);
  builder.antennaPass?.(false);
}

// Paired roof planes over the rear wing. The front pitch is supplied
// by reviewedRoofs.js. Close its return and place the seven visible
// roof lights on this pitch, not on the horizontal base deck.
function back4053(f){
  const left=2.3633,right=19.7633,start=5.39,end=13.61;
  const y=v=>9.27-(v-start)*2.035/(end-start);
  const plane=(l,r,s,t,h,k,col)=>surface(f,k,f.p(l,y(s)+h,s),f.p(r,y(s)+h,s),
    f.p(r,y(t)+h,t),f.p(l,y(t)+h,t),col);
  plane(left,right,start,end,0,'roofSlate');
  for(const x of [left,right]){
    const sign=x===left?-1:1;
    surface(f,'plasterClean',f.p(x,6.74,start),f.p(x,6.74,end),f.p(x,y(end),end),
      f.p(x,y(start),start),cream,[sign*f.a,0,sign*f.c]);
  }
  f.face(left,right,6.74,y(end),end,cream);
  for(const x of [5.24,7.36,9.3,12.28,14.35,17.3,19.26]){
    plane(x-.445,x+.445,10.31,11.59,.04,'plasterClean',steel);
    plane(x-.382,x+.382,10.39,11.51,.06,'winGlassModern');
  }
}
function panels1360(f){
  // Three adjoining inclined panels on the ridge in the GKÚ ortho.
  // U/H samples on the upper skin: 19.05/9.22, 19.96/8.42, 20.48/7.94.
  const panel=(a,b,c,d,h,col)=>{
    const p=(u,v)=>f.p(u,9.26-(u-19.04)*.93+h,v);
    surface(f,'plasterClean',p(a,c),p(b,c),p(b,d),p(a,d),col);
  };
  for(const v of [8.44,11.38]){
    f.box(18.96,19.06,7,9.2,v-.046,v+.046,steel);
    f.box(20.37,20.47,7,7.9,v-.046,v+.046,steel);
  }
  panel(19.04,20.48,8.31,11.58,0,silver);
  for(const v of [8.38,9.45,10.52])panel(19.1,20.42,v,v+.98,.025,tint('394459'));
}
export function renderPlantRoof59(b,builder,top,pitch){
  if(!match(b))return false;
  if(b.plantHip59){hip4060(b,builder,top,pitch);return true;}
  const base=top-sites[b.i][4];
  if(b.i===4052){
    // Four square skylights on the white, lower sheet at height 6.12.
    const f=frame(b,2,builder,base,3.93,18.36);
    for(const x of [8.64,13.63,18.62,23.61]){
      f.box(x-.945,x+.945,6.09,6.32,9.58,11.46,silver);
      f.slab(x-.851,x+.851,6.337,9.68,11.36,[0,1,0],undefined,'winGlassModern');
    }
  }
  if(b.i===4053)back4053(frame(b,2,builder,base,.44,15.06));
  if(b.i===1360)panels1360(frame(b,1,builder,base,2.61,18.38));
  return false;
}
