import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// The five fronts form one 17.45 m row in SRF1. At all five doors
// the apron is Y=-3.92, the upper metal strip Y=-1.20. Apply that
// 2.72 m interval to the game driveway (-3.68 at the middle).
// GKÚ/NLC shows the common roof. The eastern end under the tree is
// the same height as the others in the unobstructed pass 15 as well.
// [first X,Z, old eave, street edge, jambs in the edge's own frame].
const entries={
  2625:[318.6,449,2.8,2,.77,3.19],
  2631:[321.6,450.9,2.8,2,.54,2.97],
  2627:[324.6,452.8,2.8,2,.53,2.94],
  2637:[327.5,454.6,4.2,2,.47,2.91],
  2632:[327.3,461.5,4.2,3,.36,2.78]
};
const top=-.96;
const tankPlan=[[268.6,-147.6],[265.5,-150.2],[261.2,-144.6],[264.3,-142.1]];
function original(b){
  return !b.airborneRoof&&!b.zbgis&&!b.ho?.length&&!b.square&&!b.west&&
    b.rf?.m==='flat'&&b.p?.length===4&&Number.isFinite(b.yg);
}
function row(b,r){
  return b.c==='garage'&&original(b)&&b.p[0][0]===r[0]&&b.p[0][1]===r[1]&&
    !(b.f?.[r[3]]&1)&&b.photoGates?.[r[3]]?.length===1;
}
const compound=b=>original(b)&&tankPlan.every(([x,z],i)=>b.p[i][0]===x&&b.p[i][1]===z);
export function prepareYards68(models){
  for(const b of models){
    const r=entries[b.i];
    if(b.i===2416&&b.c==='garage'&&b.h===3.26&&b.estimate?.source==='scan'&&compound(b)){
      // The cadastral ring is the boundary fence, with open sky above
      // the plant. No garage, pitched roof or guessed equipment labels.
      Object.assign(b,{c:'industrial',h:1.96,estimate:{source:'scan',h:1.96},calibrated:false,
        surveyRidge:5.11,rise:3.15,yardTank68:true});
    }else if(r&&b.h===r[2]&&row(b,r)&&!b.surveyRidge){
      const h=+(top-.08-b.yg-.14).toFixed(3);
      if(h<2.54||h>2.73)continue;
      Object.assign(b,{h,garageEntry:r[3],estimate:{source:'scan',h},calibrated:false,
        surveyRidge:+(h+.08).toFixed(3),rise:.08,yardRow68:true});
    }
  }
}

const paint=s=>new Color('#'+s).toArray();
const cream=paint('e3dad5'),rust=paint('ab765e'),aluminium=paint('a39b90'),dark=paint('504942');
const iron=paint('606873'),silver=paint('aeb6bf'),milk=paint('e1e4e6'),slab=paint('aea99f');
const green=paint('536256');
// The pale vertical slats, shadow under the header and the small dark
// lock are visible in 2625_2, 2631_2, 2627_2, 2637_2 and 2632_3.
function garage(b,r,builder,base,dem){
  const [,,,entry,l,right]=r;
  for(let i=0;i<4;i++){
    const f=localFacade47(b,i,builder,base),{face,box,L}=f;
    if(i!==entry){face(0,L,-2,b.h,0,cream);continue;}
    const mid=(l+right)/2;
    const floor=dem.surfaceAt(...f.at(mid,0))-base-.025;
    const head=-1.62-base,d=-.285;
    const cells=[{l,r:right,b:floor,t:head}];
    perforatedWall(builder,[f.x,f.z],[f.a,f.c],f.n,L,base,-2,b.h,cells,cream);
    f.side(l,floor,head,d,0,1,aluminium);f.side(right,floor,head,d,0,-1,aluminium);
    f.slab(l,right,head,d,0,[0,-1,0],dark);f.slab(l,right,floor,d,0,[0,1,0],slab);
    face(l,right,floor,head,d,aluminium);
    const col=new Color().setRGB(...b.photoGates[i][0].map(t=>t/255),'srgb').toArray();
    const pitch=(right-l-.05)/26;
    for(let n=0;n<26;n++){
      const u=l+.025+n*pitch;
      face(u,u+pitch-.006,floor+.015,head-.035,d+.011,col);
    }
    box(mid-.032,mid+.032,floor+.64,floor+.72,d+.012,d+.046,dark);
    for(const [a,c] of [[0,l],[right,L]])face(a,c,-.75,.23,.012,rust);
    box(0,L,b.h-.104,b.h,-.04,.158,aluminium);
  }
  for(const [a,c,d] of [[0,1,2],[0,2,3]]){
    const q=[a,c,d].map(j=>b.p[j]);
    builder.addTri(b.r,...q.map(([x,z])=>[x,top,z]),...q.map(([x,z])=>[x/3,z/3]),[0,1,0],undefined,true);
  }
  for(let i=0;i<4;i++){
    const f=localFacade47(b,i,builder,base);
    f.face(0,f.L,b.h,b.h+.08,0,aluminium);
  }
}

