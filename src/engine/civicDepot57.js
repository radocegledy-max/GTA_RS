import {Color} from 'three';
import {localFacade47,inset} from './retail47.js';
import {perforatedWall} from './facadePlan.js';
import {roofBox} from './rimava.js';
import {equipmentFrame56} from './civicEquipment56.js';

const grey=new Color('#979a9f').toArray(),red=new Color('#bd3935').toArray();
const up=[0,1,0],down=[0,-1,0],soffit=[.37,.37,.38],felt=[.24,.27,.29];

// Pass 9, edges 1_7 and 1_8. The first is a plain end wall. On the
// return the double doors sit 33 cm behind the wall, below two short
// upper lights. The garage projects further on the upper floor. Join
// each level to its visible corner without glazing the side of a gate.
export function renderDepotEnd57(b,i,builder,base,grid){
  if(b.i!==1||b.c!=='commercial'||b.h<7.8||b.rf?.m!=='flat'||b.p.length!==13||
    b.p[7][0]!==-880.2||b.p[8][1]!==1108.6||b.p[9][0]!==-890.4)return false;
  const edge=localFacade47(b,8,builder,base),gate=localFacade47(b,9,builder,base);
  const A=b.p[7],B=b.p[8],corner=edge.at(-.308,.956);
  const low=gate.at(.57745,1.38),high=gate.at(.52452,3.10);
  const frame=(l,r)=>localFacade47({p:[l,r]},0,builder,base);
  const y=b.h+.42,p=([x,z])=>[x,base+y,z];
  const cap=(u,v,w)=>builder.addTri('plasterClean',p(u),p(v),p(w),[0,0],[1,0],[0,1],up,felt);
  const plinth=new Color('#6d6a71').toArray();
  if(i===7){
    const f=frame(A,corner);
    f.face(0,f.L,-3,.72,0,plinth);
    f.face(0,f.L,.72,b.h,0,grey);
    f.face(0,f.L,b.h,y,0,undefined,'anthraciteMetal');
    cap(A,corner,B);
    grid?.addPolygon?.([A,corner,B]);
    return true;
  }
  const lower=frame(corner,low),upper=frame(corner,high);
  // U coordinates below are on the original BU edge; the fitted return
  // is V=.939-.056 U. The leaf split and frame width are estimates.
  const at=u=>(u+.308)*Math.hypot(1,.056);
  const doorway={l:at(1.34),r:at(3.12),b:.11,t:2.79,kind:'shop',lights:2,revealDepth:.346};
  const lights=[[.78,1.56],[2.08,2.60]].map(([l,r])=>({
    l:at(l),r:at(r),b:6.04,t:7.61,revealDepth:.27
  }));
  function wall(f,lo,hi,cuts){
    perforatedWall(builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,lo,hi,cuts,grey);
    for(const cell of cuts)inset(f,cell,b.i);
  }
  wall(lower,-3,4.23,[doorway]);
  wall(upper,4.23,b.h,lights);
  upper.face(0,upper.L,b.h,y,0,undefined,'anthraciteMetal');
  const {l,r}=doorway;
  lower.face(l,r,2.30,2.79,-.32,[.75,.76,.74]);
  lower.face(l+.063,r-.063,2.39,2.72,-.31,undefined,'winGlassModern');
  lower.face(0,l,-3,.72,.006,plinth);
  lower.face(r,lower.L,-3,.72,.006,plinth);
  // The cantilever already has an underside and a cap. Fill only the
  // return between its edge and the original eave.
  const tip=gate.at(0,3.10);
  cap(B,corner,high);cap(B,high,tip);cap(B,tip,b.p[9]);
  grid?.addPolygon?.([B,corner,low,gate.at(0,1.38),b.p[9]]);
  return true;
}

