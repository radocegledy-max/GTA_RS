import {compositeFronts93,prepareSedliacka93} from './compositeFronts93.js';
import {novosadska95} from './novosadska95.js';
import {dukelReturn118,dukelBricks118} from './dukel118.js';
import {dukel96} from './dukel96.js';
import {prepareInnerYard67} from './innerYards67.js';
import {prepareGarage60,renderHouseFront60} from './houseFronts60.js';
import sections60 from '../data/house-sections60.json' with {type:'json'};
import {Color} from 'three';
import sections from '../data/house-sections58.json' with {type:'json'};
import fronts from '../data/house-openings58.json' with {type:'json'};
import originalSections from '../data/house-sections.json' with {type:'json'};
import fronts59 from '../data/house-openings59.json' with {type:'json'};
import sections59 from '../data/house-sections59.json' with {type:'json'};
import {perforatedWall} from './facadePlan.js';
import {localFacade47} from './retail47.js';

// XGRIDS panoramas and the corresponding SRF1 wall slices, measured in metres.
// Each address has its own openings, joinery, colours and exterior hardware.
// Reuse the construction details only. Do not copy openings to a neighbour.
// Roof returns show three or four hip faces. Rear hips can be extrapolated.
const eligible=b=>b.c==='house' && !b.west && !b.zbgis && !b.square;
const paint=hex=>new Color('#'+hex).toArray();
const white=paint('eae3d9'),iron=paint('57443f'),grey=paint('8b8783');

export function prepareHouseFronts58(models){
  for(const b of models){
    adjustCornice(b);
    if(b.i===1064)prepareSedliacka93(b);
    if(b.i===3207)prepareGarage60(b);
    if(b.i===5434)prepareInnerYard67(b);
    const s=sections[b.i]??sections59[b.i]??sections60[b.i];
    if(!s || !eligible(b) || b.sectionEave || b.roof46 || b.airborneRoof ||
       b.ringHeights || b.ho?.length || Math.abs(b.h-s.previous[0])>.001 ||
       b.p.length!==s.edges ||
       !b.p.every(([x,z])=>s.v.some(([u,v])=>Math.hypot(u-x,v-z)<.00002)))continue;
    if(s.h!==b.h){
      b.estimate={source:'scan',h:s.h};
      b.calibrated=false;
    }
    b.h=b.sectionEave=s.h;
    b.rf={m:'hip',e:b.p};
    b.surveyRidge=s.crest;
    b.rise=s.crest-b.h;
    b.roof46=s;
    if(b.i===2670){
      // Warm red tiles on both panoramas 1776946316.888062 and
      // 1776946332.978048. The shadowed side looks darker at street level.
      b.r='roofBrownTile';
      b.roofFinish44={key:b.r,rgb:[1.32,1.62,2.25]};
    }
  }
}

// Finish a stripe at each reveal, even at the low windows on Nová 907/8.
function stripe(f,cuts,b,t,colour){
  let x=0;
  for(const q of cuts.filter(q=>q.b<t && q.t>b).sort((a,c)=>a.l-c.l)){
    if(q.l>x)f.face(x,q.l,b,t,.009,colour);
    x=Math.max(x,q.r);
  }
  if(x<f.L)f.face(x,f.L,b,t,.009,colour);
}

function inset(f,cut,trim,rim,blind,reveal){
  const {box}=f,{l,r,b,t,posts}=cut;
  // A pair of different colours can meet at an opening. Tržná 993/6
  // has painted reveals and a deeper pane behind each street jamb.
  const [depth=.145,left,right]=reveal??[];
  const rear=-depth,first=left?paint(left):rim,last=right?paint(right):rim;
  f.side(l,b,t,rear,0,1,first);
  f.side(r,b,t,rear,0,-1,last);
  f.slab(l,r,b,rear,0,[0,1,0],first);
  f.slab(l,r,t,rear,0,[0,-1,0],first);
  box(l-.036,r+.036,b-.03,t+.03,rear-.015,rear+.005,trim);
  f.face(l+.058,r-.058,b+.058,t-.058,rear+.006,undefined,'winGlassModern');
  for(const u of posts){
    const x=l+(r-l)*u;
    box(x-.034,x+.034,b+.014,t-.012,rear+.009,rear+.053,trim);
  }
  box(l-.044,r+.044,b-.049,b,rear+.061,.078,trim);
  if(blind){
    box(l-.05,r+.05,t-.121,t+.034,-.09,.064,trim);
    for(let d=.12;d<blind;d+=.061)
      box(l+.012,r-.012,t-d-.06,t-d,-.061,-.032,trim);
  }
}