// Passes 44 and 47. Match the latter after a local translation of
// (-1.22,-.26) in plan and -1.39 in Y. Independent radial fits to
// 334 and 201 points between 2.26 m and 3.99 m give .945 and .971 m.
// The domed cap contracts to r=.35 m near 5.06. The two open vertical
// assemblies top out at 4.06 and 3.47 m. Slat spacing is approximate.
function plant(b,builder,base){
  const f=localFacade47(b,1,builder,base);
  const pos=(u,y,v)=>f.p(u,y,v-4.04223);
  const box=(l,r,s,t,d,e,col)=>f.box(l,r,s,t,d-4.04223,e-4.04223,col);
  box(.4,6.83,-.96,.21,.4,3.79,slab);
  for(let i=0;i<4;i++){
    const g=localFacade47(b,i,builder,base),L=g.L;
    g.box(0,L,-.56,.19,-.12,0,slab);
    for(const h of [.28,1.08,1.89])g.box(0,L,h,h+.04,-.057,-.02,green);
    const n=Math.ceil(L/.157);
    for(let j=0;j<n;j++){
      const x=j*L/n;
      if(j%10===0)g.box(x,x+.05,.19,1.96,-.08,-.01,green);
      else{
        g.face(x,x+.014,.19,1.94,-.012,green);
        g.face(x,x+.014,.19,1.94,-.05,green);
      }
    }
  }
  // Square cluster at U=.74..1.91 and a thinner separate return
  // near U=3.0. Preserve the open gaps and the supports visible below.
  for(const [u,cols,height] of [[.78,4,4.04],[2.92,2,3.45]]){
    const right=u+(cols-1)*.31+.16;
    for(let j=0;j<cols;j++){
      const x=u+j*.31;
      for(let d=0;d<4;d++){
        const v=1.61+d*.315;
        box(x,x+.125,.21,height-.055,v,v+.164,silver);
        box(x-.04,x+.165,.44,height-.055,v+.068,v+.096,iron);
      }
    }
    for(const y of [.39,height-.055])box(u-.045,right,y,y+.055,1.535,2.82,iron);
  }
  const rings=[[.32,.67],[.42,.84],[.65,.96],[4.67,.96],[4.79,.925],[4.91,.73],[5.035,.42],[5.085,.245]];
  const pt=(a,[h,r])=>pos(4.93+Math.cos(a)*r,h,2.18+Math.sin(a)*r);
  const normal=(a,b,c)=>{
    const [x,y,z]=b.map((t,i)=>t-a[i]),[u,v,w]=c.map((t,i)=>t-a[i]);
    const n=[y*w-z*v,z*u-x*w,x*v-y*u],L=Math.hypot(...n);
    return n.map(t=>t/L);
  };
  box(4.4,5.46,.21,.325,1.66,2.7,iron);
  for(let j=0;j<24;j++){
    const a=j*Math.PI/12,c=(j+1)*Math.PI/12;
    for(let i=1;i<rings.length;i++){
      const q=[pt(a,rings[i-1]),pt(a,rings[i]),pt(c,rings[i]),pt(c,rings[i-1])];
      builder.addQuad('plasterClean',...q,[0,0],[0,1],[1,1],[1,0],normal(...q),milk);
    }
    const crown=rings.at(-1),bottom=rings[0];
    builder.addTri('plasterClean',pt(c,crown),pt(a,crown),pos(4.93,5.11,2.18),[0,0],[1,0],[.5,1],[0,1,0],milk);
    builder.addTri('plasterClean',pt(a,bottom),pt(c,bottom),pos(4.93,.32,2.18),[0,0],[1,0],[.5,1],[0,-1,0],iron);
  }
}
export function renderYards68(b,builder,base,dem,grid){
  const r=entries[b.i];
  if(b.i===2416&&b.yardTank68&&b.h===1.96&&b.surveyRidge===5.11&&b.c==='industrial'&&compound(b)){
    grid.addPolygon(b.p);plant(b,builder,base);return true;
  }
  if(!r||!b.yardRow68||!row(b,r)||b.garageEntry!==r[3]||Math.abs(base+b.h+.08-top)>.0001)return false;
  grid.addPolygon(b.p);
  garage(b,r,builder,base,dem);
  return true;
}