// Okružná 1884/118. The SRF1 strip outside edge 9 shows three planes,
// at U=32.5 (red centre), 33.75 (gates) and 35.6 (projecting wings).
// The six doors and the recessed central pair are from panorama 1_9.
// Four more window reveals can be followed at U=35.3, 0.3 m back
// from the wings. Heights relative to the existing door-head datum.
export function renderDepotFront57(b,f,base,dem,grid,cells){
  if(b.i!==1||b.c!=='commercial'||b.p.length!==13||b.h<7.8||b.rf?.m!=='flat'||f.L<29.3)return false;
  const {builder,at,L}=f,door=1.38,depth=3.1,beam=4.23,ledge=4.98,cap=b.h+.42;
  function wall(l,r,d,s,t,cuts,color){
    const w=localFacade47({p:[at(l,d),at(r,d)]},0,builder,base);
    const openings=cuts.map(cell=>({...cell,l:cell.l-l,r:cell.r-l}));
    perforatedWall(builder,[w.x,w.z],[w.a,w.c],w.n,r-l,base,s,t,openings,color);
    for(const cell of openings)inset(w,cell,b.i);
  }
  const floor=(l,r,v,e)=>[at(l,v),at(r,v),at(r,e),at(l,e)];
  const doors=cells.filter(c=>c.kind==='gate').map(c=>({
    ...c,b:dem.surfaceAt(...at((c.l+c.r)/2,door))-base-.04
  }));
  wall(0,L,door,-3,beam,doors,grey);
  // Only the small burgundy fields are legible, not their symbols.
  for(const u of [2.46,7.37,12.83,17.7,22.53,27.44])
    f.face(u-.13,u+.13,1.66,1.93,door-.113,new Color('#75354d').toArray());
  f.side(0,-3,beam,0,door,-1,grey);
  f.side(L,-3,beam,0,door,1,grey);
  grid?.addPolygon?.(floor(0,L,0,door));
  grid?.addCeiling?.(floor(0,L,door,depth),base+beam);
  f.slab(0,L,beam,door,depth,down,soffit);
  const a=10.49,c=19.83;
  wall(a,c,0,ledge,b.h,cells.filter(cell=>cell.kind!=='gate'),red);
  f.face(a,c,beam,ledge,depth,grey);
  f.slab(a,c,ledge,0,depth,up,felt);
  for(const [l,r,centres] of [[0,a,[2.67,7.88]],[c,L,[22.1,27.28]]]){
    wall(l,r,depth,beam,b.h,centres.map(x=>({l:x-1.21,r:x+1.21,b:5.86,t:7.45})),grey);
    f.side(l,beam,cap,0,depth,-1,grey);
    f.side(r,beam,cap,0,depth,1,grey);
    f.face(l,r,b.h,cap,depth,undefined,'anthraciteMetal');
    f.slab(l,r,cap,0,depth,up,felt);
  }
  // The red piers carry the cantilever. Keep the two middle doors clear.
  for(const [u,t] of [[5.04,b.h],[9.90,b.h],[19.65,ledge],[24.52,b.h]]){
    f.box(u-.154,u+.154,-2,beam,door,depth+.065,red);
    f.box(u-.154,u+.154,beam,t,depth-.01,depth+.065,red);
    grid?.addPolygon?.(floor(u-.154,u+.154,door,depth+.065));
  }
  return true;
}