function unit(f,l,s){
  const {box}=f,r=l+.94,t=s+.59;
  box(l,r,s,t,.012,.345,white);
  box(l+.05,l+.57,s+.041,t-.04,.345,.359,grey);
  for(let i=0;i<8;i++){
    const y=s+.06+i*.062;
    box(l+.058,l+.565,y,y+.021,.358,.375,white);
  }
  for(const x of [l+.13,r-.16])box(x,x+.05,s-.062,s,0,.33,iron);
}

// The sloping upper wall is split wherever the roof triangulation intersects
// its edge. Cut *each* strip, including short ones through the middle of a
// window. The jambs, glazing and sill are then built only once per opening.
export function upperStrip(f,cuts,tint,l,r,yTop,pTop,qTop){
  if(!cuts.some(q=>q.r>l && q.l<r))return false;
  const height=x=>pTop+(qTop-pTop)*(x-l)/(r-l)-f.base;
  const fill=(a,b,s,cap)=>{
    if(b-a<.000001)return;
    const A=f.p(a,s,0),B=f.p(b,s,0),C=f.p(b,cap(b),0),D=f.p(a,cap(a),0);
    f.builder.addQuad('plasterClean',A,B,C,D,[0,0],[1,0],[1,1],[0,1],f.n,tint);
  };
  let at=l;
  const bottom=yTop-f.base;
  for(const q of cuts){
    if(q.r<=l || q.l>=r)continue;
    const x=Math.max(q.l,l),z=Math.min(q.r,r);
    fill(at,x,bottom,height);
    if(q.b>bottom+.000001)fill(x,z,bottom,()=>q.b);
    fill(x,z,q.t,height);
    at=z;
  }
  fill(at,r,bottom,height);
  return true;
}

function balcony(f){
  const {box}=f,l=2.96,r=7.24;
  box(l,r,4.35,4.53,0,.98,white);
  box(l,r,5.46,5.51,.931,.98,iron);
  box(l,r,4.58,4.626,.931,.98,iron);
  for(let j=0;j<=23;j++){
    const u=l+.03+(r-l-.06)*j/23;
    box(u-.014,u+.014,4.53,5.46,.939,.967,iron);
  }
  for(const x of [l,r-.044]){
    box(x,x+.044,5.46,5.51,0,.963,iron);
    for(let i=1;i<=5;i++)box(x,x+.037,4.53,5.46,i*.15,i*.15+.031,iron);
  }
}

// Flat or nearly flat crowns on Mládeže 930/2 and Mlynská. Preserve
// the small rise where a slope is visible behind the street cornice.
const cornices={2650:[0,5.42,0],2839:[6,4.57,.34],2032:[10,5.62,.65]};
function adjustCornice(b){
  const item=cornices[b.i];
  if(!item||!eligible(b)||b.sectionEave||b.roof46||b.airborneRoof||
      b.ringHeights||b.ho?.length||Math.abs(b.h-item[1])>.001)return;
  const [i,,rise]=item,wall=fronts59[b.i+'_'+i];
  // On reload the previous fitted eave has already been reset. A survey
  // on a different face, registered to this same cornice, remains valid.
  if(b.sectionWindows&&(b.sectionWindows[i]||b.surveyRidge!==wall.h+rise||
      !Object.values(b.sectionWindows).every(row=>row[0]===wall.h&&row[3]==='SRF1'&&row[4])))return;
  if(!b.p[i]||[...b.p[i],...b.p[(i+1)%b.p.length]].some((x,j)=>Math.abs(x-wall.plan[j])>.002))return;
  b.h=wall.h;
  b.rf=b.i===2032?{...b.rf,e:b.p}:{m:rise?'hip':'flat',e:b.p};
  b.rise=rise;
  b.surveyRidge=b.h+rise;
  b.estimate={source:'photo',h:b.h};
  b.calibrated=false;
}

