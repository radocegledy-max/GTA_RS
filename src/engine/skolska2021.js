import {Color} from 'three';
import {housePitch62} from './houseSections.js';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// Školská 2A / 4 and Mlynská 1. Continuous frontage across survey
// edges 2 and 3. SRF1 places the wall 42 cm behind the footprint and
// the two red stairs 31 cm forward of the wall. The upper roof returns
// agree between both sides. Other passes are offset by up to 1.18 m.
// Rear: 1776946907.920215, 1776946909.719094. End: 1778490557.317027.
// Ortofotomozaika SR © GKÚ Bratislava, NLC confirms the hip and rooflights.
// No street-facing panorama. Keep the two entrance recesses plain.
const rgb=c=>new Color('#'+c).toArray();
const pale=rgb('e5cec5'),red=rgb('af5e50'),stone=rgb('ada197'),rim=rgb('eee8db');
const glass=rgb('4e566b'),metal=rgb('625e61'),dark=rgb('413a3b'),trim=rgb('cfcbc6');
const first=-7.26,last=22.38,rear=-9.29,front=-.42,step=-.11,eave=6.47,top=10.26;
const ridges=[.47,14.53],radius=1.77;
const matches=b=>b?.i===2021&&b.c==='commercial'&&!b.airborneRoof&&!b.zbgis&&!b.ho?.length&&
  JSON.stringify(b.p)==='[[187.9,331],[210.9,347.6],[216.6,339.7],[210.7,335.5],[192.6,322.3],[186.8,330.3]]';

export function prepareSkolska2021(models){
  const b=models.find(q=>q.i===2021);
  if(!matches(b))return;
  b.h=eave;b.rise=3.79;b.surveyRidge=top;b.rf={m:'hip'};
  b.r='roofTerra';b.x='#e5cec5';b.w='plasterClean';
  b.estimate={source:'scan',h:eave};b.calibrated=false;b.skolska2021=true;
}

export function skolskaRing2021(b){
  if(!matches(b)||!b.skolska2021||b.h!==eave)return b.p;
  const {at}=localFacade47(b,3);
  const bay=x=>[at(x-radius,front),at(x-radius,step),at(x-.64,step),at(x-.64,-.32),
    at(x+.64,-.32),at(x+.64,step),at(x+radius,step),at(x+radius,front)];
  return [at(first,front),...ridges.flatMap(bay),at(last,front),at(last,rear),at(first,rear)];
}

function openings(f,base,lo,hi,paint,cells){
  const cuts=cells.map(([x,w,b,t,d])=>({l:x-w/2,r:x+w/2,b,t,d}));
  perforatedWall(f.builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,lo,hi,cuts,paint);
  for(const {l,r,b,t,d} of cuts){
    f.side(l,b,t,-d,0,1,stone);f.side(r,b,t,-d,0,-1,stone);
    f.slab(l,r,t,-d,0,[0,-1,0],stone);
    f.face(l,r,b,t,-d,b<0?dark:glass,b<0?'plasterClean':'winGlassModern');
    const w=b<0?.075:.053;
    for(const x of [l,r-w])f.box(x,x+w,b,t,-d,-d+.031,b<0?metal:rim);
    for(const y of [b,t-w])f.box(l,r,y,y+w,-d,-d+.031,b<0?metal:rim);
    if(b>0){
      f.box(l-.03,r+.03,b-.043,b,-d,.065,trim);
      const n=r-l>2?3:r-l>1.16?2:1;
      for(let j=1;j<n;j++){
        const x=l+j*(r-l)/n;
        f.box(x-.027,x+.027,b,t,-d,-d+.037,rim);
      }
    }
  }
}

function elevations(f,base){
  const segment=(a,b,d)=>localFacade47({p:[f.at(a,d),f.at(b,d)]},0,f.builder,base);
  for(const [l,r,axes] of [
    [first,ridges[0]-radius,[[-3.79,2.18,.41,.33]]],
    [ridges[0]+radius,ridges[1]-radius,[[4.81,2.16,.29,.41],[10.34,2.10,.30,.43]]],
    [ridges[1]+radius,last,[[18.95,2.07,.28,.34]]]
  ]){
    const g=segment(l,r,front);
    openings(g,base,-2,eave,pale,axes.flatMap(([x,w,d,e])=>[
      [x-l,w,1.05,2.87,d],[x-l,w,4.14,5.88,e]
    ]));
    g.face(0,g.L,-1.7,.45,.008,stone);
    g.slab(0,g.L,eave-.02,0,-front,[0,-1,0],trim);
  }
  for(const x of ridges){
    const g=segment(x-radius,x+radius,step);
    openings(g,base,-2,eave,red,[[radius,1.28,-.48,2.48,.21],[radius,1.22,3.04,3.98,.25],[radius,1.22,5.13,6.18,.23]]);
    g.side(0,-2,eave,front-step,0,-1,red);
    g.side(g.L,-2,eave,front-step,0,1,red);
    g.slab(0,g.L,eave-.02,0,-step,[0,-1,0],trim);
    const l=radius-1.03,r=radius+1.03;
    const lip=[g.p(l,3.13,0),g.p(r,3.13,0),g.p(r,2.54,1.66),g.p(l,2.54,1.66)];
    const low=lip.map(([a,b,c])=>[a,b-.087,c]);
    const n=[-g.c*.59,1.66,g.a*.59].map(q=>q/Math.hypot(.59,1.66));
    const quad=(pts,normal)=>g.builder.addQuad('plasterClean',...pts,[0,0],[1,0],[1,1],[0,1],normal,trim);
    quad(lip,n);quad(low,n.map(q=>-q));
    quad([low[0],low[3],lip[3],lip[0]],[-g.a,0,-g.c]);
    quad([low[1],low[2],lip[2],lip[1]],[g.a,0,g.c]);
    g.box(l,r,2.41,2.56,1.62,1.72,metal);
  }
  // The repeated upper stair lights are visible in the street scan.
  // On the far side the two little pairs and the left vertical pair are
  // resolved by photographs. Only the next two high recesses have depth
  // support behind the garden building. Leave the occluded end solid.
  const g=segment(last,first,rear);
  openings(g,base,-2,eave,pale,[
    [3.12,1.01,1.14,2.44,.36],[3.12,1.01,4.18,5.58,.36],
    ...[5.85,7.17,8.96,10.31].map(u=>[u,.44,4.41,5.13,.25]),
    [13.32,.82,4.21,5.57,.29],[17.71,.75,4.29,5.52,.34]
  ]);
  g.slab(0,g.L,eave-.02,0,.47,[0,-1,0],trim);
  g.box(1.81,1.90,0,eave,0,.11,trim);
  g.box(4.23,4.31,4.10,4.16,0,.41,metal);
  for(let i=0;i<20;i++){
    const at=i=>g.p(4.27+.32*Math.cos(i*Math.PI/10),4.08+.41*Math.sin(i*Math.PI/10),.41);
    g.builder.addTri('plasterClean',g.p(4.27,4.08,.34),at(i),at(i+1),[0,0],[1,0],[0,1],g.n,stone);
  }
}