// Photo 1_11. This is a deep stairwell, previously a flat shop window.
// The landings, sloping run and rear plane are distinct in SRF1 pass 9.
// Individual treads are interpolated between the measured levels. The
// ornate support and notice are reduced to their visible extents and hues.
export function renderDepotEntry57(b,outer,base,grid){
  if(b.i!==1||b.c!=='commercial'||b.p.length!==13||b.h<7.8||b.rf?.m!=='flat')return false;
  const {builder,at,L}=outer;
  const shift=.689,end=1.195;
  const f=localFacade47({p:[at(0,shift),at(L,end)]},0,builder,base);
  const c=hex=>new Color('#'+hex).toArray();
  const wall=c('87888e'),reveals=c('5a5660'),step=c('786f69'),dark=c('211e26');
  const l=4.25,r=6.43,back=-6.43,head=4.29,foot=.55;
  perforatedWall(builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,-3,b.h,[{l,r,b:foot,t:head}],wall);
  outer.side(0,-3,b.h,0,shift,-1,wall);
  outer.side(L,-3,b.h,0,end,1,wall);
  builder.addQuad('plasterClean',outer.p(0,b.h,0),outer.p(L,b.h,0),outer.p(L,b.h,end),outer.p(0,b.h,shift),
    [0,0],[L/4,0],[L/4,end/4],[0,shift/4],up,felt);
  f.side(l,foot,head,back,0,1,reveals);f.side(r,foot,head,back,0,-1,reveals);
  f.slab(l,r,head,back,0,down,dark);f.face(l,r,1.87,head,back,dark);
  f.slab(l,r,foot,-2.14,0,up,step);
  for(let j=0;j<8;j++){
    const d=-2.14-j*.29,y=foot+j*.165;
    f.face(l,r,y,y+.165,d,step);
    f.slab(l,r,y+.165,d-.29,d,up,step);
  }
  f.slab(l,r,1.87,back,-4.46,up,reveals);
  f.box(l,r,-.12,.33,-.011,.36,step);
  f.face(l,r,.33,foot,.012,step);
  f.box(2.94,3.53,2.72,3.53,-.01,.47,dark);
  f.box(3.04,3.48,3.53,4.39,-.01,.37,c('979294'));
  f.box(3.04,3.23,4.39,4.76,-.01,.37,c('979294'));
  f.box(6.77,7.47,2.69,3.54,-.01,.05,c('cdcad2'));
  f.face(6.78,7.46,2.83,3.12,.06,c('34486f'));
  f.face(7.01,7.18,3.24,3.46,.06,c('906676'));
  const line=at(0,0),other=at(L,0);
  grid?.addPolygon?.([line,at(0,shift),at(L,end),other]);
  grid?.addPolygon?.([f.at(l,0),f.at(l,.36),f.at(r,.36),f.at(r,0)]);
  return true;
}

// The ortho shows two square recesses and a 2 by 2 bank of skylights
// in each. The interior decks are hidden from the street scanner so
// their vertical position is estimated from the lower roof at 1_9.
export function depotRecesses57(b,builder,top){
  if(b.i!==1||b.c!=='commercial'||b.p.length!==13||b.h<7.8||b.rf?.m!=='flat'||b.ho?.length)return b.ho||[];
  const f=equipmentFrame56(b,6),{x,z,dx,dz}=f;
  const map=(u,v)=>[x+dx*u-dz*v,z+dz*u+dx*v];
  const base=top-b.h+4.98;
  return [14.85,34.36].map(v=>{
    const corners=[[13.2,v-4.54],[23.74,v-4.54],[23.74,v+4.54],[13.2,v+4.54]].map(p=>map(...p));
    for(let i=0;i<4;i++){
      const a=corners[i],c=corners[(i+1)%4],len=Math.hypot(c[0]-a[0],c[1]-a[1]);
      const pt=(p,y)=>[p[0],y,p[1]];
      builder.addQuad('plasterClean',pt(a,base),pt(c,base),pt(c,top+.08),pt(a,top+.08),
        [0,0],[len/4,0],[len/4,1],[0,1],[(a[1]-c[1])/len,0,(c[0]-a[0])/len],grey);
    }
    const box=(u,v,w,d,lo,hi,k,col)=>roofBox(builder,f,u,v,base+lo,base+hi,w,d,k,col);
    box(18.47,v,10.54,9.08,-.14,0,'plasterClean',felt);
    for(const u of [15.51,21.43])for(const offset of [-1.24,1.24]){
      box(u,v+offset,1.38,1.98,0,.26,'anthraciteMetal');
      box(u,v+offset,1.2,1.78,.26,.34,'winGlassModern');
    }
    return corners;
  });
}