// Paint the spans left between the jambs. Keep every opening clear,
// including the basement lights and the short landings on Tržná.
export function relief(f,cuts,l,r,s,t,tint,d){
  const levels=[s,t,...cuts.flatMap(q=>[q.b,q.t]).filter(y=>y>s&&y<t)].sort((a,b)=>a-b);
  for(let i=1;i<levels.length;i++){
    const a=levels[i-1],b=levels[i];
    if(b-a<.0001)continue;
    let x=l;
    for(const q of cuts.filter(q=>q.b<b&&q.t>a&&q.r>l&&q.l<r).sort((a,b)=>a.l-b.l)){
      if(q.l>x)f.face(x,q.l,a,b,d,tint);
      x=Math.max(q.r,x);
    }
    if(x<r)f.face(x,r,a,b,d,tint);
  }
}

function measuredRail(f,l,r,y,kind){
  const {box}=f,steel=kind==='silver'?grey:iron;
  box(l,r,y-.14,y,.002,.88,white);
  box(l,r,y+.94,y+.99,.83,.88,steel);
  const count=Math.ceil((r-l)/(kind==='iron'?.155:.82));
  for(let j=0;j<=count;j++){
    const x=l+.024+j*(r-l-.048)/count;
    box(x-.019,x+.019,y,y+.96,.831,.87,steel);
  }
  for(const x of [l,r-.044]){
    box(x,x+.044,y+.94,y+.99,.002,.881,steel);
    box(x,x+.044,y,y+.94,.018,.062,steel);
  }
  if(kind==='frosted')box(l+.02,r-.02,y+.07,y+.88,.832,.848,paint('b9bec2'));
  if(kind==='wood'||kind==='silver'){
    const height=kind==='wood'?.082:.026;
    for(const v of [.18,.39,.61,.8])box(l,r,y+v,y+v+height,.86,.898,steel);
  }
}

function measuredDetails(key,w,f,cuts){
  const {box,L}=f;
  for(const [l,r,s,t,colour] of w.painted??[])relief(f,cuts,l,r,s,t,paint(colour),.015);
  if(w.rail)measuredRail(f,...w.rail);
  if(w.door){
    const [l,s,r,t]=w.door,x=(l+r)/2;
    box(l,r,s,t,-.159,-.08,white);
    for(const u of [l,x])f.face(u+.066,u+(r-l)/2-.064,s+1.31,t-.068,-.071,undefined,'winGlassModern');
    box(x-.094,x-.055,s+.85,s+1.14,-.07,.009,iron);
    const n=Math.ceil(s/.16);
    for(let j=0;j<n;j++)
      box(l-.124,r+.124,-.18,s*(n-j)/n,j*.265,(j+1)*.265,grey);
  }
  if(w.gate){
    const [l,s,r,t]=w.gate,red=paint('8f3832');
    box(l,r,s,t,-.159,-.075,red);
    for(let x=l+.05;x<r-.04;x+=.108)box(x,x+.02,s,t,-.075,-.061,red);
    box(l-.08,r+.08,t,t+.073,-.03,.132,white);
  }
  if(key==='2150_1'){
    for(const [l,y,r] of [...w.windows,...w.upper]){
      for(const x of [l-.09,r+.09]){
        box(x-.022,x+.022,y,y+.82,.01,.15,grey);
      }
      for(const d of [.13,.36,.59,.82])box(l-.116,r+.116,y+d,y+d+.033,.104,.167,grey);
    }
  }
  if(key==='2785_3'){
    const tan=paint('dd9c65'),red=paint('752c27');
    relief(f,cuts,7.44,10.22,3.12,7.92,tan,.013);
    for(let y=1.94;y<7.64;y+=1.02)for(const x of [.14,L-.77])box(x,x+.63,y,y+.55,.006,.029,tan);
    for(const x of [7.64,9.79])box(x,x+.19,0,3.02,0,.49,tan);
    box(7.43,10.22,2.9,3.04,.002,1.08,red);
    box(7.42,10.23,3.04,3.09,0,1.09,iron);
    for(const y of [3.56,4.85,6.14])box(8.13,9.66,y-.04,y,.002,.27,red);
  }
  if(key==='2764_10'){
    const wine=paint('813b3b');
    for(const [l,b,r,t] of w.windows){
      if(b<1)continue;
      box(l-.16,r+.16,t+.1,t+.25,.01,.095,wine);
      box(l-.09,r+.09,b-.09,b-.03,.01,.176,white);
    }
  }
  if(key==='2751_0'){
    // 1776946814.378433 shows the diagonal down to the near jamb.
    // The sill below this crop follows the recessed SRF1 returns.
    const x=w.windows[0][0];
    f.builder.addQuad('plasterClean',f.p(0,.84,.016),f.p(x,.84,.016),
      f.p(x,2.22,.016),f.p(0,3.75,.016),[0,0],[1,0],[1,1],[0,1],f.n,paint('835d4e'));
  }
  if(key==='2751_11'){
    f.builder.addTri('plasterClean',f.p(1.03,.49,.016),f.p(L,.49,.016),f.p(L,3.63,.016),
      [0,0],[1,0],[1,1],f.n,paint('805143'));
  }
}

