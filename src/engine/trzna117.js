import {Color} from 'three';
import {layout,perforatedWall} from './facadePlan.js';
import {houseSide67,sideTrim67} from './houseSides67.js';
import {localFacade47} from './retail47.js';
import {housePitch62} from './houseSections.js';

// Tržná 980/5. Frame 1776946628.394189 sees the near gable and both
// stairs. Frame 1776946621.398543 supplies the 12 surveyed side windows.
// The tall roof runs parallel to the two lower, separate end sections.
const footprint=[[267.6,452.9],[261.5,449.5],[258.8,454.3],[260.8,455.4],
  [254.5,466.7],[252.5,465.6],[250.3,469.6],[256.4,473],[257.7,470.7],
  [261.9,473],[270.1,458.2],[266,455.9]];
const rgb=hex=>new Color('#'+hex).toArray();
const stone=rgb('cbb9aa'),baseTone=rgb('ad988d'),shade=rgb('827366');
const frame=rgb('ece5dc'),steel=rgb('545856'),oak=rgb('8d532e'),dark=rgb('50413a');
const landing=rgb('a49689'),fascia=rgb('4e575e'),glass=rgb('8d7f72');
const spans={
  1:[[1.73,2.1,2.92,3.35]],
  5:[[2.91,2.1,4.14,3.33]],
  6:[[.61,1.16,1.55,3.24,'door'],[2.54,2.9,3.03,3.43],[4.15,2.9,4.64,3.43],[5.69,1.16,6.81,3.26,'oak']],
  9:[[1.55,4.93,3.06,6.14],[5.26,4.93,7.17,6.14],[9.32,4.93,11.06,6.14],[13.46,4.93,14.95,6.14]],
};
function cut(f,{l,b:s,r,t,kind},original){
  const door=kind==='door'||kind==='oak',trim=door?dark:frame,d=door?-.21:-.16;
  f.side(l,s,t,d,0,1,shade);f.side(r,s,t,d,0,-1,shade);
  f.slab(l,r,s,d,0,[0,1,0],frame);f.slab(l,r,t,d,0,[0,-1,0],shade);
  if(kind==='oak'){
    f.face(l,r,s,t,d,oak);
    for(let i=1;i<7;i++){
      const u=l+(r-l)*i/7;
      f.face(u-.006,u+.006,s,t,d+.009,dark);
    }
    for(const y of [s+.18,t-.23])f.box(l+.065,r-.065,y,y+.09,d,d+.035,oak);
  }else{
    f.face(l,r,s,t,d,undefined,'winGlassModern');
    if(door){
      f.face(l,r,s,s+.35,d+.006,steel);
      f.box(r-.27,r-.21,s+.35,t,d,d+.08,steel);
    }
  }
  for(const x of [l,r-.044])f.face(x,x+.044,s,t,d+.046,trim);
  for(const y of [s,t-.044])f.face(l,r,y,y+.044,d+.048,trim);
  if(door)f.box(r-.17,r-.08,s+.94,s+.99,d+.03,d+.16,steel);
  if(original)return;
  if(!door&&r-l>1.02){
    const u=(l+r)/2;
    f.box(u-.03,u+.03,s+.015,t-.015,d,.007,frame);
  }
  if(!door)f.box(l-.05,r+.05,s-.05,s,.001,.12,frame);
}
function stair(f,centre,dem,base,grid,round){
  const l=centre-.73,r=centre+.73,top=1.16,deck=.83;
  const count=8,end=2.57,run=(end-deck)/(count-1);
  const ground=dem.surfaceAt(...f.at(centre,end))-base;
  const rise=(top-ground)/count;
  f.box(l,r,-.65,top,0,deck,landing);
  for(let j=1;j<count;j++){
    const d=deck+(j-1)*run,y=top-j*rise;
    f.box(l,r,-.65,y,d,d+run,baseTone);
    f.box(l-.022,r+.022,y-.055,y,d-.005,d+run+.018,landing);
  }
  grid.addPolygon([f.at(l,0),f.at(l,end),f.at(r,end),f.at(r,0)]);
  for(const u of [l+.035,r-.035]){
    f.box(u-.022,u+.022,top+.84,top+.89,0,deck,steel);
    for(const j of [0,3,7]){
      const d=deck+j*run-.045,y=top-j*rise;
      f.box(u-.023,u+.023,y-.11,y+.877,d-.023,d+.023,steel);
    }
    const a=top+.89,b=ground+rise+.89;
    for(const sign of [-1,1]){
      const x=u+sign*.025;
      const p=[f.p(x,a,deck),f.p(x,b,end),f.p(x,b-.05,end),f.p(x,a-.05,deck)];
      f.builder.addQuad('plasterClean',...p,[0,0],[1,0],[1,1],[0,1],[sign*f.a,0,sign*f.c],steel,true);
    }
    for(const dy of [0,-.05]){
      const p=[f.p(u-.025,a+dy,deck),f.p(u+.025,a+dy,deck),f.p(u+.025,b+dy,end),f.p(u-.025,b+dy,end)];
      f.builder.addQuad('plasterClean',...p,[0,0],[1,0],[1,1],[0,1],[0,1,0],steel,true);
    }
  }
  // The left cover curves across the door. On the right the cover
  // slopes down away from the masonry. Both project about 1.15 m.
  const height=(t,d)=>round?3.53+.15*(1-t*t):3.71-.21*d;
  const point=(t,d,dy=0)=>f.p(centre+.87*t,height(t,d)+dy,d);
  const segments=round?8:1;
  for(let i=0;i<segments;i++){
    const x=2*i/segments-1,y=x+2/segments;
    const points=[point(x,0),point(y,0),point(y,1.15),point(x,1.15)];
    f.builder.addQuad('plasterClean',...points,[0,0],[1,0],[1,1],[0,1],[0,1,0],glass,true);
    f.builder.addQuad('anthraciteMetal',points[3],points[2],point(y,1.15,-.045),point(x,1.15,-.045),
      [0,0],[1,0],[1,1],[0,1],f.n,undefined,true);
  }
  for(const u of [l,r]){
    f.box(u-.022,u+.022,top-rise-.05,height(.73/.87,1.03),1.01,1.055,steel);
  }
}
const low={x:(8.6-4.13)/(.61+.615),height:u=>Math.min(4.13+.61*u,8.6-.615*u)};
const high={x:(14.47-5.58)/(.622+.627),height:u=>Math.min(5.58+.622*u,14.47-.627*u)};
function matches(b){
  return b.i===2723&&b.c==='house'&&!b.west&&!b.zbgis&&!b.ho?.length&&b.h===6.74&&
    b.p.length===footprint.length&&b.p.every(([x,z],i)=>Math.hypot(x-footprint[i][0],z-footprint[i][1])<.002)&&
    !Object.keys(b.sectionWindows??{}).some(e=>e!=='3')&&!Object.keys(b.homeDoors??{}).length;
}
export function prepareTrzna117(models){
  for(const b of models)if(matches(b)&&houseSide67(b,3,12.94,()=>0)){
    b.surveyRidge=high.height(high.x);
    b.rise=b.surveyRidge-b.h;
  }
}
export function renderTrzna117(b,builder,base,dem,grid,roofKey,roofRgb){
  if(!matches(b))return false;
  const front=localFacade47(b,6,builder,base),side=localFacade47(b,3,builder,base);
  const original=houseSide67(b,3,side.L,s=>dem.surfaceAt(...side.at(s,0))-base);
  if(!original)return false;
  // u runs along the near gable, v into the house.
  const pt=(u,v,h)=>front.p(u,h,-v);
  const local=b.p.map(([x,z])=>[(x-front.x)*front.a+(z-front.z)*front.c,
    (x-front.x)*front.c-(z-front.z)*front.a]);
  const normal=(a,b)=>[a*front.a+b*front.c,0,a*front.c-b*front.a];
  function cheek(start,end,bottom,profile,colour){
    const [u,v]=start,du=end[0]-u,dv=end[1]-v,L=Math.hypot(du,dv);
    const n=normal(dv/L,-du/L),cuts=[0,1];
    if((u-profile.x)*(end[0]-profile.x)<0)cuts.splice(1,0,(profile.x-u)/du);
    for(let i=1;i<cuts.length;i++){
      const l=cuts[i-1],r=cuts[i],h=profile.height(u+du*l),k=profile.height(u+du*r);
      const at=(t,y)=>pt(u+du*t,v+dv*t,y);
      builder.addQuad('plasterClean',at(l,bottom),at(r,bottom),at(r,k),at(l,h),
        [0,0],[L*(r-l)/4,0],[L*(r-l)/4,(k-bottom)/4],[0,(h-bottom)/4],n,colour);
    }
  }
  for(const i of b.p.keys()){
    const f=localFacade47(b,i,builder,base),tall=i===3||i===8||i===9||i===10;
    const colour=i===3?original.tint:tall?rgb('b4a798'):stone;
    const head=tall?b.h:4.02;
    const openings=i===3?original.windows:(spans[i]??[]).map(([l,s,r,t,kind='window'])=>({l,b:s,r,t,kind}));
    if(i===9){
      // The ground floor on the far side is occluded. Retain the prior
      // approximate lower row, separate from the measured upper windows.
      const existing=layout(b,i,f.L,s=>dem.surfaceAt(...f.at(s,0))-base,false,false);
      openings.push(...existing.filter(q=>q.b<3.6&&q.t<4.8));
    }
    perforatedWall(builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,-2.5,head,openings,colour);
    for(const bay of openings)cut(f,bay,i===3);
    if(i===3)sideTrim67(b,i,builder,base,original);
    else f.face(0,f.L,-.75,i===6?.92:.72,.012,baseTone);
    cheek(local[i],local[(i+1)%local.length],head,tall?high:low,colour);
  }
  // The meter box lies between the left door and the first high light.
  front.box(1.71,2.1,2.10,2.57,.008,.147,shade);
  front.face(1.74,2.07,2.14,2.54,.15,steel);
  stair(front,1.08,dem,base,grid,true);
  stair(front,6.12,dem,base,grid,false);
  // Close the four exposed faces at the junctions. Extend each into
  // the lower building behind its pitched roof to keep seams closed.
  const joint=(i,j)=>{
    const a=local[i],b=local[(i+1)%local.length],c=local[j],d=local[(j+1)%local.length];
    const x=b[0]-a[0],y=b[1]-a[1],u=d[0]-c[0],v=d[1]-c[1];
    const t=((c[0]-a[0])*v-(c[1]-a[1])*u)/(x*v-y*u);
    return [a[0]+x*t,a[1]+y*t];
  };
  const south=joint(3,8),north=joint(3,10),sand=rgb('b4a798');
  cheek(local[4],south,4,high,original.tint);
  cheek(south,local[8],4,high,sand);
  cheek(local[11],north,4,high,sand);
  cheek(north,local[3],4,high,original.tint);
  function gable(shape,l,r,v,w){
    const peak=shape.x;
    const point=(u,d,y=0)=>pt(u,d,shape.height(u)+y);
    const fasciaStrip=(a,b,c,d,n)=>builder.addQuad('plasterClean',a,b,c,d,
      [0,0],[1,0],[1,1],[0,1],n,fascia,true);
    for(const [a,b]of [[l,peak],[peak,r]]){
      const A=point(a,v),B=point(b,v),C=point(b,w),D=point(a,w);
      housePitch62(builder,roofKey,roofRgb,A,B,C);
      housePitch62(builder,roofKey,roofRgb,A,C,D);
      fasciaStrip(point(a,v,-.11),point(b,v,-.11),B,A,front.n);
      fasciaStrip(D,C,point(b,w,-.11),point(a,w,-.11),normal(0,1));
      fasciaStrip(point(a,v,-.11),point(a,w,-.11),point(b,w,-.11),point(b,v,-.11),[0,-1,0]);
    }
    for(const x of [l,r])fasciaStrip(point(x,v,-.11),point(x,w,-.11),point(x,w),point(x,v),normal(x===l?-1:1,0));
  }
  gable(high,1.89,12.18,2.38,19.86);
  gable(low,-.37,7.36,-.31,4.87);
  gable(low,-.37,7.36,17.22,23.36);
  // Four rectangular clusters above the ridge and west pitch. The
  // cap lip and colour are estimates at the scan spacing.
  for(const [u,v,w,d,h]of [[5.37,8.22,.84,.64,10.58],[5.34,13.63,.84,.64,10.58],
                           [7.17,6.73,.54,.84,10.97],[7.17,15.10,.54,.84,10.77]]){
    const box=(y,t,lip,c)=>front.box(u-w/2-lip,u+w/2+lip,y,t,-v-d/2-lip,-v+d/2+lip,c);
    box(high.height(u)-.48,h-.12,0,shade);
    box(h-.12,h,.063,fascia);
  }
  return true;
}
