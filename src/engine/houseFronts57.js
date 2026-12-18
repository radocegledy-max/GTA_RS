import {Color} from 'three';
import sections from '../data/house-sections57.json' with {type:'json'};
import fronts from '../data/house-openings57.json' with {type:'json'};
import {perforatedWall} from './facadePlan.js';
import {localFacade47} from './retail47.js';

// XGRIDS frames selected against the registered SRF1 plane. Positions and
// dimensions are metres from the original start vertex and street datum.
// Frame names are audit references only. No images are used by the renderer.
const eligible=b=>b.c==='house' && !b.west && !b.zbgis && !b.square;
const paint=hex=>new Color('#'+hex).toArray();
const pale=paint('eae5da'),dark=paint('473934'),iron=paint('6a6463');

export function prepareHouseFronts57(models){
  for(const b of models){
    const s=sections[b.i];
    if(!s || !eligible(b) || b.sectionEave || b.roof46 || b.airborneRoof ||
       b.ringHeights || b.ho?.length || Math.abs(b.h-s.h)>.001 ||
       b.p.length!==s.edges ||
       !b.p.every(([x,z])=>s.v.some(([u,v])=>Math.hypot(u-x,v-z)<.00002)))continue;
    b.sectionEave=b.h;
    b.rf={m:'hip',e:b.p};
    b.surveyRidge=s.crest;
    b.rise=s.crest-b.h;
    b.roof46=s;
  }
}

function panel(f,l,r,s,t,d,holes,col){
  const cells=holes.map(q=>({...q,l:q.l-l,r:q.r-l}));
  perforatedWall(f.builder,f.at(l,d),[f.a,f.c],f.n,r-l,f.base,s,t,cells,col);
}
function reveals(f,q,d,e,col){
  const {l,r,b:s,t}=q;
  f.side(l,s,t,d,e,1,col);
  f.side(r,s,t,d,e,-1,col);
  f.slab(l,r,s,d,e,[0,1,0],col);
  f.slab(l,r,t,d,e,[0,-1,0],col);
}

function glass(f,q,d,col,parts,transom=false){
  const {l,r,b:s,t}=q;
  reveals(f,q,d-.14,d,col);
  f.box(l-.042,r+.042,s-.042,t+.042,d-.141,d-.118,col);
  f.face(l+.055,r-.055,s+.056,t-.055,d-.115,undefined,'winGlassModern');
  f.box(l-.05,r+.05,s-.064,s,d-.06,d+.085,col);
  for(let j=1;j<parts;j++){
    const u=l+(r-l)*j/parts;
    f.box(u-.03,u+.03,s+.015,t-.02,d-.116,d-.064,col);
  }
  if(transom)f.box(l,r,t-.53,t-.47,d-.116,d-.064,col);
}
function gate(f,id,q){
  const {l,r,b:s,t,colour}=q,{box}=f;
  const w=(r-l)/2;
  reveals(f,q,-.18,0,iron);
  box(l,r,s,t,-.2,-.18,colour);
  for(const u of [l,r-.044])box(u,u+.044,s,t,-.18,-.146,dark);
  if(id===2752){
    // Double green leaves, three high rectangular lights per pair.
    box(l+w-.018,l+w+.018,s,t-.61,-.18,-.144,dark);
    box(l+w+.047,l+w+.21,s+1.12,s+1.16,-.15,-.09,iron);
    for(let j=0;j<3;j++){
      const u=l+j*(r-l)/3;
      f.face(u+.048,u+(r-l)/3-.048,t-.59,t-.06,-.172,undefined,'winGlassModern');
    }
  }else if(id===2837){
    for(let j=0;j<4;j++){
      const u=l+.19+j*.51;
      f.face(u,u+.42,t-.56,t-.25,-.171,undefined,'winGlassModern');
    }
  }else for(let j=1;j<5;j++){
    const v=s+j*(t-s)/5;
    box(l+.038,r-.038,v-.01,v+.01,-.18,-.168,iron);
  }
}

function arch(f){
  // Semicircular light at the top of the recessed bay on 2841_0.
  const {p,n,builder}=f;
  for(const [radius,depth,key,col] of [[.98,.058,'plasterClean',dark],[.876,.063,'winGlassModern']]){
    const center=p(7.51,5.63,depth);
    for(let i=0;i<20;i++){
      const angle=Math.PI*i/20,next=Math.PI*(i+1)/20;
      const at=a=>p(7.51+radius*Math.cos(a),5.63+radius*Math.sin(a),depth);
      builder.addTri(key,center,at(angle),at(next),[.5,0],[1,1],[0,1],n,col);
    }
  }
  f.box(6.48,8.54,5.56,5.67,0,.112,dark);
  f.box(7.45,7.57,5.65,6.52,.064,.091,dark);
}

