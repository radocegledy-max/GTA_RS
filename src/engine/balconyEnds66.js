import sections from '../data/house-sections.json' with {type:'json'};
import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {relief,upperStrip} from './houseFronts58.js';

// Metres along the original footprint and above the wall base. The last
// two depths describe the back and the leading edge of each loggia.
// The image IDs and camera positions are in wall-reviews.json. Use the
// measured wall slice to recover the depth lost in a frontal projection.
const paint=h=>new Color('#'+h).toArray();
const chalk=paint('ede8de'),steel=paint('474242'),oak=paint('6c4233'),iron=paint('403635');
const ends={
  // Tržná 19. Board railing on a projecting sill below a shallow canopy.
  2749:{edge:0,N:8,xy:[185.3,567.3,180.9,575.3],h:3.26,peak:8.4418,
    plaster:paint('c8afa4'),trim:chalk,rim:paint('9a8478'),
    lower:[[1.4,3.34,2.13,3.46],[5.49,7.44,2.13,3.46]],
    well:[2.76,6.14,4.27,6.48,-1.19,.2]},
  // Dukelských hrdinov 16. The arched door is behind a wrought iron rail.
  2841:{edge:17,N:18,xy:[157.3,680.9,150.5,672.5],h:5.87,peak:9.5672,
    plaster:paint('e1d6be'),trim:iron,rim:paint('b9a889'),
    lower:[[3.10,5.14,2.1,3.83],[6.68,8.68,2.1,3.83]],
    well:[4.13,7.66,4.37,6.69,-.65,.32]},
  // Mládeže 30. The roof is continuous over the recessed balcony.
  2724:{edge:0,N:6,xy:[199.1,697.3,205.3,704.4],h:4.49,peak:8.91,
    plaster:paint('f6c68b'),trim:oak,rim:paint('cf8056'),
    lower:[[.77,2.62,1.58,3.05],[5.36,7.22,1.58,3.05]],
    well:[1.86,6.05,3.86,6.27,-1.23,-.16]},
  // Mlynská 13. Two separate openings behind a full-width railing.
  3074:{edge:0,N:4,xy:[83.8,509.4,78.6,518.9],h:7.2,
    plaster:paint('c3c4c6'),trim:oak,rim:paint('939298'),
    lower:[[1.65,3.55,1.47,2.8],[6.64,8.54,1.47,2.8]],
    well:[.25,10.06,3.54,5.85,-.94,-.12]}
};
function descriptor(b){
  const s=ends[b.i];
  if(!s||b.c!=='house'||b.zbgis||b.west||b.h!==s.h||b.p.length!==s.N||
     b.sectionWindows?.[s.edge]?.[3]!=='photo+SRF1')return;
  const v=b.p[s.edge].concat(b.p[(s.edge+1)%s.N]);
  if(s.xy.every((n,i)=>n===v[i]))return s;
}
export function prepareBalconyEnds66(models){
  for(const b of models){
    const s=descriptor(b);
    if(!s||!s.peak||b.balconyEnd66)continue;
    if(b.i===2724){
      if(b.rf?.m!=='mansard'||b.roof46||b.sectionEave||b.airborneRoof||
         ![[209.7,700.5],[207.5,698],[211.4,694.5],[207.4,690]].every(
           ([x,z],i)=>b.p[i+2][0]===x&&b.p[i+2][1]===z))continue;
      // The former mansard closed the balcony. The ridge crosses the
      // front and rear edges 4.12 m from the left-hand side. Follow the
      // L-shaped right wing without spanning the neighbouring yard.
      const heights=[5.15,4.49,4.49,7.22,7.26,5.15];
      const v=b.p.map((p,i)=>[...p,heights[i]]);
      for(const [a,d] of [[0,1],[5,4]])v.push([...b.p[a].map((x,i)=>x+(b.p[d][i]-x)*4.12/
        Math.hypot(b.p[d][0]-b.p[a][0],b.p[d][1]-b.p[a][1])),s.peak]);
      b.roof46={h:s.h,crest:s.peak,v,t:[[0,6,7],[0,7,5],[6,1,2],[6,2,3],[6,3,7],[7,3,4]]};
      b.rf={m:'hip',e:b.p};
      b.sectionEave=b.h;
      b.surveyRidge=s.peak;
      b.rise=s.peak-b.h;
    }else{
      const src=b.roof46??sections[b.i];
      if(src?.crest!==s.peak||b.sectionEave!==s.h)continue;
      // Keep the triangulation with its shared corners, changing only
      // the front hip. Heights at the back and the main ridge stay fixed.
      const [x,z,u,v]=s.xy,L=Math.hypot(u-x,v-z),a=(u-x)/L,c=(v-z)/L;
      const nodes=src.v.map(([X,Z,h])=>{
        const t=(X-x)*a+(Z-z)*c,d=(X-x)*c-(Z-z)*a;
        if(d>3.7||t<0||t>L)return [X,Z,h];
        const rise=b.i===2749?Math.min(5.40+.58*t,5.10+.59*(L-t),6.94+.41*d):
          Math.min(5.27+.54*t,5.40+.58*(L-t),7.83+.24*d);
        return [X,Z,Math.max(h,rise)];
      });
      b.roof46={...src,v:nodes};
    }
    b.balconyEnd66=true;
  }
}
function opening(f,q,d,out,c){
  f.side(q.l,q.b,q.t,d,out,1,c);
  f.side(q.r,q.b,q.t,d,out,-1,c);
  f.slab(q.l,q.r,q.b,d,out,[0,1,0],c);
  f.slab(q.l,q.r,q.t,d,out,[0,-1,0],c);
}
const rect=([l,r,b,t])=>({l,r,b,t});
function glazing(f,q,d,shade,col,posts=[],recess=.17){
  const {l,r,b,t}=q,v=d-recess;
  opening(f,q,v,d,shade);
  f.face(l,r,b,t,v,col);
  f.face(l+.066,r-.066,b+.067,t-.067,v+.005,undefined,'winGlassModern');
  for(const ratio of posts){
    const x=l+(r-l)*ratio;
    f.box(x-.034,x+.034,b,t,v+.006,v+.054,col);
  }
  f.box(l-.03,r+.03,b-.049,b,v+.01,d+.055,col);
}
function archedDoor(f,q,d,shade){
  const {l,r,b,t}=q;
  glazing(f,q,d,shade,iron,[.5]);
  // The door has a low segmental arch. Follow its silhouette over
  // the glass, including the return of the lintel into the recess.
  const curve=x=>t-.23*((2*x-r-l)/(r-l))**2;
  for(let j=0;j<12;j++){
    const a=l+(r-l)*j/12,c=l+(r-l)*(j+1)/12;
    const strip=(y0,y1,y2,y3,z,col)=>f.builder.addQuad('plasterClean',
      f.p(a,y0,z),f.p(c,y1,z),f.p(c,y2,z),f.p(a,y3,z),
      [0,0],[1,0],[1,1],[0,1],f.n,col);
    strip(curve(a),curve(c),t+.004,t+.004,d+.003,shade);
    strip(curve(a)-.08,curve(c)-.08,curve(c),curve(a),d+.005,iron);
  }
}
function forgedRail(f,l,r,b,d){
  const {box}=f;
  box(l,r,b+.99,b+1.04,d,d+.056,iron);
  box(l,r,b+.06,b+.098,d,d+.045,iron);
  // Short faceted spindles, each bows out below the middle rail.
  const profile=[[.08,0],[.29,.127],[.39,.14],[.62,0],[1,0]];
  for(let j=0;j<=24;j++){
    const x=l+(r-l)*j/24;
    for(let i=1;i<profile.length;i++){
      const [u,a]=profile[i-1],[v,c]=profile[i];
      const dz=(a-c)/(v-u),len=Math.hypot(1,dz);
      f.builder.addQuad('anthraciteMetal',f.p(x-.013,b+u,d+a),f.p(x+.013,b+u,d+a),
        f.p(x+.013,b+v,d+c),f.p(x-.013,b+v,d+c),[0,0],[1,0],[1,1],[0,1],
        [f.n[0]/len,dz/len,f.n[2]/len],iron);
    }
  }
  box(l,r,b+.57,b+.61,d,d+.04,iron);
}
export function renderBalconyEnd66(b,i,builder,base,walls){
  const s=descriptor(b);
  if(!s||i!==s.edge||(s.peak&&(!walls||b.roof46?.crest!==s.peak||!b.balconyEnd66)))return false;
  const f=localFacade47(b,i,builder,base),{box,L}=f;
  f.base=base;
  const {plaster,trim,rim}=s;
  const [l,r,y,t,d,e]=s.well;
  const lower=s.lower.map(rect),bay=rect(s.well),cuts=[...lower,bay];
  // At Tržná the lower windows extend 20 cm above the common eave.
  // Partition vertically first so no strip ever fills an upper opening
  // with the plaster immediately above a ground-floor window.
  const split=Math.max(b.h,...lower.map(q=>q.t));
  relief(f,cuts,0,L,-3,split,plaster,0);
  if(walls)walls[i]={tint:plaster,street:true,exposed:true,
    cutStrip:(l,r,yTop,p,q)=>{
      if(upperStrip(f,[{...bay,b:Math.max(bay.b,split)}],plaster,l,r,base+split,p,q))return true;
      if(split===b.h)return false;
      builder.addQuad('plasterClean',f.p(l,split,0),f.p(r,split,0),f.p(r,q-base,0),f.p(l,p-base,0),
        [0,0],[1,0],[1,1],[0,1],f.n,plaster);
      return true;
    }};
  for(const q of lower){
    glazing(f,q,0,rim,trim,b.i===2749?[.34,.66]:b.i===2724?[]:[b.i===3074?.64:.32],
      b.i===2749?.36:b.i===2724?.28:.17);
    if(b.i===2724){
      box(q.l-.095,q.l,q.b-.05,q.t+.1,0,.052,rim);
      box(q.r,q.r+.095,q.b-.05,q.t+.1,0,.052,rim);
      box(q.l,q.r,q.t,q.t+.1,0,.052,rim);
    }
  }
  opening(f,bay,d-.002,0,rim);
  const glazingBack=(
    b.i===2749?[[3.64,5.23,y+.035,6.01]]:
    b.i===2841?[[4.94,6.65,y+.035,6.31]]:
    b.i===2724?[[2.32,3.67,4.66,5.91],[3.75,4.56,y+.035,5.91],[4.63,5.85,4.66,5.91]]:
    [[1.87,2.69,y+.035,5.28],[2.75,3.89,4.33,5.28],[6.78,8.65,4.33,5.28]]
  ).map(rect);
  relief(f,glazingBack,l,r,y,t,rim,d);
  for(const q of glazingBack){
    if(b.i===2841)archedDoor(f,q,d,rim);
    else glazing(f,q,d,rim,trim,b.i===2749?[.5]:[]);
  }
  if(e>0){
    box(l-.07,r+.07,y-.14,y,-.008,e+.08,plaster);
    for(const a of [l,r]){
      box(a-.018,a+.018,y+.96,y+1.01,0,e+.026,steel);
      box(a-.018,a+.018,y,y+1,0,.034,steel);
    }
  }
  if(b.i===2841){
    forgedRail(f,l,r,y,e);
  }else if(b.i===2749){
    for(let j=0;j<4;j++)box(l-.28,r+.18,y+.08+.25*j,y+.17+.25*j,e,e+.048,iron);
    for(const x of [l+.08,l+.89,r-.92,r-.06])box(x-.022,x+.022,y,y+.94,e-.035,e,steel);
    box(l-.37,r+.37,t-.02,t+.11,-.014,.47,oak);
    box(l-.38,r+.38,t+.1,t+.16,0,.52,steel);
    for(const h of [1.22,2.12,3.52,4.23])box(0,L,h,h+.025,0,.019,rim);
  }else if(b.i===2724){
    for(let j=0;j<30;j++){
      const x=l+.05+(r-l-.10)*j/29;
      box(x-.011,x+.011,y,y+.94,e,e+.025,iron);
    }
    box(l,r,y+.92,y+.97,e,e+.046,iron);
    box(l,r,y+.05,y+.09,e,e+.034,iron);
    box(l-.07,r+.07,t,t+.095,0,.15,rim);
  }else{
    for(const h of [.12,.26,.4,.52,1.02])box(l,r,y+h,y+h+.044,e,e+.042,steel);
    for(let j=0;j<=5;j++){
      const x=l+.04+(r-l-.08)*j/5;
      box(x-.018,x+.018,y,y+1.05,e-.031,e+.005,steel);
    }
    box(0,L,-1.3,.36,0,.032,rim);
    box(8.76,9.23,.39,1.11,0,.04,rim);
  }
  return true;
}