// Mládeže 27. The balcony threshold is below the low roof datum while
// the lintel lies inside the gable. Cut both parts and install one door.
function mladFront59(b,builder,base,walls){
  if(!walls || !eligible(b) || b.sectionWindows?.[0]?.[3]!=='photo+SRF1' ||
     b.h!==4.29 || b.roof46?.crest!==8.8668 ||
     [224,724.6,231.9,731.2].some((v,j)=>Math.abs(v-b.p[j>>1][j%2])>.002))return false;
  const f=localFacade47(b,0,builder,base),{box,L}=f;
  const plaster=paint('eee3c5'),trim=paint('ebdecd'),rim=paint('ad8b65');
  const timber=paint('704540'),light=paint('92605a');
  const windows=[{l:2.12,r:3.79,b:2,t:3.2,posts:[.5]},{l:6.1,r:7.7,b:2,t:3.2,posts:[.5]}];
  // The return of the opening intersects the upper contour, so the bottom
  // wall has an open notch rather than an earcut hole touching its edge.
  const gate={l:4.18,r:5.75,b:4.17,t:6.22,posts:[.5]};
  const cuts=[...windows,gate];
  f.base=base;
  relief(f,cuts,0,L,-3,b.h,plaster,0);
  relief(f,cuts,0,L,-.47,1.32,paint('8e7259'),.009);
  for(const q of windows)inset(f,q,trim,rim);
  walls[0]={tint:plaster,street:true,exposed:true,
    cutStrip:(...args)=>upperStrip(f,[{...gate,b:b.h}],plaster,...args)};
  const {l,r,b:s,t}=gate;
  f.side(l,s,t,-.25,0,1,rim);f.side(r,s,t,-.25,0,-1,rim);
  f.slab(l,r,t,-.25,0,[0,-1,0],rim);
  f.slab(l,r,s,-.25,0,[0,1,0],trim);
  f.face(l,r,s,t,-.25,undefined,'winGlassModern');
  for(const x of [l+.035,(l+r)/2,r-.035])box(x-.035,x+.035,s,t,-.248,-.175,trim);
  for(const y of [s,t-.06])box(l,r,y,y+.06,-.248,-.175,trim);
  box(3.30,6.57,3.96,4.17,-.015,1.06,rim);
  // SRF1 returns at 1.0 m and the dark timber screen are continuous.
  // The narrow board spacing and the rear faces are approximations.
  for(let j=0;j<24;j++){
    const u=3.17+j*3.44/24;
    box(u,u+.138,4.19,5.25,.965,1.034,j%3?timber:light);
  }
  for(const x of [3.19,6.52])box(x,x+.067,4.17,5.25,0,1.036,timber);
  for(const y of [4.17,5.25])box(3.17,6.61,y,y+.07,.93,1.071,timber);
  return true;
}

