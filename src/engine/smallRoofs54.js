import {clinic2627} from './clinic2627.js';
import {clinicHousing62} from './clinic62.js';
import sections from '../data/small-roofs54.json' with {type:'json'};
import {renderHouseSection} from './houseSections.js';

// Pitches from registered SRF1 returns. The unseen back faces are estimates
// constrained by the ridge and gutter lines visible in the orthophoto.
export function prepareSmallRoofs54(models){
  for(const b of models){
    const s=sections[b.i];
    if(!s || !['house','commercial','historic'].includes(b.c) || b.zbgis || b.square ||
       (b.sectionEave && b.roof54!==s) || b.roof53 || b.roof46 || b.roofMesh44 || b.roofMesh45 || b.airborneRoof ||
       b.ringHeights || b.ho?.length ||
       (b.h!==s.previous && !(b.roof54===s && b.h===s.h)) || b.p.length!==s.ring.length ||
       !b.p.every(([x,z],i)=>{
         const [u,v]=s.v[s.ring[i]];
         return Math.hypot(u-x,v-z)<.00001;
       }))continue;
    if(b.h!==s.h || !b.estimate){
      b.h=s.h;
      b.estimate={source:'scan',h:s.h};
      b.calibrated=false;
    }
    if(b.i===4567)b.sectionWindows={5:[3.8,[[5.65,2.53,6.37,3.46],[6.74,2.54,7.39,3.47],[10.61,2.53,11.31,3.47],[11.52,2.53,12.17,3.47]],9.03]};
    if(b.i===5103)b.sectionWindows={4:[4.68,[],null],5:[4.68,[],null]};
    if(b.i===5077)b.sectionWindows={3:[6.26,[],null]};
    b.sectionEave=b.h;
    b.rf={m:'hip',e:b.p};
    b.surveyRidge=s.crest;
    b.rise=s.crest-b.h;
    if(s.material)b.r=s.material;
    b.roof54=s;
  }
}
export function renderSmallRoofs54(b,yTop,builder,key,rgb,walls,ironPool){
  if(!b.roof54 || !b.sectionEave)return false;
  upperLights(b,yTop-b.sectionEave,builder);
  if(b.i===2405)clinicHousing62(b,yTop,builder);
  if(b.i===4540&&b.roof54===sections[4540]&&b.h===3.9&&b.p.length===4){
    walls=walls?.slice()??[];
    walls[3]={...walls[3],cutStrip:(l,r,y,y0,y1)=>hatvanihoUpper(b,builder,l,r,y,y0,y1)};
  }
  return renderHouseSection({...b,c:'house',roof46:b.roof54},yTop,builder,key,rgb,walls,ironPool);
}

import {Color} from 'three';
import {localFacade47,inset} from './retail47.js';
import {perforatedWall} from './facadePlan.js';
const tone=s=>new Color('#'+s).toArray();
const chalk=tone('e8e5de'),oak=tone('6d5747'),steel=tone('433f41');

// Openings above the head of the neighbouring low annex, on the gable
// or on the level above a registered storefront. Do not stretch the shop.
const lights={
  2457:[8,[[6.94,7.79,.52,3.91,6.28]]],
  4567:[5,[[6.20,7.27,.83,8.12,9.96]]],
  5103:[2,[[5.15,6.36,1.13,1.05,4.21],[5.9,6.46,.36,6.12,7.75]]],
};
function upperLights(b,base,builder){
  const plan=lights[b.i];
  if(!plan && b.i!==5077)return;
  if(b.loggia85)return; // v85: the loggia of this house is drawn by loggias85.js
  const f=localFacade47(b,plan?.[0]??2,builder,base);
  if(b.i===5077){
    f.box(.1,9.05,2.82,3.07,-.03,.79,chalk);
    f.box(.13,9.02,3.07,3.87,.70,.78,tone('85685f'));
    f.box(.09,9.08,3.87,3.93,.69,.8,steel);
    for(const s of [.19,4.60,8.95])f.box(s-.04,s+.04,3.06,3.87,.68,.8,steel);
    return;
  }
  for(const [lo,hi,width,...centres] of plan[1])for(const s of centres){
    const l=s-width/2,r=s+width/2;
    f.box(l-.07,r+.07,lo-.07,hi+.07,-.03,.057,b.i===4567?oak:chalk);
    f.face(l,r,lo,hi,.063,undefined,'winGlassModern');
    f.box(l-.12,r+.12,lo-.12,lo-.058,.01,.155,chalk);
    if(width>1)f.box(s-.026,s+.026,lo,hi,.061,.084,chalk);
  }
  if(b.i===5103){
    const g=localFacade47(b,4,builder,base);
    g.face(.41,2.97,1.26,3.54,.02,tone('979392'));
    for(let i=1;i<6;i++)g.face(.41,2.97,1.24+i*.38,1.27+i*.38,.026,steel);
  }
}

