import {Color} from 'three';
import sections from '../data/house-sections60.json' with {type:'json'};
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// Registered SRF1 colour slices and roof sections. Reproduce the fits from
// passes 20, 44 and 30 with scripts/inner_yards67_runs.py. No assumptions
// about ownership, use, signs or openings hidden by the neighbouring trees.
const source=[[369.783,-266.138],[361.783,-265.938],[361.983,-259.138],
  [363.183,-259.138],[363.383,-253.738],[370.183,-254.038]];
const match=(b,p)=>b.c==='house'&&!b.west&&!b.square&&!b.zbgis&&!b.ho?.length&&
  b.p?.length===p.length&&b.p.every(([x,z],i)=>Math.hypot(x-p[i][0],z-p[i][1])<.001);

export function prepareInnerYard67(b){
  if(b.i!==5434||!match(b,source)||b.h!==3.8||b.rf?.m!=='mansard'||b.roof46||
    b.airborneRoof||b.sectionEave||b.ringHeights||b.sectionWindows||b.surveyRidge)return;
  // Pass 30 has its pavement 1.30 m below the building datum. The DEM
  // surface is about .14 m below it. The roof under the crown is inferred
  // from the two eave lines and the higher end caps.
  Object.assign(b,{innerYard67:true,h:2.74,surveyRidge:3.47,rise:.73,
    rf:{m:'flat',e:b.p},r:'roofBitumen',estimate:{h:2.74,source:'scan'},calibrated:false});
}

const paint=s=>new Color('#'+s).toArray();
const stone=paint('76696b'),tin=paint('71737d'),cream=paint('e1d5c7'),shadow=paint('746568');
const pink=paint('be9fa9'),white=paint('e5dfe0'),brown=paint('53393e'),iron=paint('3b3439');
const up=[0,1,0],down=[0,-1,0];

function roof(builder,b,base,points,cells){
  const [x0,z0]=b.p[0],[x1,z1]=b.p[1],L=Math.hypot(x1-x0,z1-z0);
  const a=(x1-x0)/L,c=(z1-z0)/L;
  const xyz=points.map(([x,z,h])=>[x,base+h,z]);
  const uv=points.map(([x,z])=>[((x-x0)*c-(z-z0)*a)/2.8,((x-x0)*a+(z-z0)*c)/2.8]);
  for(const [i,j,k] of cells){
    const v=xyz[i],u=xyz[j].map((x,n)=>x-v[n]),w=xyz[k].map((x,n)=>x-v[n]);
    const n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];
    const length=Math.hypot(...n);
    builder.addTri(b.r,v,xyz[j],xyz[k],uv[i],uv[j],uv[k],
      n.map(x=>Math.sign(n[1])*x/length),undefined,true);
  }
}

// Subtract the entrance recess from collision as well as from the wall.
// The four end piers and the two solid cheeks remain obstacles.
function recess(f,outline,l,r,d,h,col){
  const {face,side,at,L}=f;
  outline.push(at(l,0),at(l,d),at(r,d),at(r,0));
  face(0,l,-3,h,0,col);face(r,L,-3,h,0,col);
  side(l,-3,h,d,0,1,shadow);side(r,-3,h,d,0,-1,shadow);
  f.slab(l,r,h,d,0,down,shadow);
}

function openings(f,base,left,right,d,top,cuts){
  const {face,side,slab,box}=f;
  perforatedWall(f.builder,f.at(left,d),[f.a,f.c],f.n,right-left,base,-3,top,
    cuts.map(([l,r,b,t])=>({l:l-left,r:r-left,b,t})),pink);
  for(const [l,r,b,t,depth] of cuts){
    const v=d-depth;
    side(l,b,t,v,d,1,shadow);side(r,b,t,v,d,-1,shadow);
    slab(l,r,t,v,d,down,shadow);slab(l,r,b,v,d,up,stone);
    if(b<0){
      // A single wide dark closure. The leaf split and grip are estimates.
      const m=(l+r)/2;
      face(l,r,b,t,v,brown);
      box(m-.018,m+.018,b,t,v+.002,v+.021,iron);
      box(m+.047,m+.184,.85,.888,v+.003,v+.052,tin);
    }else{
      face(l,r,b,t,v,iron);
      face(l+.052,r-.052,b+.05,t-.05,v+.009,undefined,'winGlassModern');
      box(l-.03,r+.03,b-.047,b,v+.01,d+.054,tin);
    }
  }
}