// Mládeže 27, opposite gable and dormer. Registered SRF1 returns and views
// 1776946331.379043, 1776946333.877490, 1776946338.574565, 1776946340.073631.
// Clip each upper opening in all roof strips it crosses. Keep the low street
// wall datum and the surveyed ridge independent from the old 6.2 m photo.
function mladSides60(b,i,builder,base,walls){
  if(!walls || !eligible(b) || (i!==2&&i!==3) || b.p.length!==4 || (b.f?.[i]&1) ||
     b.h!==4.29 || b.roof46?.crest!==8.8668 || b.sectionWindows?.[i] ||
     [224,724.6,231.9,731.2,239.2,722.6,231.2,715.8].some((v,j)=>Math.abs(v-b.p[j>>1][j%2])>.002))return false;
  const f=localFacade47(b,i,builder,base),{box,L,p}=f;
  const plaster=paint('eee3c5'),trim=paint('ebdecd'),rim=paint('ad8b65');
  const tile=paint('6e3d34'),shadow=paint('5c4750');
  const opening=(l,r,b,t,...posts)=>({l,r,b,t,posts});
  const lower=i===2?[
    opening(4.78,5.72,1.98,3.04,.5),opening(6.48,7.61,.71,3.08,.32,.64),
    opening(7.76,8.35,2.50,3.13,.5)
  ]:[opening(2.84,4.43,1.99,3.15,.42),opening(7.06,8.65,1.99,3.15,.46)];
  const upper=i===2?[opening(4.68,6.17,5.08,6.22,.33,.67)]:[
    opening(4.04,4.58,4.82,5.64),opening(4.58,6.67,4.82,6.35),
    opening(6.67,7.21,4.82,5.64)
  ];
  f.base=base;
  walls[i]={tint:plaster,street:true,exposed:true,
    cutStrip:(...args)=>upperStrip(f,upper,plaster,...args)};
  perforatedWall(builder,f.at(0,0),[f.a,f.c],f.n,L,base,-3,b.h,lower,plaster);
  relief(f,lower,0,L,-.47,1.32,paint('8e7259'),.009);
  for(const q of [...lower,...upper]){
    inset(f,q,trim,rim);
    if(i===3 && q.b>4)continue;
    const {l,r,b:s,t}=q;
    box(l-.115,l,s-.08,t+.11,.003,.05,rim);
    box(r,r+.115,s-.08,t+.11,.003,.05,rim);
    box(l,r,t,t+.11,.003,.05,rim);
    if(i===2 && s<2.1)for(let y=t-.37;y>s+.17;y-=.35)
      box(l,r,y-.021,y+.021,-.131,-.08,trim);
  }
  if(i===3){
    // Four tall panes, two clipped outer lights, trapezoidal transom.
    const wedge=(a,b,c)=>builder.addTri('plasterClean',p(...a,-.06),p(...b,-.06),p(...c,-.06),
      [0,0],[1,0],[0,1],f.n,trim);
    wedge([4.04,5.23],[4.58,5.64],[4.04,5.64]);
    wedge([6.67,5.64],[7.21,5.23],[7.21,5.64]);
    box(4.04,4.58,5.64,5.77,.002,.025,plaster);
    box(6.67,7.21,5.64,5.77,.002,.025,plaster);
    for(const u of [5.1,5.625,6.15])box(u-.032,u+.032,4.84,5.87,-.136,-.092,trim);
    box(4.58,6.67,5.87,6.01,-.079,-.036,trim);
    box(4.58,4.91,6.01,6.35,-.079,-.036,trim);
    box(6.34,6.67,6.01,6.35,-.079,-.036,trim);
    wedge([4.91,6.01],[5.16,6.35],[4.91,6.35]);
    wedge([6.09,6.35],[6.34,6.01],[6.34,6.35]);
    box(3.57,8.02,4.72,4.82,-.016,.091,tile);
    return true;
  }
  // AC and its conduit above the rear window.
  unit(f,6.01,6.62);
  box(4.08,8.19,6.47,6.51,.01,.067,grey);
  box(6.42,6.46,6.47,6.63,.02,.067,grey);
  // Return over the entrance. The projecting eaves follow the 3.34 m band
  // 2.0 m out from the wall. The two end hips are inferred from parallax.
  const quad=(a,b,c,d)=>{
    const A=p(...a),B=p(...b),C=p(...c),D=p(...d);
    const [x,y,z]=B.map((v,k)=>v-A[k]),[r,s,t]=C.map((v,k)=>v-A[k]);
    const v=[y*t-z*s,z*r-x*t,x*s-y*r],m=Math.hypot(...v)*Math.sign(v[1]);
    builder.addQuad('roofBrownTile',A,B,C,D,[0,0],[1,0],[1,.65],[0,.65],v.map(h=>h/m));
  };
  const a=[3.04,3.34,2],c=[L,3.34,2],d=[9.58,4.71,.04],e=[6.13,4.71,.04];
  quad(a,c,d,e);
  quad([3.04,3.34,-.03],a,e,[6.13,4.71,-.03]);
  quad(c,[L,3.34,-.03],[9.58,4.71,-.03],d);
  box(3.04,L,3.25,3.34,1.94,2,tile);
  for(const u of [3.04,L-.07])box(u,u+.07,3.25,3.34,0,1.96,tile);
  f.slab(3.04,L,3.25,0,1.99,[0,-1,0],shadow);
  return true;
}