// Street frames 2564_9 and 2564_11 show the entrance, small paired
// windows, ochre courses and iron balcony. Full-height SRF1 returns give
// one row of taller lights above the cropping line. The returns once read
// as a third row at 10.24–11.97 m are the roof: the airborne scan and the
// roof plane of the SRF1 scan itself put the eave at 8 m and the ridge at
// 12.4 m (hand-models56.json), so nothing is drawn above `top`.
function bartok(f,edge,cells,top=Infinity){
  if(edge===0){
    cells.push([6.36,7.48,1.64,2.92]);
    return;
  }
  if(edge===11){
    cells.push([1.54,3.63,null,3.25,'door'],[5.13,6.06,1.57,2.84],[6.74,7.69,1.57,2.84]);
    for(const s of [1.50,3.24,5.68,7.77])cells.push([s-.52,s+.52,5.68,7.55]);
  }else{
    for(const s of [1.32,3.78])cells.push([s-.49,s+.49,1.57,2.84],[s-.51,s+.51,5.68,7.55]);
  }
  const ochre=tone('b49870');
  if(edge===11){
    f.box(.46,4.27,5.20,5.45,-.04,.98,ochre);
    for(let i=0;i<19;i++){
      const s=.54+.202*i;
      f.box(s-.017,s+.017,5.44,6.26,.89,.93,steel);
    }
    f.box(.48,4.27,6.25,6.31,.86,.96,steel);
    for(const u of [.51,4.21])f.box(u-.03,u+.03,6.25,6.31,0,.91,steel);
  }
  for(const y of [4.22,5.08,8.65,9.35,12.22]){
    if(y+.23>top)continue;
    f.box(0,f.L,y,y+.14,-.02,.16,ochre);
    f.box(0,f.L,y+.14,y+.23,-.02,.205,chalk);
  }
}

// The 56 m hospital front has two banks of four levels and a staggered
// glazed stair well. The group axes and heights follow wall 2405_22.
function hospital(f,cells){
  for(const [s,t] of [[1.05,3.31],[5.05,7.21],[9.09,11.18],[12.97,14.65]]){
    for(const u of [8.98,14.98,20.86,35.18,41.02,46.84]){
      cells.push([u-2.17,u+2.17,s,t]);
      f.box(u-2.27,u+2.27,s-.105,s,-.02,.10,chalk);
    }
  }
  const slate=tone('394651');
  for(const y of [3.51,7.52,11.49,15.28]){
    f.box(4.66,23.37,y,y+.16,-.02,.24,chalk);
    f.box(32.64,49.29,y,y+.16,-.02,.24,chalk);
  }
  cells.push([24.42,25.81,1.54,3.47],[26.04,28.59,null,3.55,'door'],[28.86,30.98,1.54,3.47]);
  for(const lo of [4.67,8.67]){
    f.face(24.28,30.94,lo,lo+1.23,.021,slate);
    cells.push([24.28,30.94,lo+1.23,lo+2.59]);
    for(let j=0;j<=7;j++){
      const s=24.28+j*6.66/7;
      f.box(s-.046,s+.046,lo,lo+2.59,-.15,.095,steel);
    }
    f.box(23.93,31.29,lo+2.59,lo+2.85,-.03,.31,chalk);
  }
  f.box(24.22,31.02,3.86,4.13,-.02,1.10,slate);
}