function porch(f,id,h,cells,wall,trim,base){
  const {box,L}=f;
  // Median normal section behind the front posts on 3134 is -1.11 m.
  // The smaller recess on 2841 measures -0.58 m between x=6 and 9.3.
  const wide=id===3134;
  const bay=wide ? {l:1.55,r:L-.072,b:-1.35,t:2.73} : {l:5.97,r:9.33,b:-1.35,t:4.08};
  const d=wide?-1.11:-.58;
  const inside=cells.filter(q=>q.l>bay.l&&q.r<bay.r);
  const outer=cells.filter(q=>!inside.includes(q));
  panel(f,0,L,-3,h,0,[...outer,bay],wall);
  panel(f,bay.l,bay.r,bay.b,bay.t,d,inside,wall.map(x=>x*.72));
  reveals(f,bay,d,0,wall);
  for(const q of inside)glass(f,q,d,trim,1);
  for(const q of outer)glass(f,q,0,trim,1);
  box(.012,bay.l,.05,.97,0,.015,base);
  box(bay.l,bay.r,.05,.97,d,d+.015,base);
  box(bay.r,L-.012,.05,.97,0,.015,base);
  if(!wide){
    if(f.b.roof46?.crest>9)arch(f);
    return;
  }
  for(const u of [1.73,5.92]){
    box(u-.14,u+.14,-.38,bay.t,-.27,.011,base);
    for(let j=0;j<14;j++){
      const y=j*.19;
      box(u-.14,u+.14,y,y+.012,.011,.016,pale);
      const x=u+(j%2?.052:-.052);
      box(x-.008,x+.008,y,y+.19,.011,.016,pale);
    }
  }
  if(f.b.roof46?.crest>8){
    box(4.97,6.85,3.98,5.34,0,.046,trim);
    f.face(5.04,6.78,4.05,5.27,.048,undefined,'winGlassModern');
    box(5.38,5.45,4.02,5.32,.048,.077,trim);
    box(4.91,6.91,3.92,4,.015,.15,trim);
  }
}

// Dark modules visible above 2660_6. Match this particular measured roof
// plane. A subsequent roof edit must not leave the modules suspended.
function collectors(f){
  if(Math.abs((f.b.roof46?.crest??0)-7.7422)>.001)return;
  const {p,n,builder}=f;
  const point=(u,d,v)=>p(u,3.539804+.002*u+.754*d+v,-d);
  const normal=[.754*n[0]-.002*f.a,1,.754*n[2]-.002*f.c].map(x=>x/Math.hypot(.754,.002,1));
  const rect=(l,r,s,t,v,col)=>builder.addQuad('plasterClean',
    point(l,s,v),point(r,s,v),point(r,t,v),point(l,t,v),
    [0,0],[1,0],[1,1],[0,1],normal,col);
  // Keep the outside corners below both hips.
  rect(2.28,7.72,.47,2.52,.081,iron);
  const cell=paint('273949');
  for(let j=0;j<6;j++)for(let k=0;k<2;k++){
    const x=2.31+j*.9,y=.50+k;
    rect(x,x+.86,y,y+.96,.093,cell);
  }
}

function rail(f){
  const {box}=f;
  box(1.02,4.22,3.33,3.5,.001,.89,iron);
  box(1.02,4.22,4.25,4.31,.84,.89,pale);
  for(let j=0;j<14;j++){
    const u=1.04+j*.24;
    box(u,u+.032,3.5,4.25,.84,.89,pale);
  }
  for(const u of [1.02,4.18]){
    box(u,u+.04,4.25,4.31,.001,.84,pale);
    for(let j=0;j<4;j++)box(u,u+.04,3.5,4.25,j*.217,j*.217+.038,pale);
  }
}

export function renderHouseFront57(b,i,builder,base,dem,sectionWalls){
  const id=b.i,s=fronts[id+'_'+i];
  if(!s || !eligible(b) || Math.abs(s.h-b.h)>.005 || !b.p[i] ||
     (b.f?.[i]&1) || b.sectionWindows?.[i] || b.westGates?.[i] ||
     [...b.p[i],...b.p[(i+1)%b.p.length]].some((v,j)=>Math.abs(v-s.plan[j])>.002))return false;
  const f={...localFacade47(b,i,builder,base),base,b};
  const {box,L}=f;
  const wall=paint(s.plaster),plinth=paint(s.plinth),trim=paint(s.trim);
  const depth=u=>dem.surfaceAt(...f.at(u,0))-base;
  const panes=s.windows.map(([l,y,r,t])=>({l,b:y,r,t}));
  const gates=s.gates.map(([l,r,t,hex])=>({l,r,b:Math.min(depth(l),depth(r),depth((l+r)/2))-.04,t,colour:paint(hex)}));
  if(sectionWalls)sectionWalls[i]={tint:wall,street:true,exposed:true};
  if(id===3134||id===2841){
    porch(f,id,b.h,panes,wall,trim,plinth);
    return true;
  }
  const holes=[...panes,...gates];
  panel(f,0,L,Math.min(-3,...gates.map(q=>q.b-.12)),b.h,0,holes,wall);
  const line=id===2759?1.56:id===2657?1.38:id===2768?.79:id===2675?1.12:.52;
  let start=0;
  for(const q of gates){
    box(start,q.l,-.32,line,0,.012,plinth);
    start=q.r;
    gate(f,id,q);
  }
  box(start,L,-.32,line,0,.012,plinth);
  for(const q of panes){
    const parts=id===2671||id===2840?2:1;
    glass(f,q,0,trim,parts,id===2768);
    if(id===2768||id===2840||id===2671){
      const colour=id===2671?plinth:pale;
      box(q.l-.082,q.l,q.b-.08,q.t+.08,0,.028,colour);
      box(q.r,q.r+.082,q.b-.08,q.t+.08,0,.028,colour);
      box(q.l,q.r,q.t,q.t+.08,0,.028,colour);
    }
  }
  if(id===2660)collectors(f);
  if(id===2837)rail(f);
  if(id===2840)box(4.94,5.05,.17,4.14,.001,.128,trim);
  if(id===2759){
    // Later plaster fill visibly lighter than the surrounding render.
    box(2.93,4.04,1.94,3.18,0,.008,trim);
    box(L-.65,L-.56,.1,3.49,.001,.113,iron);
  }
  if(id===2767){
    for(const y of [2.4,4.68,5.83])box(1.08,L-.01,y,y+.38,.001,.018,paint('b8786c'));
    box(3.47,3.55,.09,6.78,.02,.105,dark);
  }
  return true;
}
