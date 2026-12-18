import {Color} from 'three';
import earcut from 'earcut';
import {localFacade47} from './retail47.js';

// Cemetery, Kataster C 494/17 and 494/19 and the adjoining two
// structures. Projected sections of pass 19, checked against SRF1
// and GKÚ/NLC. The measured low blocks and raised vestibules follow
// the individual turns in the original rings. No residential bays.
// [category, original height, X, Z, eave, front rim, small cap, top]
// Heights are relative to each local game surface. Subtract the grade
// residual at the entrance, not the same offset for this whole slope.
const sites={
  5554:['house',3.9,569.3,-656.7,1.79,3.01,3.55,5.34],
  5557:['garage',2.8,551.8,-667.2,3.38,3.61,3.69,4.44],
  5558:['house',3.9,555.8,-663.8,3.39,5.95,7.69,9.37],
  5564:['garage',2.8,547.9,-669.4,3.56,3.79,3.87,4.87]
};
const plans={
  5554:[[569.3,-656.7],[564.5,-659.7],[561,-653.7],[562.3,-652.9],[561.4,-651.5],[563.5,-650.1],[564.5,-651.7],[565.7,-650.9]],
  5557:[[551.8,-667.2],[548.6,-668.8],[546.3,-665.1],[546.7,-664.8],[545.6,-663],[547.9,-661.7],[548.9,-663.5],[549.4,-663.1]],
  5558:[[555.8,-663.8],[555.4,-663.3],[553.5,-664.4],[552.7,-664.1],[551.4,-662.1],[551.6,-661.3],
    [553.5,-660.1],[553.2,-659.5],[554,-659],[553.7,-658.5],[555.9,-657.3],[556.2,-657.7],[557,-657.2],
    [557.4,-657.7],[559.2,-656.6],[560.1,-656.8],[561.3,-658.9],[561.1,-659.7],[559.2,-661],[559.5,-661.5]],
  5564:[[547.9,-669.4],[544,-671.8],[541.8,-667.9],[542.6,-667.5],[541.5,-665.6],[543.7,-664.3],[544.8,-666.1],[545.5,-665.6]]
};
const match=b=>!b.zbgis&&!b.ho?.length&&!b.airborneRoof&&!b.square&&!b.west&&
  b.p?.length===plans[b.i].length&&plans[b.i].every(([x,z],k)=>b.p[k][0]===x&&b.p[k][1]===z);
