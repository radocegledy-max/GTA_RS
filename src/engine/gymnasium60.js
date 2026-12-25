// Gymnázium, Daxnerova 42 (building 4801): the school and its gym are two
// bodies of unlike height on one cadastral ring.
//
// The state airborne scan (DMP 1.0 / DMR 5.0, ÚGKK SR, CC BY 4.0, flown
// 2019–2020; same on the 2024 orthophoto) has the gym wing at an eave of
// 7.2 m and a ridge of 12.45 m along the wing, with a flat 3.3 m annex at its
// far end and a 4.6 m link beside the school. The model drew the whole ring
// 17.07 m high under one mansard. The ring keeps its 100 vertices, so every
// hand-surveyed wall of the street front keeps its key; only the gym edges
// (17..83) and the yard walls are drawn here, and the school roof gets rings
// that stop at the junction. Numbers and their sources: gymnasium60.json,
// written by scripts/gym60/make60.py.
//
// Not documented by any photo or scan, and marked so in the data:
//   - windows of the gym (none are drawn; the piers of the outline stay)
//   - the yard walls: the owner states they match the street front. Stone
//     colour, the three rows and the arched heads of the two lower rows are
//     those of the surveyed side walls; the axes are the ones the model had.
import {Color} from 'three';
import data from '../data/gymnasium60.json' with {type:'json'};
import {hall61,annexH61,hip61,gableTop61,gableWindow61} from './gymnasium61.js';
import {daxnerovaRows} from './civicSurvey.js';
import {schoolFace} from './schoolFronts.js';
import {perforatedWall} from './facadePlan.js';

export const gymnasium60=data;
const tone=hex=>new Color(hex).toArray();
// Same limestone triple as the Daxnerova plans of schoolFronts.js.
const limestone=['#ebe2cf','#c2b69f','#f6efe0'];
const [stone,ground,trim]=limestone.map(tone);
const sand=tone('#cdb083');
const {o,u,v}=data.frame,g=data.gym;
const T=([x,z])=>(x-o[0])*u[0]+(z-o[1])*u[1];
const S=([x,z])=>(x-o[0])*v[0]+(z-o[1])*v[1];
const slope=(g.hall.ridge-g.hall.wall)/g.hall.ridgeS;
const width=2*g.hall.ridgeS;
// Underside of the gable roof above the point S (also beyond the walls).
const roofAt=s=>g.hall.ridge-slope*Math.abs(s-g.hall.ridgeS);

export function useGymnasium60(models){
  const b=models.find(m=>m.i===data.id);
  if(!b||b.p?.length!==data.edges||b.surveyWings||b.aerial||b.rf?.m!=='mansard')return false;
  b.gym60=data;
  b.rf={...b.rf,e:data.roof.e,k:data.roof.k};
  // Ridges at the scanned height instead of the estimated rise.
  b.ringHeights=data.roof.rise;
  b.rise=data.roof.rise[0];
  b.surveyRidge=data.roof.ridge;
  return true;
}

// wall-infill.json repeated windows on walls that are drawn here.
const drawn=new Set([...Object.keys(data.yard.walls).map(Number),82,83]);
export function noInfill60(b,x0,z0){
  if(!b.gym60)return false;
  for(const i of drawn){
    const [x,z]=b.p[i];
    if(Math.abs(x-x0)<.06&&Math.abs(z-z0)<.06)return true;
  }
  return false;
}

export const yardPlan60=xs=>({classic:{eave:17.07,color:limestone[0],ground:limestone[1],trim:limestone[2],
  style:'classic',floors:daxnerovaRows.map(([bottom,top],j)=>({bottom,top,
    openings:xs.map(x=>({x,w:data.yard.width,type:j<2?'arch':undefined,recess:.25}))}))}});

// A wall without openings in the finish of the front: darker street floor,
// belt at the height the windowed walls get, the two sand courses.
function plainWall(builder,base,[x,z],[a,c],h){
  const L=Math.hypot(a-x,c-z);
  if(L<.02)return;
  const t=[(a-x)/L,(c-z)/L],n=[-t[1],0,t[0]];
  const belt=daxnerovaRows[0][1]+(daxnerovaRows[1][0]-daxnerovaRows[0][1])*.48;
  perforatedWall(builder,[x,z],t,n,L,base,-3,belt,[],ground);
  perforatedWall(builder,[x,z],t,n,L,base,belt,h,[],stone);
  const band=(lo,hi,d,rgb)=>{
    const P=(q,y)=>[x+t[0]*q+n[0]*d,base+y,z+t[1]*q+n[2]*d];
    builder.addQuad('plasterClean',P(0,lo),P(L,lo),P(L,hi),P(0,hi),[0,0],[L/3,0],[L/3,.1],[0,.1],n,rgb);
  };
  band(belt-.074,belt+.054,.03,trim);
  band(10.38,10.54,.03,sand);
  band(14.74,14.88,.03,sand);
}

