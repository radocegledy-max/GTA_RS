import {Color} from 'three';
import {housePitch62} from './houseSections.js';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// Mlynská 6020/1C. 3160_3 + 1776946907.920215 + 1776946909.719094
// show the paired dark sash under the open gable. The lower window is
// visible on 3160_3 behind the nearer shed. The street scan resolves a
// 2.2 m setback under the gable and an almost featureless garden wall.
// The canopy and foliage in front of this elevation belong to the yard.
const rgb=c=>new Color('#'+c).toArray();
const pale=rgb('e8d8d1'),side=rgb('e4d1cb'),grey=rgb('b5ada8'),brown=rgb('553a32');
const glass=rgb('414154'),dark=rgb('3a3031'),metal=rgb('69666b'),trim=rgb('eeeae5');
const W=16.96,D=7.12,eave=9.74,crest=12.88;
const match=b=>b?.i===3160&&b.c==='house'&&!b.airborneRoof&&!b.zbgis&&!b.ho?.length&&
  JSON.stringify(b.p)==='[[181.9,347.4],[195.8,356.6],[199.7,350.7],[185.7,341.5]]';
const active=b=>match(b)&&b.mlynska3160&&b.h===eave&&b.surveyRidge===crest;

// The SRF1 normals turn 0.023 radians from the parcel edge. Retain the
// survey polygon for the editor and align only the solid and visible shell.
const frame=(builder,base)=>localFacade47({p:[[200.024015,350.206934],[185.640031,341.221245]]},0,builder,base);

export function prepareMlynska3160(models){
  const b=models.find(q=>q.i===3160);
  if(!match(b))return;
  b.h=eave;b.rise=3.14;b.surveyRidge=crest;b.r='roofTerra';
  b.rf={m:'gable'};b.w='plasterClean';b.x='#e8d8d1';
  b.estimate={source:'scan',h:eave};b.calibrated=false;b.mlynska3160=true;
}
export function mlynskaRing3160(b){
  if(!active(b))return b.p;
  const {at}=frame();
  return [at(0,0),at(7.25,0),at(7.25,-.48),at(8.27,-.48),at(8.27,0),
    at(W,0),at(W,-D),at(0,-D)];
}
function facade(f,base,cells,color){
  const cuts=cells.map(([x,w,b,t,d])=>({l:x-w/2,r:x+w/2,b,t,d}));
  perforatedWall(f.builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,-2,eave,cuts,color);
  for(const {l,r,b,t,d} of cuts){
    f.side(l,b,t,-d,0,1,grey);f.side(r,b,t,-d,0,-1,grey);
    f.slab(l,r,t,-d,0,[0,-1,0],grey);
    f.face(l,r,b,t,-d,b<0?dark:glass,b<0?'plasterClean':'winGlassModern');
    for(const x of [l,r-.055])f.box(x,x+.055,b,t,-d,-d+.031,dark);
    if(b>0){
      f.box(l-.036,r+.036,b-.034,b,-d,.063,metal);
      if(r-l>1)f.box((r+l)/2-.036,(r+l)/2+.036,b,t,-d,-d+.032,dark);
    }
    for(const y of [b,t-.048])f.box(l,r,y,y+.048,-d,-d+.034,dark);
  }
}

function walls(f,base){
  // The central vertical reveal is visible from the west only. Its
  // returns continue 1.1 m inwards but only the doorway can be traced
  // across the bay. Avoid mirrored balconies on the hidden half.
  const cells=[[7.76,1.02,-.58,2.38,.48],[7.43,.34,2.89,5.42,.51],[7.43,.34,5.82,8.32,.51]];
  for(const y of [.91,3.83,6.76]){
    cells.push([2.35,.96,y,y+1.49,.25],[14.04,1.29,y,y+1.49,.27]);
  }
  facade(f,base,cells,pale);
  const end=(a,b)=>localFacade47({p:[a,b]},0,f.builder,base);
  const west=end(f.at(W,0),f.at(W,-D));
  facade(west,base,[[4.94,1.34,3.76,5.27,.28],[4.94,1.34,6.74,8.27,.29]],side);
  const rear=end(f.at(W,-D),f.at(0,-D));
  rear.face(0,rear.L,-2,eave,0,pale);
  const east=end(f.at(0,-D),f.at(0,0));
  east.face(0,east.L,-2,eave,0,side);
  // Attic open to the west above a low return. The gable at the far
  // end is occluded, so only its closing plane is modelled.
  const foot=crest-.17-3.14/4.08*D/2;
  const peak=(g,d,color)=>f.builder.addTri('plasterClean',g.p(0,foot,d),g.p(D,foot,d),
    g.p(D/2,crest-.17,d),[0,0],[1,0],[.5,1],g.n,color);
  west.face(0,D,eave-.01,foot,-2.21,dark);
  east.face(0,D,eave,foot,0,side);
  peak(west,-2.21,dark);
  peak(east,0,side);
  west.slab(0,D,eave-.01,-2.21,0,[0,1,0],grey);
  west.box(0,D,9.58,9.76,0,.043,trim);
  for(const g of [f,rear]){
    g.face(0,g.L,eave,foot,0,brown);
    g.box(0,g.L,9.61,9.76,0,.57,brown);
    g.box(0,g.L,9.64,9.79,.52,.63,metal);
  }
}

function roof(f,key,tint){
  const slope=(crest-eave)/4.08,peak=(v)=>crest-slope*Math.abs(v+D/2);
  const pt=(u,v,d=0)=>f.p(u,peak(v)+d,v);
  const x0=-.39,x1=W+.61;
  const quad=(p,n,col)=>f.builder.addQuad('plasterClean',...p,[0,0],[1,0],[1,1],[0,1],n,col);
  for(const dir of [-1,1]){
    const v=-D/2+dir*4.08,r=-D/2;
    const a=pt(x0,r),b=pt(x1,r),c=pt(x1,v),d=pt(x0,v);
    housePitch62(f.builder,key,tint,a,b,c);
    housePitch62(f.builder,key,tint,c,d,a);
    const n=[-dir*f.c*slope,1,dir*f.a*slope].map(q=>q/Math.hypot(slope,1));
    const under=-.17;
    quad([pt(x0,r,under),pt(x1,r,under),pt(x1,v,under),pt(x0,v,under)],n.map(q=>-q),brown);
    for(const u of [x0,x1]){
      const normal=u===x0?[-f.a,0,-f.c]:[f.a,0,f.c];
      quad([pt(u,r),pt(u,v),pt(u,v,under),pt(u,r,under)],normal,brown);
    }
    quad([pt(x0,v),pt(x1,v),pt(x1,v,under),pt(x0,v,under)],f.n.map(q=>dir*q),brown);
    // Two rows of five independent rooflights in Ortofotomozaika SR
    // © GKÚ Bratislava, NLC. Their stations differ from the window grid.
    for(const x of [1.99,5.53,8.29,11.15,13.15]){
      const y=r+dir*2.60;
      for(const [w,d,h,col] of [[.42,.48,.044,metal],[.35,.42,.063,glass]])
        quad([pt(x-w,y-d,h),pt(x+w,y-d,h),pt(x+w,y+d,h),pt(x-w,y+d,h)],n,col);
    }
  }
}

export function renderMlynska3160(b,builder,base,key,tint){
  if(!active(b))return false;
  const f=frame(builder,base);
  walls(f,base);
  roof(f,key,tint);
  return true;
}
