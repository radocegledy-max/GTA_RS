import {Color} from 'three';
import {housePitch62} from './houseSections.js';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// ATHENA and SFOS. 1776946919.013311, 1778490998.542449 (street),
// 1778490965.363095 (whole courtyard), 1778490870.721977 and
// 1778490877.517749 (arches), 1778490953.270608 (lower gable).
// See scripts/sfos3131_check.py for the repeated ground and roof
// levels. Use the lower ground trace, consistent with the city DEM.
const rgb=hex=>new Color('#'+hex).toArray();
const pale=rgb('ebe7df'),grey=rgb('646164'),metal=rgb('24262c'),trim=rgb('ddd9d2');
const mainRoof=rgb('dedfdf'),wingRoof=rgb('676a70');
const up=[0,1,0],down=[0,-1,0];
const matches=b=>b?.i===3131&&b.c==='commercial'&&!b.airborneRoof&&!b.zbgis&&!b.ho?.length&&
  !b.square&&!b.squareRoof&&!b.west&&
  JSON.stringify(b.p)==='[[181.4,421.2],[192.2,402.3],[163,385.7],[158.3,393.9],[177.5,404.9],[171.4,415.5]]';
const main=6.72,crest=6.95,wing=4.82,ridge=5.39;
const upper=[6.39,11.12,15.87,20.45],arc=[1.53,4.52,7.44,10.36];
export function prepareSfos3131(models){
  const b=models.find(q=>q.i===3131);
  if(!matches(b))return;
  b.h=main;b.surveyRidge=crest;b.rise=crest-main;
  b.w='plasterClean';b.x='#ebe7df';b.rf={m:'flat'};b.r='roofFlatWhite';
  b.calibrated=false;b.estimate={source:'scan',h:b.h};b.sfos3131=true;
}
function openings(i,ground){
  const bay=(x,w,b,t,d,rail,kind)=>({l:x-w/2,r:x+w/2,b,t,d,rail,kind});
  if(i===2)return [bay(4.39,1.18,ground(4.39),2.02,.16,null,'whiteDoor')];
  if(i===3)return [
    bay(1.63,.88,2.7,3.32,.16),
    ...upper.map(x=>bay(x,1.76,3.66,5.62,.16,4.99,'double')),
    ...upper.filter((_,k)=>k!==1).map(x=>bay(x,1.76,.31,2.27,.28,1.70,'double')),
    bay(11.12,1.52,ground(11.12),1.66,.53,null,'door')
  ];
  if(i===4)return [
    ...arc.map((x,k)=>bay(x,1.56,k===2?2.08:.53,3.83,.34,k===2?null:1.75,'arch')),
    bay(7.44,1.55,ground(7.44),1.65,.55,null,'door')
  ];
  return [2.34,8.91].map(x=>bay(x,1.54,-.04,3.92,.17,1.94));
}
function curvedHead(f,l,r,t,d){
  // Segmental-arch soffit, with a matching recessed black frame.
  const h=k=>t-.018-.15*((k-5)/5)**2;
  for(let k=0;k<10;k++){
    const a=l+(r-l)*k/10,b=l+(r-l)*(k+1)/10;
    const quad=(p,q,s,z,n,col)=>f.builder.addQuad('plasterClean',p,q,s,z,[0,0],[1,0],[1,1],[0,1],n,col);
    quad(f.p(a,h(k),0),f.p(b,h(k+1),0),f.p(b,t,0),f.p(a,t,0),f.n,pale);
    quad(f.p(a,h(k),0),f.p(b,h(k+1),0),f.p(b,h(k+1),-d),f.p(a,h(k),-d),down,trim);
    quad(f.p(a,h(k)-.09,-d+.023),f.p(b,h(k+1)-.09,-d+.023),
      f.p(b,h(k+1),-d+.023),f.p(a,h(k),-d+.023),f.n,metal);
  }
}
function opening(f,{l,r,b,t,d,rail,kind}){
  const x=(l+r)/2;
  f.side(l,b,t,-d,0,1,trim);f.side(r,b,t,-d,0,-1,trim);
  f.slab(l,r,t,-d,0,down,trim);f.slab(l,r,b,-d,0,up,trim);
  if(kind==='whiteDoor'){
    f.face(l,r,b,t,-d,trim);
    for(const a of [l+.11,x+.034])f.face(a,a+.44,.9,t-.13,.012-d,undefined,'winGlassModern');
    f.box(x-.04,x+.02,2.25,2.36,0,.12,trim);
    return;
  }
  f.face(l,r,b,t,-d,metal);
  if(kind==='door'){
    f.face(l+.07,r-.07,b+.08,t-.08,.012-d,undefined,'shopGlass');
    return;
  }
  if(kind==='arch')curvedHead(f,l,r,t,d);
  const pane=(a,z,s,h)=>f.face(a,z,s,h,.012-d,undefined,'winGlassModern');
  if(rail)pane(l+.067,r-.067,rail+.049,t-.09);
  const top=rail?rail-.049:t-.09;
  if(kind==='double'){
    pane(l+.067,x-.048,b+.08,top);
    pane(x+.048,r-.067,b+.08,top);
  }else pane(l+.067,r-.067,b+.08,top);
  if(kind==='arch'?b<1:b>0)
    f.box(l-.055,r+.055,b-.11,b,-d,.09,trim);
}
export function renderSfosFace3131(b,i,builder,base,dem){
  if(!b.sfos3131||b.h!==main||!matches(b)||i<2||i>5||b.f[i]&1)return false;
  const f=localFacade47(b,i,builder,base),{box,face,L}=f;
  const bays=openings(i,x=>dem.surfaceAt(...f.at(x,0))-base-.025),top=i<4?main:wing;
  perforatedWall(builder,[f.x,f.z],[f.a,f.c],f.n,L,base,-3,top,bays,pale);
  for(const q of bays)opening(f,q);
  if(i<4){
    const q=bays.find(q=>q.kind==='whiteDoor'||q.kind==='door'),t=i===2?.37:-.02;
    face(0,q.l,-2,t,.008,grey);face(q.r,L,-2,t,.008,grey);
    if(i===2){
      box(2.82,5.96,4.95,5.91,-.01,.185,metal);
      for(const u of [1.01,8.48])box(u-.025,u+.025,-1,6.49,0,.068,grey);
    }else{
      box(0,L,6.28,6.34,0,.082,trim);
      box(0,L,6.55,6.72,-.01,.136,metal);
      for(const u of [.55,21.56])box(u-.054,u+.054,-1,6.61,0,.137,metal);
      box(11.02,11.22,1.82,1.93,0,.14,trim);
    }
  }else if(i===4){
    // Separate supporting plates. Text and custom graphics live in AdStudio.
    for(const x of arc)box(x-1.10,x+1.10,3.87,4.51,-.008,.073,grey);
    box(0,L,4.57,4.82,-.006,.30,metal);
    for(const x of [3.04,5.97,8.95])box(x-.056,x+.056,2.79,2.98,0,.092,metal);
    box(6.32,8.56,1.85,1.97,-.02,1.08,metal);
    box(7.29,7.59,1.80,1.85,.29,.45,trim);
    box(5.90,6.09,.02,.56,0,.076,metal);
    box(L-.36,L-.32,-1,4.68,0,.067,grey);
  }else{
    for(const x of [4.1,7.12]){
      face(x-.32,x+.32,-.044,3.92,.014,trim);
      for(const y of [-.04,3.86])box(x-.33,x+.33,y,y+.056,.005,.054,metal);
      box(x-.056,x+.056,2.69,2.9,.012,.095,metal);
    }
  }
  return true;
}
function roof(builder,key,base,start,end,eave,high,tint,front,back){
  const p=([x,z],h)=>[x,base+h,z];
  const endPoints=([a,b])=>[p(a,eave),p([(a[0]+b[0])/2,(a[1]+b[1])/2],high),p(b,eave)];
  const A=endPoints(start),B=endPoints(end);
  for(let i=0;i<2;i++){
    housePitch62(builder,key,tint,A[i],A[i+1],B[i+1]);
    housePitch62(builder,key,tint,A[i],B[i+1],B[i]);
  }
  for(const [pts,f] of [[A,front],[B,back]]){
    if(!f)continue;
    builder.addTri('plasterClean',...pts,[0,0],[1,1],[2,0],f.n,pale);
    if(f!==front)continue;
    for(let i=0;i<2;i++){
      const l=i*f.L/2,r=l+f.L/2,a=pts[i][1]-base,b=pts[i+1][1]-base;
      const strip=(s,t,d,col)=>builder.addQuad('plasterClean',
        f.p(l,a-s,d),f.p(r,b-s,d),f.p(r,b-t,d),f.p(l,a-t,d),
        [0,0],[1,0],[1,1],[0,1],f.n,col);
      strip(.19,0,.018,metal);
      if(f.L<10)strip(.47,.42,.019,trim);
    }
  }
}
export function renderSfos3131(b,builder,base,dem,key){
  if(!b.sfos3131||b.h!==main||!matches(b))return false;
  const f=i=>localFacade47(b,i,builder,base);
  for(let i=2;i<=5;i++)renderSfosFace3131(b,i,builder,base,dem);
  // Edge 0 follows both volumes at their junction with 3130.
  const side=f(0),back=f(1),join=side.at(12.22,0);
  side.face(0,12.22,-3,wing,0,pale);
  side.face(12.22,side.L,-3,main,0,pale);
  // The courtyard is visible above Mlynská 1B in 1776946912.217539
  // and 1776946866.745840. Model only the three visible upper lights.
  // The lower opening limits remain occluded by both roofs.
  const lights=[21.61,26.61,31.58].map(x=>({l:x-.83,r:x+.83,b:4.71,t:5.72,d:.14,rail:5.15}));
  perforatedWall(builder,[back.x,back.z],[back.a,back.c],back.n,back.L,base,-3,main,lights,pale);
  for(const q of lights)opening(back,q);
  back.box(0,back.L,6.55,main,0,.12,metal);
  back.box(33.05,33.16,-1,6.56,0,.13,metal);
  const [a,c,d,e,g,h]=b.p;
  builder.addQuad('plasterClean',[g[0],base+wing,g[1]],[join[0],base+wing,join[1]],
    [join[0],base+main,join[1]],[g[0],base+main,g[1]],[0,0],[2,0],[2,1],[0,1],f(3).n,pale);
  roof(builder,key,base,[d,e],[c,join],main,crest,mainRoof,f(2),side);
  roof(builder,key,base,[h,a],[g,join],wing,ridge,wingRoof,f(5),null);
  const end=f(2);
  end.box(2.58,2.77,6.8,7.36,-.23,-.054,metal);
  end.box(2.24,2.77,7.28,7.47,-.23,-.054,metal);
  end.box(2.24,2.4,7.18,7.28,-.23,-.054,metal);
  end.box(4.69,4.75,6.9,8.94,-9.54,-9.48,grey);
  return true;
}