export function prepareCemetery69(models){
  for(const b of models){
    const s=sites[b.i];
    if(!s||b.c!==s[0]||b.h!==s[1]||b.rf?.m!==(s[0]==='house'?'mansard':'flat')||b.surveyRidge||!match(b))continue;
    const h=s[4],top=s[7];
    Object.assign(b,{c:'historic',w:'plasterClean',r:b.i===5558?'roofSlate':'roofBitumen',
      h,estimate:{source:'scan',h},calibrated:false,rf:{m:'flat'},surveyRidge:top,
      rise:+(top-h).toFixed(2),cemetery69:true});
  }
}
const paint=h=>new Color('#'+h).toArray();
const pale=paint('deded6'),warm=paint('cdc3b4'),stone=paint('b8b8b1');
const plinth=paint('74787b'),dark=paint('41434b'),iron=paint('656568');
const patina=paint('767e7c'),slate=paint('535e65');
const mid=(p,q,t)=>p.map((a,j)=>a+(q[j]-a)*t);
const xyz=([x,z],y)=>[x,y,z];
const uv=([x,z])=>[x/3,z/3];
const up=[0,1,0];
function cap(builder,ring,y,tint){
  const ix=earcut(ring.flat());
  for(let n=0;n<ix.length;n+=3){
    const p=ix.slice(n,n+3).map(j=>ring[j]);
    builder.addTri('plasterClean',...p.map(q=>xyz(q,y)),...p.map(uv),up,tint);
  }
}
function slope(builder,ring,low,high,t,centre,tint){
  const inner=ring.map(q=>mid(q,centre,t));
  for(let i=0;i<ring.length;i++){
    const j=(i+1)%ring.length,a=ring[i],c=ring[j],p=inner[j],q=inner[i];
    const dx=c[0]-a[0],dz=c[1]-a[1],h=high-low;
    const n=[-dz*h,dz*(p[0]-a[0])-dx*(p[1]-a[1]),dx*h],L=Math.hypot(...n);
    builder.addQuad('plasterClean',xyz(a,low),xyz(c,low),xyz(p,high),xyz(q,high),
      ...[a,c,p,q].map(uv),n.map(v=>v/L),tint);
  }
  cap(builder,inner,high,tint);
}
function wall(f,s,t,col){
  f.face(0,f.L,s,t,0,col);
  if(s<0)f.face(0,f.L,s,.36,.009,plinth);
  f.box(0,f.L,t-.16,t-.055,-.005,.074,stone);
  f.box(0,f.L,t-.055,t,-.008,.123,iron);
}
// Recessed entrance. At #5558 the shoulders curve inwards over the
// opening, leaving a deeper grille visible between the two light jambs.
function entrance(f,top,level,w,spring,rise,depth,col){
  const {face,box,L}=f,m=L*.5,l=m-w*.5,r=m+w*.5;
  face(0,l,-2,top,0,col);face(r,L,-2,top,0,col);face(l,r,-2,level,0,plinth);
  f.side(l,level,spring,-depth,0,1,stone);f.side(r,level,spring,-depth,0,-1,stone);
  f.slab(l,r,level,-depth,0,up,stone);
  const n=rise?12:1;
  for(let i=0;i<n;i++){
    const A=j=>Math.PI*j/n;
    const x=j=>m-.5*w*Math.cos(A(j)),y=j=>spring+rise*Math.sin(A(j));
    const a=x(i),b=x(i+1),s=y(i),t=y(i+1);
    const quad=(q,norm,color)=>f.builder.addQuad('plasterClean',...q,[0,0],[1,0],[1,1],[0,1],norm,color);
    quad([f.p(a,s,0),f.p(b,t,0),f.p(b,top,0),f.p(a,top,0)],f.n,col);
    const len=Math.hypot(b-a,t-s),normal=[(t-s)*f.a/len,(a-b)/len,(t-s)*f.c/len];
    quad([f.p(a,s,-depth),f.p(b,t,-depth),f.p(b,t,0),f.p(a,s,0)],normal,stone);
    quad([f.p(a,level,-depth),f.p(b,level,-depth),f.p(b,t,-depth),f.p(a,s,-depth)],f.n,dark);
    if(rise)quad([f.p(a,s,.04),f.p(b,t,.04),f.p(b,t+.14,.04),f.p(a,s+.14,.04)],f.n,pale);
  }
  for(const x of [l-.11,r+.11]){
    box(x-.094,x+.094,level,spring-.135,-.012,.094,pale);
    box(x-.132,x+.132,spring-.135,spring,-.012,.139,stone);
    box(x-.143,x+.143,level-.12,level+.16,-.024,.121,stone);
  }
  box(l-.08,r+.08,level-.115,level,-.04,.15,stone);
  box(0,L,top-.134,top,-.02,.105,stone);
  for(let j=1;j<=7;j++){
    const x=l+w*j/8;
    face(x-.012,x+.012,level+.03,spring-.03,-depth+.027,iron);
  }
  face(l,r,spring-.089,spring-.026,-depth+.035,iron);
}
// Survey points constrain the centre and height of each narrow finial.
// Fluting, inscriptions and the exact shape of the tip are unresolved.
function finial(builder,p,low,high,r){
  const at=t=>p.map((x,j)=>x+(j?Math.sin(t):Math.cos(t))*r);
  const ring=Array.from({length:8},(_,j)=>at(-j*Math.PI/4));
  const shank=low+(high-low)*.26;
  slope(builder,ring,low,shank,.33,p,stone);
  slope(builder,ring.map(q=>mid(q,p,.33)),shank,high,.77,p,patina);
}
function small(b,builder,base,s){
  const p=b.p,[,,,,low,high,capH,tip]=s,deep=b.i===5554;
  const col=b.i===5564?pale:b.i===5557?stone:warm;
  for(let i=0;i<8;i++){
    const f=localFacade47(b,i,builder,base);
    if(i===4)entrance(f,high,deep?-.19:.20,deep?1.32:1.04,deep?2.16:2.22,deep?.53:.08,deep?.38:.31,col);
    else wall(f,-2,i===3||i===5?high:low,col);
  }
  const back=localFacade47({p:[p[6],p[3]]},0,builder,base);
  wall(back,low,high,col);
  const front=p.slice(3,7),rear=[p[0],p[1],p[2],p[3],p[6],p[7]];
  cap(builder,rear,base+low,b.i===5564?stone:slate);
  const centre=mid(mid(p[4],p[5],.5),mid(p[3],p[6],.5),deep?.44:.64);
  slope(builder,front,base+high,base+capH,deep?.65:.11,centre,deep?patina:stone);
  finial(builder,centre,base+capH,base+tip,deep?.41:.29);
}
function benko(b,builder,base,s){
  const p=b.p,[,,,,low,high,capH,tip]=s;
  // Pass 19. At the ends U=0..2.8 / 7.5..10.2 the top is lower.
  // The east hipped wing is visible up to Y=6.1 before correction.
  // The symmetric western crown is partly occluded in the scan.
  for(const [a,d] of [[1,6],[13,18]]){
    const ring=p.slice(a,d+1);
    for(let i=a;i<d;i++)wall(localFacade47(b,i,builder,base),-2,low,warm);
    const c=mid(mid(ring[0],ring.at(-1),.5),mid(ring[2],ring[3],.5),.44);
    slope(builder,ring,base+low,base+4.81,.69,c,patina);
    // The high central wall continues down past the junction with
    // the lower roof on both sides. No view through the intersection.
    const side=localFacade47({p:[ring[0],ring.at(-1)]},0,builder,base);
    wall(side,low,high,pale);
  }
  for(const i of [0,6,7,8,10,11,12,18,19]){
    const f=localFacade47(b,i,builder,base);
    const limit=i===8||i===10?4.26:high;
    wall(f,-2,limit,pale);
    if(i===19)for(const u of [.17,f.L-.17])f.box(u-.08,u+.08,.31,high-.16,0,.069,stone);
  }
  // Body of the arch projects 0.56 m. The upper course steps back
  // to the long wall between vertices 8 and 11.
  const gate=localFacade47(b,9,builder,base);
  entrance(gate,4.26,.60,1.56,2.93,.53,.73,pale);
  const {L}=gate;
  for(let j=0;j<4;j++)gate.box(.17,L-.17,-.55,.60-.155*j,-.015+.238*j,.223+.238*j,stone);
  const wedge=localFacade47({p:[p[8],p[11]]},0,builder,base);
  wall(wedge,4.26,high,pale);
  cap(builder,p.slice(8,12),base+4.26,stone);
  const midX=[556.34,-660.33];
  const cornice=[p[0],p[7],p[12],p[19]];
  // A near rectangular cap at raw Y 7.2, 8.9, 10.6. A second
  // low limit closes the mismatch between the central wall returns.
  const transition=[p[0],p[1],p[6],p[7],p[8],p[11],p[12],p[13],p[18],p[19]];
  cap(builder,transition,base+high,patina);
  const shell=cornice.map(q=>mid(q,midX,-.065));
  for(let i=0;i<4;i++){
    const f=localFacade47({p:shell},i,builder,base);
    f.box(0,f.L,high-.095,high+.028,-.36,0,stone);
  }
  slope(builder,shell,base+high+.028,base+capH,.47,midX,slate);
  finial(builder,midX,base+capH,base+tip,.32);
}
export function renderCemetery69(b,builder,base,grid){
  const s=sites[b.i];
  if(!s||b.rf?.m!=='flat'||!b.cemetery69||!match(b)||b.c!=='historic'||b.h!==s[4]||b.surveyRidge!==s[7])return false;
  grid.addPolygon(b.p);
  if(b.i===5558){
    benko(b,builder,base,s);
    const f=localFacade47(b,9,builder,base);
    grid.addPolygon([f.at(.17,0),f.at(.17,.937),f.at(f.L-.17,.937),f.at(f.L-.17,0)]);
  }else small(b,builder,base,s);
  return true;
}
