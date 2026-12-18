import {Color} from 'three';
import hip from '../data/corner-hip83.json' with {type:'json'};
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';
import {housePitch62} from './houseSections.js';
import {roofBox} from './rimava.js';

// Kúpeľná 16. Registered roof faces in wall 2 coordinates (u,v) in m:
// min(4.16+.878u,10.45-.91u-.012v,4.19-.838v,14.55+.813v).
// Continue the shallower rear extension at the low eave datum.
// The underside, cap thicknesses and return behind the gate are estimates.
function eligible(b){
  return b.c==='house'&&!b.west&&!b.zbgis&&!b.ho?.length&&!b.airborneRoof&&!b.square;
}
function matches(b){
  return b.i===2772&&eligible(b)&&b.p?.length===hip.edges&&
    b.p.every(([x,z],i)=>hip.ring[i][0]===x&&hip.ring[i][1]===z);
}
export function prepareCornerHip83(models){
  for(const b of models){
    if(!matches(b)||b.h!==hip.previous||b.sectionEave||b.roof46||b.ringHeights||
       b.roofMesh44||b.roofMesh45||b.rf?.m!=='mansard')continue;
    b.sectionEave=hip.h;
    b.rf={m:'hip',e:b.p};
    b.surveyRidge=hip.crest;
    b.rise=hip.crest-hip.h;
    b.roof46=hip;
    b.r='roofBrownTile';
  }
}
const paint=h=>new Color('#'+h).toArray();
const umber=paint('452d27'),russet=paint('824a3f'),brown=paint('ad8b75'),
  band=paint('936961'),ivory=paint('d9cdb5'),zinc=paint('78726c'),dark=paint('433b36'),
  shade=paint('d4c8bd');
const slates=paint('534b45');
// 1776946716.539326 and 1776946720.836657. Three recessed shuttered
// pairs on the street and a blind return. 1776945971.902822 on
// Dukelských hrdinov reveals the single dark side window and light.
const bays=[[1.71,3.28,1.63,2.95,.80,.04],[5.53,7.14,1.63,2.95,1.03,1.20],[9.43,11.06,1.63,2.95,.74,.85]];
export function cornerWall83(b,i,builder,base,walls){
  if(!eligible(b)||!b.p?.[i]||b.f?.[i]&1)return false;
  const side=b.i===2841&&i===16;
  if(side){
    if(!b.balconyEnd66||b.sectionEave!==5.87||b.roof46?.crest!==9.5672||b.p.length!==18||
       [154.5,683.2,157.3,680.9].some((v,j)=>v!==b.p[16+(j>>1)][j%2]))return false;
  }else if(!matches(b)||b.roof46!==hip||(i!==1&&i!==2))return false;
  const f=localFacade47(b,i,builder,base),{box,L}=f;
  const tint=side?ivory:brown;
  const cuts=(side?[[.18,1.52,2.42,3.84]]:i===1?bays:[]).map(([l,r,s,t,a,c])=>({l,r,b:s,t,a,c}));
  if(walls)walls[i]={tint,street:false,exposed:side};
  perforatedWall(builder,[f.x,f.z],[f.a,f.c],f.n,L,base,-3,b.h,cuts,tint);
  if(!side){
    f.face(0,L,-.45,.62,.006,slates);
    let left=0;
    for(const {l,r,b:s,t} of cuts){
      f.face(left,l,1.575,3.055,.006,band);
      f.face(l,r,1.575,s,.006,band);
      f.face(l,r,t,3.055,.006,band);
      left=r;
    }
    f.face(left,L,1.575,3.055,.006,band);
  }
  for(const {l,r,b:s,t,a,c} of cuts){
    f.side(l,s,t,-.16,.007,1,tint);
    f.side(r,s,t,-.16,.007,-1,tint);
    f.slab(l,r,t,-.16,.007,[0,-1,0],tint);
    box(l-.02,r+.02,s-.04,s+.01,-.16,.08,umber);
    box(l-.02,r+.02,s,t,-.18,-.16,umber);
    f.face(l+.055,r-.055,s+.065,t-.06,-.157,undefined,'winGlassModern');
    if(!side){
      const m=l+(r-l)*.355;
      box(m-.033,m+.033,s+.04,t-.03,-.155,-.07,umber);
      box(l-.06,r+.06,t-.016,t+.106,-.09,.044,umber);
      for(const [x,y,drop] of [[l+.06,m-.031,a],[m+.031,r-.06,c]]){
        if(drop<.08)continue;
        box(x,y,t-drop,t-.036,-.1,-.078,shade);
        for(let h=.108;h<drop;h+=.073)box(x,y,t-h,t-h+.011,-.078,-.069,ivory);
      }
    }
  }
  if(side){
    box(3.21,3.39,4.35,4.62,-.013,.09,dark);
    box(3.215,3.385,4.39,4.53,.09,.16,shade);
    box(3.17,3.43,4.53,4.61,.045,.18,umber);
  }else{
    if(i===2)return true;
    const x=L-.155;
    box(x-.053,x+.053,-.19,3.75,.026,.13,zinc);
    box(x-.055,x+.055,3.64,3.75,.04,.5,zinc);
    for(const h of [.46,2.41,3.48])box(x-.068,x+.068,h,h+.038,.003,.144,dark);
    if(i===1)box(L-.74,L-.32,.91,1.32,-.04,.08,shade);
  }
  return true;
}
export function cornerCaps83(b,builder,top,key,rgb){
  if(!matches(b)||b.roof46!==hip||b.sectionEave!==hip.h)return;
  const base=top-hip.h;
  const f=localFacade47(b,2,builder,base);
  const stack=(u,v,h,w,d,col)=>{
    const frame={x:f.x,z:f.z,dx:f.a,dz:f.c};
    roofBox(builder,frame,u,v,base+5.53,base+h-.08,w,d,'plasterClean',col);
    roofBox(builder,frame,u,v,base+h-.08,base+h,w+.085,d+.085,'anthraciteMetal',slates);
  };
  stack(2.49,-4.14,7.63,.51,.5,russet);
  stack(4.85,-8.34,7.93,.48,.52,brown);
  // Extend the hip over the two verified faces. Retain all original
  // pitch breaks, including short segments where they meet the corners.
  const v=hip.v.map(([x,z,h])=>[x,base+h,z]);
  for(const [i,nodes,d] of [[1,[5,1],.50],[2,[1,2,7,8,9],.52]]){
    const wall=localFacade47(b,i,builder,base);
    const ends=[wall.p(i===1?0:-.5,3.73,d),wall.p(wall.L+(i===1?.52:0),3.73,d)];
    for(let j=1;j<nodes.length;j++)housePitch62(builder,key,rgb,ends[0],v[nodes[j-1]],v[nodes[j]]);
    housePitch62(builder,key,rgb,ends[0],v[nodes.at(-1)],ends[1]);
    const l=i===1?0:-.5,r=wall.L+(i===1?.52:0);
    wall.box(l,r,3.60,3.73,d-.055,d+.035,dark);
    wall.slab(i===2?0:l,r,3.61,0,d,[0,-1,0],umber);
  }
}
