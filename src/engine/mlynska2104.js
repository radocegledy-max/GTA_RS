import {Color} from 'three';
import {housePitch62} from './houseSections.js';
import {localFacade47} from './retail47.js';
import {liftedBuilder} from './aerialGround.js';
import {perforatedWall} from './facadePlan.js';

// Mlynská, súp. 3370. Two registered polygons cover the front part of
// ONE roof pitched towards the court. 1776946907.920215 and 6909.719094
// resolve a door, canopy and low window on the west. 1776946896.527303
// shows the rear opening and small square window. A sign masks the left
// jamb in 6884.834581. Its station follows SRF1. No east or garden view.
const plans={
  2104:[[175.1,343.1],[177.6,344.7],[179.4,341.4],[176.9,339.8]],
  2107:[[177.6,344.7],[179.9,346],[181.7,342.9],[179.4,341.4]]
};
const match=b=>plans[b.i]&&b.c==='garage'&&b.outbuilding&&!b.zbgis&&!b.airborneRoof&&
  !b.ho?.length&&!b.photoGates&&!b.garageEntries&&Number.isFinite(b.yg)&&
  JSON.stringify(b.p)===JSON.stringify(plans[b.i]);
const y=v=>1.813+.12*v;
const joint=v=>2.97+.05*v;
const rear=-7.02,low=-7.38,high=.1,thickness=.14;
const rgb=c=>new Color('#'+c).toArray();
const pale=rgb('ead9d5'),trim=rgb('807776'),jamb=rgb('d4c6bf'),metal=rgb('473332');
const dark=rgb('302930'),glass=rgb('585560'),white=rgb('f2ede4'),shade=rgb('c5c2b9');
const {at}=localFacade47({p:plans[2104]},0);

export function prepareMlynska2104(b){
  if(!match(b))return false;
  b.h=y(rear)-thickness-(b.yg+.14);
  b.rise=y(high)-y(rear)+thickness;
  b.surveyRidge=b.h+b.rise;
  b.estimate={source:'scan',h:b.h};
  b.calibrated=false;b.rf={m:'shed'};b.mlynska2104=true;
  b.w='plasterClean';b.x='#ead9d5';
  return true;
}

function wall(f,base,cells){
  const cuts=cells.map(([l,r,b,t,d])=>({l,r,b,t,d}));
  const eave=y(rear)-thickness-base;
  perforatedWall(f.builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,-2,eave,cuts,pale);
  let u=0;
  for(const {l,r,b,t,d} of cuts){
    f.side(l,b,t,-d,0,1,jamb);f.side(r,b,t,-d,0,-1,jamb);
    f.slab(l,r,t,-d,0,[0,-1,0],jamb);
    f.face(l,r,b,t,-d,b<0?dark:glass,b<0?'plasterClean':'winGlassModern');
    const rim=b>1.3||b<0?metal:white;
    for(const x of [l,r-.048])f.box(x,x+.048,b,t,-d,-d+.045,rim);
    for(const z of [b,t-.048])f.box(l,r,z,z+.048,-d,-d+.045,rim);
    if(b>0)f.box(l-.03,r+.03,b-.035,b,-d,.04,white);
    else {
      f.face(u,l,-1.7,.42,.009,trim);
      u=r;
    }
  }
  f.face(u,f.L,-1.7,.42,.009,trim);
}

function canopy(f){
  const quad=(p,n,col)=>f.builder.addQuad('plasterClean',...p,[0,0],[1,0],[1,1],[0,1],n,col);
  const height=d=>3.04-.26*d*d;
  // Short, curved cover supported at the two ends.
  for(let i=0;i<5;i++){
    const d=i*.18,e=d+.18;
    const a=height(d),b=height(e);
    const n=[-f.c*(a-b),.18,f.a*(a-b)].map(v=>v/Math.hypot(.18,a-b));
    const bend=(x,z)=>[f.p(x,a-z,d),f.p(x,b-z,e)];
    for(const z of [0,.03])
      quad([...bend(1.95,z),...bend(3.43,z).reverse()],z?n.map(v=>-v):n,shade);
    for(const x of [1.95,3.43]){
      const normal=[f.a,0,f.c].map(v=>x<2?-v:v);
      quad([...bend(x,0),...bend(x,.04).reverse()],normal,metal);
    }
  }
  f.box(1.95,3.43,2.79,2.83,.88,.90,metal);
  for(const x of [1.97,3.39]){
    f.box(x-.015,x+.015,2.76,3.05,0,.033,metal);
    f.box(x-.015,x+.015,2.8,2.83,0,.86,metal);
  }
}

export function renderMlynska2104(b,builder,grid){
  const shift=b.groundShift||0;
  if(!b.mlynska2104||!match(b)||Math.abs(b.yg-shift+.14+b.surveyRidge-y(high))>1e-6)return false;
  // The section is registered in absolute heights of the old street model.
  if(shift)builder=liftedBuilder(builder,shift);
  const west=b.i===2104;
  const ring=west?[at(-.17,0),at(joint(0),0),at(joint(rear),rear),at(-.56,rear)]
    :[at(joint(0),0),at(6.7,0),at(6.7,rear),at(joint(rear),rear)];
  grid.addPolygon(ring);
  const base=-2.193,frame=j=>localFacade47({p:ring},j,builder,base);
  const quad=(p,n,col)=>builder.addQuad('plasterClean',...p,[0,0],[1,0],[1,1],[0,1],n,col);
  const end=frame(2);
  if(west){
    const x=6.7-joint(rear);
    wall(end,base,[[5.43-x,6.23-x,1.66,2.47,.16]]);
    end.box(end.L-.14,end.L-.043,-.55,3.02,0,.105,metal);
  }else wall(end,base,[[1.16,3.67,-1,2.46,.32]]);
  const front=frame(0),side=frame(west?3:1);
  front.face(0,front.L,-2,y(0)-thickness-base,0,pale);
  if(west){
    wall(side,base,[[2.25,3.24,-1,2.36,.25],[6.05,6.53,.92,1.58,.11]]);
    canopy(side);
  }else wall(side,base,[]);
  const a=y(rear)-thickness-base,c=y(0)-thickness-base;
  builder.addTri('plasterClean',side.p(0,a,0),side.p(side.L,a,0),side.p(west?side.L:0,c,0),
    [0,0],[1,0],[west?1:0,1],side.n,pale);

  // The seam follows the two parcels. Their common roof stays joined in
  // world coordinates over the 6.5 cm step between sampled ground levels.
  const path=v=>west?[joint(v),-.42+.067*v]:[6.88,joint(v)];
  const corners=[...path(high).reverse().map(u=>[u,high]),...path(low).map(u=>[u,low])];
  const pt=(i,d=0)=>{
    const [u,v]=corners[i],[x,z]=at(u,v);
    return [x,y(v)+d,z];
  };
  housePitch62(builder,b.r,undefined,pt(0),pt(1),pt(2));
  housePitch62(builder,b.r,undefined,pt(0),pt(2),pt(3));
  quad([0,1,2,3].map(i=>pt(i,-thickness)),[0,-1,0],metal);
  for(let i=0;i<4;i++){
    if(i===(west?1:3))continue;
    const j=(i+1)%4;
    quad([pt(i),pt(j),pt(j,-thickness),pt(i,-thickness)],frame(i).n,metal);
  }
  return true;
}
