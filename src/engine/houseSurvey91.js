import {roofBox} from './rimava.js';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';
import sections from '../data/houseSurvey91.json' with {type:'json'};

// Local frame: original ring centroid, first axis in plan. Fitted to
// registered colour SRF1 returns, checked against the GKÚ/NLC orthomosaic.
// House 2901, Fučíkova 20: four slopes on the chamfered footprint.
// House 5331, K. Mikszátha 77: short ridge across the street wing and
// a perpendicular ridge over the garden wing. The west pitch is hidden
// and is mirrored. Continue the low surface over the recessed corner.
// Wall eaves, base datum, registration and cadastral vertices stay fixed.
function matches(b,m){
  return m&&b.c==='house'&&!b.west&&!b.zbgis&&!b.ho?.length&&!b.airborneRoof&&
    b.p?.length===m.ring.length&&m.ring.every(([x,z],i)=>b.p[i][0]===x&&b.p[i][1]===z);
}
export function prepareHouseSurvey91(models){
  for(const b of models){
    const m=sections[b.i];
    if(!matches(b,m)||b.h!==m.previous||b.sectionEave||b.roof46||b.roofMesh44||
       b.roofMesh45||b.surveyWings||b.rf?.m!=='hip')continue;
    b.sectionEave=m.h;
    b.rf={m:'hip',e:b.p};
    b.surveyRidge=m.crest;
    b.rise=m.crest-m.h;
    b.roof46=m;
  }
}
function active(b){
  const m=sections[b.i];
  return matches(b,m)&&b.sectionEave===m.h&&b.roof46?.crest===m.crest&&b.rf?.m==='hip';
}
const dark=[.077,.059,.046],white=[.86,.85,.82],stone=[.30,.26,.23];
const gate=[.205,.108,.073],up=[0,1,0],down=[0,-1,0];
// Width and head of each bay are estimated from the wall bands. On
// Fučíkova 20 register the garage end and the opposite corner first:
// the scan wall overruns the mapped end points. Suppress the generic
// layout only on these three measured walls. The corner wall is blind.
// [centre, width, sill, head, panes] in the model edge direction.
const bays={
  '2901_1':[[3.95,2.13,4.14,5.45,3],[3.95,2.14,1.66,2.28,3]],
  '2901_2':[],
  '2901_3':[[1.17,.77,4.17,5.54,1],[5.06,.43,4.17,5.54,1],
    [6.82,1.20,4.17,5.54,2],[10.78,1.20,4.17,5.54,2],
    [5.06,.93,1.69,2.31,2],[6.82,1.14,1.69,2.31,2],[10.05,2.34,-.75,2.20,0]],
  '5331_2':[[5.96,2.13,2.69,3.98,3],[11.27,2.15,2.69,3.98,3]]
};
function opening(f,{l,r,b,t,count}){
  const inset=-.125;
  f.side(l,b,t,0,inset,1,stone);
  f.side(r,b,t,0,inset,-1,stone);
  f.slab(l,r,t,0,inset,down,stone);
  f.slab(l,r,b,0,inset,up,stone);
  if(!count){
    f.face(l,r,b,t,inset,gate);
    for(let i=1;i<12;i++){
      const u=l+(r-l)*i/12;
      f.face(u-.008,u+.008,b,t,inset+.015,dark);
    }
    const mid=(l+r)/2;
    f.box(mid-.032,mid+.032,b,t,inset,.006,dark);
    f.box(mid+.063,mid+.238,1.01,1.054,inset,-.024,stone);
    return;
  }
  f.face(l,r,b,t,inset,undefined,'winGlassModern');
  for(let i=0;i<=count;i++){
    const u=l+(r-l)*i/count;
    f.box(Math.max(l,u-.047),Math.min(r,u+.047),b,t,inset,-.055,white);
  }
  for(const h of [b,t-.06])f.box(l,r,h,h+.06,inset,-.05,white);
  f.box(l-.05,r+.05,b-.06,b,-.12,.069,stone);
}
export function houseFront91(b,i,builder,base,walls){
  const plan=bays[b.i+'_'+i];
  if(!plan||!active(b)||!walls||(b.f?.[i]&1))return false;
  const cells=plan.map(([u,width,b,t,count])=>({l:u-width/2,r:u+width/2,b,t,count}));
  const tint=b.i===5331?[.79,.596,.514]:[.665,.626,.547];
  const f=localFacade47(b,i,builder,base);
  if(cells.some(c=>c.l<.01||c.r>f.L-.01||c.t+.10>b.h))return false;
  walls[i]={tint,street:true,exposed:true};
  perforatedWall(builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,-3,b.h,cells,tint);
  let u=0;
  for(const c of cells){
    opening(f,c);
    if(!c.count){
      f.face(u,c.l,-3,.34,.012,stone);
      u=c.r;
    }
  }
  f.face(u,f.L,-3,.34,.012,stone);
  return true;
}
export function stacks91(b,builder,top){
  if(!active(b))return false;
  const {axis:[dx,dz],origin:[x,z],h}=sections[b.i],frame={x,z,dx,dz},base=top-h;
  // Centres and upper ends are measured. Return dimensions and metal
  // collars are approximations. The thin upright at 2901 is a mast.
  const stack=(u,v,w,d,lo,hi)=>{
    roofBox(builder,frame,u,v,base+lo,base+hi-.09,w,d,'plasterClean',stone);
    roofBox(builder,frame,u,v,base+hi-.09,base+hi,w+.10,d+.10,'anthraciteMetal',dark);
  };
  if(b.i===2901){
    stack(-2.16,-.33,.79,.55,8.75,11.58);
    stack(-2.09,4.22,.75,.55,8.75,11.15);
    stack(-.04,6.78,.53,.58,7.88,11.15);
    builder.antennaPass?.(true);
    roofBox(builder,frame,-2.72,1.33,base+8.77,base+14.67,.074,.074,'anthraciteMetal');
    builder.antennaPass?.(false);
  }else{
    stack(-1.66,-3.47,.43,.45,7.57,9.85);
    stack(-1.40,-1.07,.42,.49,8.32,9.85);
    stack(1.97,-1.79,.48,.42,8.25,10.01);
    stack(-1.53,3.29,.29,.39,7.08,10.01);
  }
  return true;
}
