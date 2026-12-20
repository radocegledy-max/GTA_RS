import {Color} from 'three';
import earcut from 'earcut';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

const paint=h=>new Color('#'+h).toArray();
const pink=paint('c8afa6'),cream=paint('ded5c7'),cement=paint('887d78'),grey=paint('878485');
const black=paint('262329'),brown=paint('543632'),red=paint('973e3a'),green=paint('396960');
const blue=paint('a2abb9'),dark=paint('343541'),glass=paint('b8c2c8'),ivory=paint('e1dcce');
const bricks=['c76e4d','da8f69','da805d','ce7751'].map(paint);
const matches=b=>b?.c==='house'&&!b.ho?.length&&!b.airborneRoof&&!b.square&&!b.west&&
  (b.i===2599&&b.p?.length===14&&b.p[9][0]===446&&b.p[9][1]===511.5||
   b.i===3159&&b.p?.length===8&&b.p[0][0]===461.9&&b.p[0][1]===512.1);

// Both parcels have the same continuous deck. The fascia is at about
// +1.20 in scene coordinates along the street and +1.52 at the rear.
// These are separate buildings with their own ground levels and IDs.
const length=Math.hypot(5.8,4.1);
const depth=([x,z])=>((z-511.5)*5.8-(x-446)*4.1)/length;
const deck=p=>1.52+.0355*depth(p);
const lean=p=>-3.41+4.145-.31*depth(p);
export function prepareCourt90(models){
  for(const b of models) {
    if(!matches(b)||!Number.isFinite(b.yg))continue;
    b.h=(b.i===2599?4.61:4.8);
    b.surveyRidge=deck(b.p[b.i===2599?9:1])-(b.yg+.14);
    b.rise=b.surveyRidge-b.h;
    b.rf={m:'flat'};b.r='roofBitumen';
    b.court90=true;b.calibrated=false;
    b.estimate={source:'scan',h:b.h};
  }
}
function roof(builder,ring,y,key,color){
  const indices=earcut(ring.flat());
  const points=ring.map(p=>[p[0],y(p),p[1]]);
  for(let i=0;i<indices.length;i+=3){
    const tri=indices.slice(i,i+3).map(j=>points[j]);
    const uv=tri.map(([x,,z])=>[(x-446)/3,(z-511.5)/3]);
    builder.addTri(key,...tri,...uv,[0,1,0],color,true);
  }
}
function wall(f,base,hl,hr,cells,color){
  const top=Math.min(hl,hr);
  if(cells.length)perforatedWall(f.builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,-2,top,cells,color);
  else f.face(0,f.L,-2,top,0,color);
  if(Math.abs(hl-hr)>1e-6){
    f.builder.addTri('plasterClean',f.p(0,top,0),f.p(f.L,top,0),f.p(hl>hr?0:f.L,Math.max(hl,hr),0),
      [0,0],[1,0],[0,1],f.n,color);
  }
  for(const {l,r,b,t,d} of cells){
    f.side(l,b,t,d,0,1,cement);f.side(r,b,t,d,0,-1,cement);
    f.slab(l,r,t,d,0,[0,-1,0],cement);f.slab(l,r,b,d,0,[0,1,0],cement);
    f.face(l,r,b,t,d,dark);
  }
}
const hole=(l,r,b,t,d=-.14)=>({l,r,b,t,d});
function grille(f,cell){
  const {l,r,b,t,d}=cell;
  f.face(l+.05,r-.05,b+.05,t-.05,d+.01,brown);
  f.face(l+.065,r-.065,t-.38,t-.05,d+.02,glass,'winGlassModern');
  for(const u of [l,r-.045])f.box(u,u+.045,b,t,d,.035,black);
  for(let u=l+.135;u<r-.09;u+=.143)f.box(u,u+.018,b,t,-.008,.023,black);
  for(const y of [b,b+.8,t-.44,t-.038])f.box(l,r,y,y+.038,-.007,.043,black);
}
function rear(f,base,dem){
  // 2599_9. No book display or clear glass in the old, bricked-up opening.
  const gate=hole(4.76,5.83,dem.surfaceAt(...f.at(5.3,.04))-base+.08,2.88,-.18);
  wall(f,base,4.93,4.93,[hole(1.95,3.01,2.06,3.83,-.095),gate],pink);
  grille(f,gate);
  f.face(1.96,3,2.07,3.82,-.084,cream);
  for(let n=0;n<7;n++){
    const y=2.08+n*.247;
    for(let i=0;i<3;i++){
      const u=1.97+i*.52-(n%2)*.26;
      const l=Math.max(u,1.97),r=Math.min(u+.505,2.99);
      if(r>l)f.face(l,r,y,y+.232,-.073,bricks[(n+i)%4]);
    }
  }
  f.box(1.91,3.05,2.02,2.08,-.05,.066,grey);
  f.box(3.42,4.1,1.59,2.49,.005,.066,cream);
  f.face(3.46,4.06,1.63,2.45,.071,red);
  f.box(.97,1.41,3.38,3.78,.002,.088,ivory);
  f.box(.95,1.43,3.75,3.8,.002,.11,grey);
}
function street(f,base,a,b){
  // The merged SRF1 reveals a recessed band, interrupted at the six
  // green uprights. Sign copy and the interior behind the glazing are unknown.
  const runs=[[3.89,6.78],[7.24,9.79],[10.23,12.85],[13.31,15.74],[17.74,18.63],[19.15,21.91]];
  wall(f,base,a,b,runs.map(([l,r])=>hole(l,r,.83,3.29,-.21)),grey);
  for(const [l,r] of runs){
    f.face(l+.03,r-.03,.88,3.25,-.195,glass,'winGlassModern');
    f.box(l,r,.83,.90,-.21,.028,green);
    f.box(l,r,3.22,3.29,-.21,.028,green);
    for(const x of [l,r-.044])f.box(x,x+.044,.83,3.29,-.21,.028,green);
  }
  for(const u of [3.71,7.01,10.01,13.07,18.89,22.15])f.box(u-.12,u+.12,.64,3.43,0,.065,green);
  f.box(.03,f.L-.03,3.77,3.91,.004,.22,dark);
}
function sideEntry(f,base,a,b,dem,grid){
  // Edge 3159_4. Two leaves with an independent overlight. The painted
  // signs are too small to transcribe. The steps are on the right return.
  const bottom=dem.surfaceAt(...f.at(2.2,.36))-base+.465;
  wall(f,base,a,b,[hole(.09,1.57,bottom,2.96),hole(.055,1.6,3.28,3.93)],grey);
  f.face(.09,1.56,3.30,3.90,-.126,glass,'winGlassModern');
  f.box(.799,.848,3.27,3.92,-.13,-.06,dark);
  for(const u of [.115,.835]){
    f.face(u,u+.70,bottom+.025,2.93,-.126,paint('565f60'));
    f.box(u+.04,u+.66,bottom+.078,2.84,-.121,-.106,paint('5d6563'));
  }
  f.box(.785,.825,1.74,1.98,-.10,.009,black);
  f.box(.015,1.68,-.31,bottom,-.03,.47,cement);
  f.box(1.68,1.94,-.31,bottom-.155,.01,.46,cement);
  f.box(1.94,2.20,-.31,bottom-.31,.01,.46,cement);
  const [x,z]=f.at(1.1,.235);
  grid?.addOrientedBox?.(x,z,1.1,.235,Math.atan2(-f.c,f.a));
}