// 2405_2, rear courtyard. Registered sections through the two corners
// place the returns 1.44 m past their plan vertices along this wall.
// Remove the common shift when locating the axes. The central 3.08 m
// bay stands proud of both flanks on all four levels.
function clinicWing(b,builder,base,grid){
  if(b.c!=='historic'||b.p.length!==26||b.zbgis||b.airborneRoof||b.h!==15.93||
     b.p[2][0]!==238.3||b.p[2][1]!==-177||b.p[3][0]!==231.2||b.p[3][1]!==-168.1)return false;
  const f=localFacade47(b,2,builder,base),l=4.02,r=7.1,projection=.76;
  const wall=tone('dcdad4'),shade=tone('868284');
  for(const [a,c,v,centre] of [[0,l,0,1.9],[l,r,projection,5.51],[r,f.L,0,9.24]]){
    const mid=centre-a;
    const g=localFacade47({p:[f.at(a,v),f.at(c,v)]},0,builder,base);
    const cells=[[2.97,4.36],[6.76,8.29],[10.61,12.19],[14.49,15.77]]
      .map(([b,t])=>({l:mid-1,r:mid+1,b,t}));
    perforatedWall(builder,[g.x,g.z],[g.a,g.c],g.n,g.L,base,-3,b.h,cells,wall);
    for(const {l,r,b:s,t} of cells){
      const back=s>14?-.1:-.19;
      g.side(l,s,t,back,0,1,shade);
      g.side(r,s,t,back,0,-1,shade);
      g.slab(l,r,s,back,0,[0,1,0],shade);
      g.slab(l,r,t,back,0,[0,-1,0],shade);
      g.face(l,r,s,t,back,chalk);
      for(const [u,w] of [[l+.08,mid-.036],[mid+.036,r-.08]])
        g.face(u,w,s+.08,t-.08,back+.01,undefined,'winGlassModern');
      g.box(l-.03,r+.03,s-.06,s,back,.077,chalk);
    }
  }
  f.side(l,-3,b.h,0,projection,-1,wall);
  f.side(r,-3,b.h,0,projection,1,wall);
  f.slab(l,r,b.h,0,projection,[0,1,0],shade);
  grid?.addOrientedBox?.(...f.at((l+r)/2,projection/2),(r-l)/2,projection/2,Math.atan2(-f.c,f.a));
  return true;
}

export function renderCentreFace54(b,edge,builder,base,dem,grid){
  if(!b.roof54 || (b.f?.[edge]&1))return false;
  if(b.i===5045)return clinic2627(b,edge,builder,base);
  if(b.i===2405 && edge===2)return clinicWing(b,builder,base,grid);
  const clinic=b.i===2405 && edge===22;
  if(!clinic && !(b.i===2564 && [0,9,11].includes(edge)))return false;
  const f=localFacade47(b,edge,builder,base),raw=[];
  if(clinic)hospital(f,raw);
  else bartok(f,edge,raw,b.h);
  const cells=raw.map(([l,r,bottom,t,kind='window'])=>({
    l,r,b:bottom??dem.surfaceAt(...f.at((l+r)*.5,0))-base-.04,t,kind
  }));
  perforatedWall(builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,-3,b.h,cells,clinic?tone('dcdad4'):tone('e2d3b9'));
  for(const q of cells){
    inset(f,q,b.i);
    if(q.kind==='door'){
      const c=(q.l+q.r)*.5;
      for(const [l,r] of [[q.l+.11,c-.06],[c+.06,q.r-.11]])f.face(l,r,q.b+.27,q.t-.15,-.098,undefined,'winGlassModern');
      f.face(c-.058,c+.058,q.b+.88,q.b+1.37,-.062,steel);
    }else if(!clinic){
      f.box(q.l-.12,q.r+.12,q.b-.13,q.b,-.06,.15,chalk);
      f.face(q.l,q.r,q.t-.48,q.t-.43,-.109,chalk);
    }
  }
  return true;
}