function drawGym(b,builder,base){
  const p=b.p,at=(t,s,y)=>[o[0]+u[0]*t+v[0]*s,base+y,o[1]+u[1]*t+v[1]*s];
  const quad=(P,Q,R,Z,n,rgb=stone,key='plasterClean')=>
    builder.addQuad(key,P,Q,R,Z,[0,0],[1,0],[1,1],[0,1],n,rgb);
  const joint=g.joint,cut=g.annex.t[0];
  // Walls on the outline, piers included. A pier stands under the eaves, so
  // its top follows the underside of the roof.
  const top=(q,low)=>low??Math.min(g.hall.wall,roofAt(S(q))-.04);
  const annexH=annexH61;
  for(let i=g.first;i<=g.last;i++){
    const a=p[i],c=p[i+1],L=Math.hypot(c[0]-a[0],c[1]-a[1]);
    if(L<.02)continue;
    const n=[-(c[1]-a[1])/L,0,(c[0]-a[0])/L];
    const pieces=[];
    if(g.link.edges.includes(i))pieces.push([a,c,g.link.h]);
    else{
      const ta=T(a),tc=T(c);
      if((ta-cut)*(tc-cut)<0){
        const f=(cut-ta)/(tc-ta),m=[a[0]+(c[0]-a[0])*f,a[1]+(c[1]-a[1])*f];
        pieces.push([a,m,ta>cut?annexH:null],[m,c,tc>cut?annexH:null]);
      }else pieces.push([a,c,(ta+tc)/2>cut?annexH:null]);
    }
    for(const [q,r,low] of pieces){
      const l=Math.hypot(r[0]-q[0],r[1]-q[1])/4.2,hq=top(q,low),hr=top(r,low);
      builder.addQuad('plasterClean',[q[0],base-3,q[1]],[r[0],base-3,r[1]],[r[0],base+hr,r[1]],[q[0],base+hq,q[1]],
        [0,0],[l,0],[l,(hr+3)/4.2],[0,(hq+3)/4.2],n,low==null?hall61:stone);
    }
  }
  // Gable above the annex and the strip of gable above the link.
  const far=[u[0],0,u[1]],near=[-u[0],0,-u[1]];
  quad(at(cut,0,annexH),at(cut,width,annexH),at(cut,width,g.hall.wall),at(cut,0,g.hall.wall),far,hall61);
  // v61: the gable ends under a small hip (gymnasium61.json).
  const crest=gableTop61(roofAt,g.hall.ridgeS,slope);
  for(let i=0;i+1<crest.length;i++)builder.addTri('plasterClean',at(cut,0,g.hall.wall),at(cut,crest[i][0],crest[i][1]),at(cut,crest[i+1][0],crest[i+1][1]),
    [0,0],[.5,1],[1,0],far,hall61);
  builder.addTri('plasterClean',at(cut,0,g.hall.wall),at(cut,crest.at(-1)[0],crest.at(-1)[1]),at(cut,width,g.hall.wall),[0,0],[.5,1],[1,0],far,hall61);
  gableWindow61(builder,(s,y,d=0)=>at(cut+d,s,y),far);
  const s0=g.link.s[0];
  quad(at(0,s0,g.link.h),at(0,width,g.link.h),at(0,width,g.hall.wall),at(0,s0,roofAt(s0)),near);
  // Flat roofs of the annex and of the link.
  const annex=g.annex.rgb.map(c=>new Color().setRGB(c/255,c/255,c/255,'srgb').r);
  const up=[0,1,0],lid=(pts,h)=>quad(...pts.map(([x,z])=>[x,base+h,z]),up,annex);
  const m0=at(cut,0,0),m1=at(cut,width,0);
  lid([[m0[0],m0[2]],p[49],p[50],[m1[0],m1[2]]],annexH);
  lid([joint,p[84],p[83],p[82]],g.link.h);
  // The school's end walls stand above both.
  plainWall(builder,base,p[g.first],joint,b.h);
  plainWall(builder,base,joint,p[84],b.h);
  // Soffit of the school eaves (the shortened eave ring no longer pairs
  // with the outline in the building loop).
  const e=data.roof.soffit,y=base+b.h;
  for(let i=85;i!==17;i=(i+1)%p.length){
    const j=(i+1)%p.length;
    if(Math.hypot(e[i][0]-p[i][0],e[i][1]-p[i][1])<.04&&Math.hypot(e[j][0]-p[j][0],e[j][1]-p[j][1])<.04)continue;
    builder.addQuad('roofSoffit',[p[i][0],y,p[i][1]],[p[j][0],y,p[j][1]],[e[j][0],y,e[j][1]],[e[i][0],y,e[i][1]],
      [0,0],[1,0],[1,1],[0,1],[0,-1,0]);
  }
}

// Called for every edge of the wall loop; true when the edge is done here.
export function renderGymnasium60(b,i,builder,base,dem,collision){
  if(!b.gym60)return false;
  if(i>=g.first&&i<=g.last){
    if(i===g.first)drawGym(b,builder,base);
    return true;
  }
  const n=b.p.length,xs=data.yard.walls[i];
  if(xs)return schoolFace(b,'4801_yard'+i,builder,base,dem,collision,b.p[i],b.p[(i+1)%n],yardPlan60(xs));
  if(data.yard.plain.includes(i)){
    plainWall(builder,base,b.p[i],b.p[(i+1)%n],b.h);
    return true;
  }
  return false;
}

// Gable roof of the gym, ridge along the wing; the school keeps its own.
export function gymRoof60(b,base,pitchTriangle){
  if(!b.gym60)return false;
  const at=(t,s)=>[o[0]+u[0]*t+v[0]*s,base+roofAt(s),o[1]+u[1]*t+v[1]*s];
  const t0=g.hall.t[0],t1=g.hall.t[1]+.3,d=g.hall.overhang,r=g.hall.ridgeS;
  // v61: the ridge stops at hip61.t; a small hip closes the roof over the gable.
  const th=hip61.t,k=(g.hall.ridge-hip61.h)/(g.hall.t[1]-th),he=g.hall.ridge-k*(t1-th),ds=(g.hall.ridge-he)/slope;
  for(const [s,se] of [[-d,r-ds],[width+d,r+ds]]){
    const a=at(t0,s),c=at(t1,s),e=at(t1,se),f=at(th,r),h=at(t0,r);
    pitchTriangle(a,c,e);
    pitchTriangle(a,e,f);
    pitchTriangle(a,f,h);
  }
  pitchTriangle(at(t1,r-ds),at(t1,r+ds),at(th,r));
  return true;
}