export function renderHouseFront58(b,i,builder,base,sectionWalls){
  if(b.i===2848&&i===8&&dukelReturn118(b,builder,base,sectionWalls,inset))return true;
  if(b.i===2729)return dukel96(b,i,builder,base,sectionWalls);
  if(b.i===1420)return novosadska95(b,i,builder,base,sectionWalls);
  if((b.i===3207||b.i===4933)&&renderHouseFront60(b,i,builder,base,sectionWalls))return true;
  if(b.i===2670 && (i===2||i===3))return mladSides60(b,i,builder,base,sectionWalls);
  if(b.i===2670 && i===0)return mladFront59(b,builder,base,sectionWalls);
  const key=b.i+'_'+i,w=fronts[key]??fronts59[key]??compositeFronts93[key];
  if(!w || !eligible(b) || Math.abs(w.h-b.h)>.005 || !b.p[i] ||
     (b.f?.[i]&1) || b.sectionWindows?.[i] || b.westGates?.[i] ||
     [...b.p[i],...b.p[(i+1)%b.p.length]].some((v,j)=>Math.abs(v-w.plan[j])>.002))return false;
  const f=localFacade47(b,i,builder,base);
  const {box,L}=f;
  const tint=paint(w.plaster),trim=paint(w.trim),edge=w.rim?paint(w.rim):tint;
  const cuts=w.windows.map(([l,b,r,t,...posts])=>({l,b,r,t,posts}));
  if(w.door||w.gate){
    const [l,b,r,t]=w.door??w.gate;
    cuts.push({l,b,r,t,posts:[],entry:true});
  }
  if(sectionWalls)sectionWalls[i]={tint,street:false,exposed:true};
  perforatedWall(builder,f.at(0,0),[f.a,f.c],f.n,L,base,-3,b.h,cuts,tint);
  if(fronts59[key]||compositeFronts93[key])relief(f,cuts,0,L,-.47,w.line,paint(w.plinth),.009);
  else stripe(f,cuts,-.47,w.line,paint(w.plinth));
  if(w.band)stripe(f,cuts,w.band[0],w.band[1],paint(w.band[2]));
  for(const [j,q] of cuts.entries()){
    const {l,r,b:s,t}=q;
    const joinery=w.whiteAbove && s>w.whiteAbove?white:trim;
    inset(f,q,joinery,edge,w.shutters,w.reveals?.[j]);
    if(q.entry)continue;
    if(w.transom && t-s>1){
      const cross=s+(t-s)*w.transom;
      box(l,r,cross-.035,cross+.035,-.135,-.084,joinery);
    }
    if(w.rim){
      const size=key==='2738_0'?.195:.095;
      box(l-size,l,s-size,t+size,.002,.034,edge);
      box(r,r+size,s-size,t+size,.002,.034,edge);
      box(l,r,t,t+size,.002,.034,edge);
      box(l,r,s-size,s,.002,.034,edge);
    }
  }
  for(const x of w.pipes??[]){
    box(x-.048,x+.048,.09,b.h,.021,.122,iron);
    for(let y=.43;y<b.h-.2;y+=1.84)box(x-.062,x+.062,y,y+.033,.012,.137,grey);
  }
  for(const x of w.lamps??[])box(x-.069,x+.069,3.54,3.652,.008,.115,iron);
  if(fronts59[key])measuredDetails(key,w,f,cuts);
  if(key==='2848_9')dukelBricks118(f,w);
  // The small pale box above the plinth is visible in 829_6. Its
  // projecting edge coincides with the light SRF1 returns at u=5.7 m.
  if(key==='829_6')box(5.43,5.79,1.00,1.54,.002,.123,paint('a3bdb7'));
  if(w.air)unit(f,...w.air);
  const profile=sections[b.i]??sections59[b.i]??originalSections[b.i];
  if(w.upper && profile && (b.roof46??originalSections[b.i])?.crest===profile.crest && sectionWalls){
    const upper=w.upper.map(([l,b,r,t,...posts])=>({l,b,r,t,posts}));
    f.base=base;
    sectionWalls[i].cutStrip=(...args)=>upperStrip(f,upper,tint,...args);
    for(const q of upper)inset(f,q,trim,tint);
    if(key==='2638_7')balcony(f);
  }
  return true;
}
