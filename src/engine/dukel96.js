import {Color} from 'three';
import {perforatedWall} from './facadePlan.js';
import {localFacade47} from './retail47.js';

const paint=x=>new Color('#'+x).toArray();
const peach=paint('f0c5ac'),side=paint('b9b1a3'),frame=paint('e1dfdc');
const iron=paint('604d46'),metal=paint('e1dbdf');

// SRF1 marks the rim, then the antenna arm extending towards the street.
// XGRIDS 1776945963.308176 and 1776945965.606745 separate the hardware
// from its shadow on the plaster. The dish has no collision at road level.
function satellite(f){
  f.box(9.20,9.28,2.83,3.34,-.01,.36,iron);
  const mid=f.p(9.24,3.31,.329);
  const rim=t=>f.p(9.24+.344*Math.cos(t),3.31+.396*Math.sin(t),
    .429-.15*Math.cos(t)-.083*Math.sin(t));
  const uv=t=>[.5+.5*Math.cos(t),.5+.5*Math.sin(t)];
  const n=[f.n[0]+.436*f.a,.21,f.n[2]+.436*f.c];
  const normal=n.map(v=>v/Math.hypot(...n));
  for(let i=0;i<20;i++){
    const t=i*Math.PI/10,u=(i+1)*Math.PI/10;
    f.builder.addTri('plasterClean',mid,rim(t),rim(u),[.5,.5],uv(t),uv(u),normal,metal,true);
  }
  f.box(9.27,9.31,2.94,2.98,.35,.95,iron);
  f.box(9.27,9.52,2.94,2.98,.91,.95,iron);
  f.box(9.43,9.54,2.93,3.07,.91,1.035,metal);
}

export function dukel96(b,i,builder,base,walls){
  if(b.i!==2729||b.c!=='house'||b.h!==3.89||b.cloudRoof90?.crest!==7.6085||
     ![0,1,3].includes(i)||b.p.length!==4||(i===0&&!b.sectionWindows?.[0])||!b.p.every(([x,z],j)=>
       b.cloudRoof90.ring[j][0]===x&&b.cloudRoof90.ring[j][1]===z))return false;
  const f=localFacade47(b,i,builder,base),{box,face}=f,plaster=i?side:peach;
  if(walls)walls[i]={tint:plaster,street:true,exposed:true};

  // 1776945958.810978: a single small square behind branches. Its
  // depth cannot be resolved, so keep its outline on the wall plane.
  if(i===3){
    face(0,f.L,-2,b.h,0,plaster);
    face(2.26,2.78,2.23,2.98,.006,iron);
    face(2.31,2.73,2.29,2.93,.012,paint('868281'));
    return true;
  }
  // 1776945968.604879 shows one opening near the rear of the side wall.
  // Across the front, keep the already surveyed sills and model the
  // asymmetric joinery from the two independent window recesses.
  const openings=i===1 ? [[6.31,1.81,7.36,3.14]] : b.sectionWindows[0][1];
  const cuts=openings.map(([l,b,r,t])=>({l,b,r,t}));
  perforatedWall(builder,f.at(0,0),[f.a,f.c],f.n,f.L,base,-2,b.h,cuts,plaster);
  for(const [j,{l,b:s,r,t}] of cuts.entries()){
    const d=i===1 ? .26 : j===0 ? .25 : .28;
    f.side(l,s,t,-d,0,1,plaster);
    f.side(r,s,t,-d,0,-1,plaster);
    f.slab(l,r,t,-d,0,[0,-1,0],plaster);
    f.slab(l,r,s,-d,0,[0,1,0],plaster);
    face(l,r,s,t,-d,i?iron:frame);
    if(i===1){
      face(l+.052,r-.052,s+.05,t-.05,.008-d,paint('372d29'));
    }else{
      const split=l+(r-l)*.65;
      face(l+.055,r-.055,s+.056,t-.068,.008-d,undefined,'winGlassModern');
      box(split-.038,split+.038,s,t,.012-d,.073-d,frame);
      box(l-.035,r+.035,s-.045,s,.006-d,.05,frame);
    }
  }
  if(i===0)satellite(f);
  return true;
}