function court5434(b,builder,base,grid){
  const outline=[];
  const peak=b.surveyRidge;
  for(let i=0;i<6;i++){
    const f=localFacade47(b,i,builder,base),{face,box,L}=f,h=i===3?2.90:b.h;
    outline.push(b.p[i]);
    if(i===1||i===3){
      const l=.29,r=L-.28,d=i===1?-.45:-.51;
      recess(f,outline,l,r,d,h-.13,pink);
      if(i===1)openings(f,base,l,r,d,h-.13,[[.99,2.11,1.26,1.9,.155],[2.98,4.74,-.34,1.91,.067]]);
      // The second return is too dark and obscured below waist level
      // to distinguish a door from an object in front of the plaster.
      else face(l,r,-3,h-.13,d,pink);
      face(0,L,h-.13,h,0,tin);
      box(.26,L-.26,h-.15,h-.039,.006,.117,tin);
      continue;
    }
    const col=i===5?white:pink;
    if(i===0)openings(f,base,0,L,0,peak-.083,[[1.74,2.95,1.25,1.91,.15],[4.74,6.03,1.25,1.91,.16]]);
    else face(0,L,-3,peak-.083,0,col);
    face(0,L,-1.7,.37,.012,stone);
    face(0,L,peak-.083,peak,0,tin);
    // Ends continue above the estimated pitch. The parapet returns
    // extend down behind the slope so there is no see-through seam.
    if(i!==5){
      const d=Math.min(.128,L*.1);
      box(.001,L-.001,h-.01,peak-.084,-d,-.003,col);
      f.slab(0,L,peak,-d,.027,up,tin);
      f.side(0,h,peak,-d,0,-1,tin);
      f.side(L,h,peak,-d,0,1,tin);
    }
  }
  grid.addPolygon(outline);
  roof(builder,b,base,b.p.map(([x,z],i)=>[x,z,(i===0||i===5)?peak:(i===3||i===4)?2.90:b.h]),
    [[0,1,2],[0,2,3],[0,3,5],[5,3,4]]);
}

function court3174(b,builder,base,grid,s){
  const outline=[];
  for(let i=0;i<4;i++){
    const f=localFacade47(b,i,builder,base),{L,p,face,box}=f;
    const h=s.v[i][2],t=s.v[(i+1)%4][2];
    const band=(l,r,c,d,col)=>builder.addQuad('plasterClean',p(0,l,0),p(L,r,0),p(L,d,0),p(0,c,0),
      [0,0],[L/3,0],[L/3,(d-r)/3],[0,(c-l)/3],f.n,col);
    outline.push(b.p[i]);
    if(i===3){
      // The plaster behind the bright fascia is about 30 cm inboard.
      // No evidence of a repeating window row on either visible wall.
      const l=.83,r=L-.16,d=-.30;
      recess(f,outline,l,r,d,2.45,cream);
      face(l,r,-3,2.45,d,cream);
      band(2.45,2.45,h-.09,t-.09,white);
      box(.02,L-.02,2.514,2.611,.006,.098,tin);
    }else{
      band(-3,-3,h-.09,t-.09,cream);
      face(0,L,-1.7,.24,.011,stone);
    }
    band(h-.09,t-.09,h,t,brown);
  }
  grid.addPolygon(outline);
  roof(builder,b,base,s.v,s.t);
}

export function renderInnerYards67(b,builder,base,grid){
  const s=sections[3174];
  if(b.i===5434&&b.innerYard67&&match(b,source)&&b.h===2.74&&
     b.surveyRidge===3.47&&b.rf?.m==='flat'&&b.r==='roofBitumen'){
    court5434(b,builder,base,grid);
    return true;
  }
  if(b.i===3174&&match(b,s.v)&&b.h===s.h&&b.sectionEave===s.h&&
    b.surveyRidge===s.crest&&b.roof46?.crest===s.crest&&b.rf?.m==='hip'){
    court3174(b,builder,base,grid,s);
    return true;
  }
  return false;
}