// I. Hatvaniho 4383/2A. One tall upper row, with uninterrupted plaster
// above the shop. The individual sections from runs 36 and 50 resolve
// the same three recesses. Run 52 has a vertical offset and corroborates
// the spacing only. Run 54 shows three shallow curved head mouldings.
function hatvanihoUpper(b,builder,l,r,y,y0,y1){
  const base=y-b.sectionEave,f=localFacade47(b,3,builder,base);
  if(Math.abs(l)>.001||Math.abs(r-f.L)>.001||Math.min(y0,y1)-base<8.65)return false;
  const wall=tone('77818e'),shade=tone('535d72'),frame=tone('59453f'),trim=tone('a4acbd');
  const cells=[2.22,4.84,7.50].map(x=>({l:x-.59,r:x+.59,b:6.02,t:7.54}));
  perforatedWall(builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,b.h,8.5,cells,wall);
  builder.addQuad('plasterClean',f.p(0,8.5,0),f.p(f.L,8.5,0),
    f.p(f.L,y1-base,0),f.p(0,y0-base,0),[0,0],[1,0],[1,1],[0,1],f.n,wall);
  for(const {l,r,b:s,t} of cells){
    const d=-.23;
    f.side(l,s,t,d,0,1,shade);
    f.side(r,s,t,d,0,-1,shade);
    f.slab(l,r,s,d,0,[0,1,0],trim);
    f.slab(l,r,t,d,0,[0,-1,0],shade);
    f.face(l,r,s,t,d,frame);
    f.face(l+.07,r-.07,s+.08,t-.08,d+.012,undefined,'winGlassModern');
    f.box(l-.055,r+.055,s-.066,s,d,.08,trim);
  }
  // Only the relief curves. The display panes end on a horizontal
  // lintel. Each band is closed around the ends, soffit and upper face.
  for(const [x,radius] of [[2.14,1.06],[4.80,1.07],[7.62,1.28]]){
    const quad=(rgb,normal,...q)=>builder.addQuad('plasterClean',...q,
      [0,0],[1,0],[1,1],[0,1],normal,rgb);
    const rise=u=>3.93+.49*(1-u*u);
    const v=.092;
    for(let i=0;i<16;i++){
      const a=i/8-1,b=a+.125,l=x+a*radius,r=x+b*radius;
      const s=rise(a),t=rise(b);
      const h=Math.hypot(r-l,t-s);
      const up=[f.a*(s-t)/h,(r-l)/h,f.c*(s-t)/h];
      quad(trim,f.n,f.p(l,s,v),f.p(r,t,v),f.p(r,t+.14,v),f.p(l,s+.14,v));
      quad(wall,up,f.p(l,s+.14,v),f.p(r,t+.14,v),f.p(r,t+.14,0),f.p(l,s+.14,0));
      quad(shade,up.map(t=>-t),f.p(l,s,0),f.p(r,t,0),f.p(r,t,v),f.p(l,s,v));
    }
    for(const dir of [-1,1])f.side(x+dir*radius,3.93,4.07,0,v,dir,shade);
  }
  // The head course and progressively projecting eave have distinct
  // depth breaks on the transverse section. No band across the panes.
  for(const [a,c,v,color] of [[4.92,5.16,.075,wall],[5.16,5.25,.1,trim],
      [8.02,8.18,.08,wall],[8.18,8.33,.21,trim],[8.33,8.48,.33,shade],
      [8.48,8.62,.45,wall],[8.62,8.70,.5,steel]]){
    f.box(0,f.L,a,c,-.025,v,color);
  }
  return true;
}