function ends(f,base){
  const end=(u,a,b)=>localFacade47({p:[f.at(u,a),f.at(u,b)]},0,f.builder,base);
  const g=end(last,front,rear);
  g.face(0,g.L,-2,eave,0,pale);
  const west=end(last,-3.42,-6.32);
  openings(west,base,eave,9.14,pale,[[1.45,.92,7.36,8.54,.23]]);
  const east=end(first,rear,front);
  east.face(0,east.L,-2,eave,0,pale);
  const close=(u,n,a,c,t)=>f.builder.addTri('plasterClean',f.p(u,eave,a),f.p(u,eave,c),f.p(u,t,c),
    [0,0],[1,0],[1,1],n,pale);
  close(last,g.n,0,-3.42,9.14);
  close(last,g.n,-9.74,-6.32,9.14);
  close(first,east.n,0,-4.87,top);
  close(first,east.n,-9.74,-4.87,top);
}

function roof(f,key,tint){
  const frontRidge=[first,-4.87,top],backRidge=[20.94,-4.87,top];
  const hip1=[last,-3.42,9.14],hip2=[last,-6.32,9.14];
  const xyz=([u,v,h])=>f.p(u,h,v);
  const tri=(a,b,c)=>housePitch62(f.builder,key,tint,xyz(a),xyz(b),xyz(c));
  for(const [d,hip] of [[0,hip1],[-9.74,hip2]]){
    const a=[first,d,eave],b=[last,d,eave];
    tri(a,b,hip);tri(a,hip,backRidge);tri(a,backRidge,frontRidge);
  }
  tri(hip1,hip2,backRidge);
  for(const x of ridges){
    const a=[x-radius,0,eave],b=[x+radius,0,eave],m=[x,-1.76,9.19],n=[x,-3.50,9.19];
    tri(a,b,m);tri(a,m,n);tri(b,m,n);
  }
  const slope=(top-eave)/4.87;
  function light(u,v){
    for(const [w,d,y,col] of [[.42,.51,.055,metal],[.35,.44,.073,glass]]){
      const p=(a,b)=>f.p(a,top-slope*Math.abs(b+4.87)+y,b);
      const n=v>-4.87?1:-1;
      f.builder.addQuad('plasterClean',p(u-w,v-d),p(u+w,v-d),p(u+w,v+d),p(u-w,v+d),
        [0,0],[1,0],[1,1],[0,1],[-n*f.c*slope,1,n*f.a*slope].map(q=>q/Math.hypot(slope,1)),col);
    }
  }
  for(const x of [-5.20,-3.32,3.40,5.23,9.14,11.02,18.75,20.72])light(x,-2.81);
  for(const x of [-4.3,4.38,10.07,18.60])light(x,-7.34);
  f.box(first,last,6.30,6.48,-9.80,-9.64,trim);
  f.box(first,last,6.30,6.48,-.10,.04,trim);
  f.box(14.55,14.71,9.15,10.54,-6.06,-5.90,metal);
  f.box(.87,1.01,9.21,10.11,-5.99,-5.85,metal);
  f.box(-2.01,-.89,9.35,10.84,-5.69,-5.22,trim);
  f.box(-2.05,-.85,10.84,10.93,-5.73,-5.18,metal);
  for(const [x,h] of [[17.27,11.36],[8.83,11.39]])f.box(x-.038,x+.038,9.91,h,-5.05,-4.98,metal);
  for(const h of [10.77,11.04,11.23])f.box(17.05,17.50,h,h+.043,-5.03,-4.95,metal);
}

export function renderSkolska2021(b,builder,base,key,tint){
  if(!matches(b)||!b.skolska2021||b.h!==eave)return false;
  const f=localFacade47(b,3,builder,base);
  elevations(f,base);
  ends(f,base);
  roof(f,key,tint);
  return true;
}