export function renderCourt90(b,builder,base,dem,key,rgb,grid){
  if(!b.court90||!matches(b))return false;
  const p=b.p,f=i=>localFacade47(b,i,builder,base);
  const height=q=>deck(q)-base;
  if(b.i===3159){
    roof(builder,p,deck,key,rgb);
    // SRF1 through the transverse roof panel, also visible on 3159_4.
    // The replaceable face is a single adstudio slot, rs_3159_7.
    const supports=f(7);
    builder.antennaPass?.(true);
    for(const v of [-2.46,-.64])supports.box(1.65,1.73,4.76,5.34,v-.04,v+.04,dark);
    builder.antennaPass?.(false);
    for(let i=1;i<8;i++){
      const a=height(p[i]),c=height(p[(i+1)%p.length]),g=f(i);
      if(i===4)sideEntry(g,base,a,c,dem,grid);
      else wall(g,base,a,c,[],grey);
      if(i>=2)g.box(0,g.L,Math.min(a,c)-.16,Math.min(a,c)-.06,0,.12,dark);
    }
    return true;
  }
  const end=p[2].map((x,i)=>x+(p[3][i]-x)*(-depth(p[2])/(depth(p[3])-depth(p[2]))));
  const aft=f(9),join=aft.at(-5.98,0);
  const lower=()=>base+4.21;
  roof(builder,[p[0],p[1],p[2],end,...p.slice(9)],deck,key,rgb);
  roof(builder,[end,p[3],p[4],p[5],join],lower,key,rgb);
  // 2599_7. The small metal lean-to descends towards the courtyard.
  roof(builder,[join,...p.slice(5,10)],lean,'roofStanding85',blue);
  for(let u=-5.9;u<-.04;u+=.195){
    const vEnd=u< -4.1?2.59:2.86;
    const seam=(x,v)=>aft.p(x,4.158-.31*v,v);
    builder.addQuad('plasterClean',seam(u,.02),seam(u+.032,.02),seam(u+.032,vEnd),seam(u,vEnd),
       [0,0],[1,0],[1,1],[0,1],[0,1,0],blue);
  }
  const piece=(a,c)=>localFacade47({p:[a,c]},0,builder,base);
  for(const i of [0,10,11,12,13])wall(f(i),base,height(p[i]),height(p[(i+1)%14]),[],pink);
  wall(piece(p[2],end),base,height(p[2]),4.93,[],pink);
  wall(piece(end,p[3]),base,4.21,4.21,[],pink);
  street(f(1),base,height(p[1]),height(p[2]));
  const grilleDoor=hole(.75,1.82,dem.surfaceAt(...f(3).at(1.28,.04))-base+.08,2.97,-.19);
  wall(f(3),base,4.21,4.21,[grilleDoor],pink);
  grille(f(3),grilleDoor);
  f(3).box(.56,2.14,3.22,3.52,.005,.06,cream);
  f(3).box(0,f(3).L,4.04,4.18,0,.155,brown);
  wall(f(4),base,4.21,4.21,[],pink);
  for(let i=5;i<=8;i++)wall(f(i),base,lean(p[i])-base,lean(p[i+1])-base,[],pink);
  const step=piece(p[5],join);
  step.face(0,step.L,lean(join)-base,4.21,0,pink);
  builder.addTri('plasterClean',step.p(0,lean(p[5])-base,0),step.p(step.L,lean(join)-base,0),
    step.p(0,lean(join)-base,0),[0,0],[1,0],[0,1],step.n,pink);
  rear(aft,base,dem);
  const gap=piece(end,p[9]);
  gap.face(0,gap.L,4.13,4.93,0,pink);
  for(const g of [gap,aft]){
    g.box(0,g.L,4.54,4.75,.001,.63,cement);
    g.box(0,g.L,4.75,4.88,0,.70,grey);
    g.box(0,g.L,4.84,4.93,.64,.76,dark);
  }
  return true;
}
