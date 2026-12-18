import earcut from 'earcut';
import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

const c=h=>new Color('#'+h).toArray();
const pale=c('e7e5df'),sand=c('b09c95'),rust=c('aa372f'),gold=c('ffca6c');
const iron=c('aab0b5'),azure=c('727e96'),black=c('202228'),panel=c('494a50'),lead=c('555358');
const sites={
  3108:['commercial',10,475.2,-187.3],
  3155:['house',4,408.9,565.6],
  2777:['house',4,204.9,434.2],
  2788:['house',7,234.8,352.1]
};
function match(b){
  const r=sites[b.i];
  return r&&!b.zbgis&&!b.ho?.length&&!b.airborneRoof&&!b.square&&
    b.c===r[0]&&b.p?.length===r[1]&&b.p[0][0]===r[2]&&b.p[0][1]===r[3];
}
export function preparePlant62(models){
  for(const b of models)if((b.i===3108||b.i===2777)&&match(b)){
    // 3108: the dark two-storey block rises above the continuous shop
    // fascia. The sky-coloured returns behind its edge are absent from
    // both cross-views of the single-storey strip and the HRES plan.
    b.h=b.i===3108?6.26:3.34;
    b.surveyRidge=b.i===3108?7.64:8.61;
    b.rise=+(b.surveyRidge-b.h).toFixed(2);
    b.estimate={source:'scan',h:b.h};
    b.calibrated=false;
    b.rf={m:'flat'};b.front62=true;
  }
}
function window(f,{l,r,b,t,n=1,shop,white,solid}){
  f.side(l,b,t,-.16,0,1,lead);f.side(r,b,t,-.16,0,-1,lead);
  f.slab(l,r,t,-.16,0,[0,-1,0],lead);f.slab(l,r,b,-.16,0,[0,1,0],iron);
  f.face(l,r,b,t,-.16,white?pale:black);
  if(solid)return;
  for(let i=0;i<n;i++){
    const a=l+.046+(r-l)*i/n,d=l-.046+(r-l)*(i+1)/n;
    f.face(a,d,b+.082,t-.082,-.149,undefined,shop?'shopGlass':'winGlassModern');
  }
}
function wall(f,base,height,cells,col){
  perforatedWall(f.builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,-3,height,cells,col);
  for(const o of cells)window(f,o);
}
const box=(l,r,b,t,n=1)=>({l,r,b,t,n});
const shop=(l,r,b,t,n)=>({...box(l,r,b,t,n),shop:true});
const lower=(f,dem,base,x)=>dem.surfaceAt(...f.at(x,0))-base-.045;
function joint(f,y,cells){
  let x=0;
  for(const o of cells.filter(o=>o.b<y+.018&&o.t>y).sort((a,b)=>a.l-b.l)){
    if(x<o.l)f.face(x,o.l,y,y+.018,.006,black);
    x=o.r;
  }
  if(x<f.L)f.face(x,f.L,y,y+.018,.006,black);
}
// Thin strips let fixed lettering survive the mesh export. Only
// visibly legible words, no inferred business names or contact data.
const paths={
  R:'0006 0636 3645 4544 4433 3303 2340', E:'0006 0646 0333 0040',
  Š:'4606 0603 0343 4340 4000 1827 2738', T:'0646 2620',
  A:'0004 0426 2644 4440 0242', U:'0601 0110 1030 3041 4146',
  I:'2620 1636 1030', C:'4606 0600 0040', O:'0006 0646 4640 4000',
  N:'0006 0640 4046', S:'4606 0603 0343 4340 4000', K:'0600 4603 0330',
  D:'0006 0636 3645 4541 4130 3000',P:'0006 0646 4643 4303', V:'0620 2046', Y:'0623 2346 2320', L:'0600 0040'
};
paths.Í=paths.I+' 2738';paths.Á=paths.A+' 2738';paths.Č=paths.C+' 1827 2738';paths.É=paths.E+' 2738';
function label(f,text,x,y,unit,ink,d=.126){
  x-=(6*text.length-2)*unit/2;
  for(const char of text){
    for(const stroke of paths[char].split(' ')){
      const [i,j,k,h]=[...stroke].map(Number),du=k-i,dv=h-j,s=.48*unit/Math.hypot(du,dv);
      const p=(u,v,o)=>f.p(x+u*unit+dv*s*o,y+v*unit-du*s*o,d);
      f.builder.addQuad('plasterClean',p(i,j,1),p(k,h,1),p(k,h,-1),p(i,j,-1),
        [0,0],[1,0],[1,1],[0,1],f.n,ink);
    }
    x+=unit*6;
  }
}

// 1778482087.898294. The upper central window has no counterpart
// below it. The two smaller end windows are single-leaf.
function office(f,base,dem){
  const cells=[];
  for(const [l,r,n]of [[4.8,5.69,1],[6.71,8.52,2],[12.97,14.77,2],[16.51,17.42,1]])
    cells.push(box(l,r,1.48,2.93,n),box(l,r,4.76,6.21,n));
  cells.push(box(9.27,11.07,4.76,6.21,2));
  cells.push({...box(1.13,2.57,.14,2.34),solid:true});
  cells.push({...box(4.81,5.65,lower(f,dem,base,5.2),.75),solid:true});
  wall(f,base,7.64,cells,panel);
  for(let j=0;j<16;j++)joint(f,.045+.475*j,cells);
  for(const x of [4.76,5.71,6.68,8.55,9.23,11.1,12.93,14.8,16.47,17.46])
    f.face(x,x+.016,-.3,7.63,.01,black);
  f.box(0,f.L,7.55,7.64,-.02,.08,black);
  f.box(.03,3.37,-1,.145,-.01,.68,iron);
  f.box(.12,3.28,1.2,1.24,.57,.61,iron);
  for(const x of [.12,.55,2.55,3.24])f.box(x,x+.04,.14,1.2,.57,.61,iron);
  f.box(.96,2.72,2.32,2.4,-.01,.49,black);
}
// 1778481765.599288. Short red/yellow transom panels occupy only
// the upper glazing. No photographic objects or pavement on the wall.
function windows(f,base,dem){
  const ranges=[[.42,4.21,3],[7.38,11.08,3],[13.31,17.08,3],[19.25,22.94,3],
    [25.2,29.03,3],[31.07,36.4,4],[37.87,40.69,2]];
  const cells=ranges.map(([l,r,n])=>shop(l,r,lower(f,dem,base,(l+r)*.5),3.48,n));
  wall(f,base,6.26,cells,pale);
  f.box(0,f.L,3.5,3.61,-.015,.38,black);
  f.box(0,f.L,6.17,6.26,-.016,.087,iron);
  f.face(0,f.L,5.09,5.11,.007,iron);
  for(const {l,r,b,n}of cells){
    const w=(r-l)/n;
    f.face(l,r,2.14,2.27,-.12,black);
    if(l<12)continue;
    for(let i=0;i<n;i++){
      const a=l+i*w+.06,d=l+(i+1)*w-.06;
      f.face(a,d,2.33,3.36,-.108,rust);
      if(l<37)f.face(a,d,2.69,3.34,-.099,gold);
      if(l>30&&l<37){
        f.face(a,d,b+.09,2.09,-.108,i%2?rust:brick);
        f.face(a,d,1.1,1.35,-.091,gold);
      }
    }
  }
}
const brick=c('722d24');
function station(b,i,f,base,dem){
  if(i===3)office(f,base,dem);
  else if(i===8)windows(f,base,dem);
  else if(i===6){
    // 1778482182.539330. Recessed entrance with a glazed grille above.
    wall(f,base,b.h,[shop(.21,4.34,lower(f,dem,base,3.52),3.58,4)],pale);
    f.box(.33,3.39,2.37,3.55,-.03,.095,rust);
    label(f,'ČÍNSKA',1.86,3.01,.052,gold);
    label(f,'REŠTAURÁCIA',1.86,2.48,.041,gold);
    f.slab(0,f.L,3.86,0,3.83,[0,-1,0],undefined,'glassCurtain');
    for(let j=0;j<=5;j++){
      f.box(0,f.L,3.74,3.87,j*.754,j*.754+.05,black);
      const x=j*(f.L-.05)/5;
      f.box(x,x+.05,3.73,3.87,0,3.81,black);
    }
  }else if(i===4){
    const cells=[box(7.5,8.47,4.76,6.21),shop(7.45,9.23,lower(f,dem,base,8.35),2.93,2),
      box(10.03,11.78,4.76,6.21,2),shop(10.07,12.01,.37,2.93,2)];
    for(const [a,d,n]of [[14.51,17.53,3],[17.71,22.07,4],[22.24,25.9,3]])
      cells.push(shop(a,d,.15,3.48,n));
    wall(f,base,b.h,cells,pale);
    f.face(0,7.4,-2,b.h,.009,panel);
    f.box(13.71,14.01,-.4,6.15,-.02,.08,rust);
    f.box(14,f.L,3.5,3.61,-.01,.38,black);
  }else if(i===9){
    wall(f,base,b.h,[],pale);
    f.face(.5,5.95,2.74,5.97,.018,c('49756c'));
    f.face(5.97,16.39,2.74,6.22,.018,c('b31042'));
    f.face(16.42,f.L,2.74,5.97,.018,panel);
    f.box(0,f.L,2.44,2.74,-.01,1.18,iron);
  }else if(i===2){
    f.face(0,f.L,-3,b.h,0,pale);
  }else return false;
  return true;
}
function blueFront(f,base,b,dem){
  // 1776946170.878946. Three upper pairs. The right pair on the
  // ground floor is partly hidden by a parked vehicle in the photo.
  const cells=[];
  for(const x of [2.41,6.01,9.59]){
    cells.push(box(x-.61,x+.61,3.91,5.21,2));
    if(x!==6.01)cells.push(box(x-.61,x+.61,.97,2.42,2));
  }
  cells.push({...box(5.54,6.48,lower(f,dem,base,6),2.41),solid:true});
  wall(f,base,b.h,cells.map(o=>({...o,white:true})),azure);
  for(const o of cells)if(!o.solid)f.box(o.l-.05,o.r+.05,o.b-.058,o.b,-.135,.071,iron);
  f.face(5.66,6.36,1.54,2.32,-.13,undefined,'winGlassModern');
  f.box(4.62,8.03,2.65,2.78,-.01,1.56,lead);
  for(const x of [4.72,7.88])f.box(x,x+.074,2.49,2.66,-.02,1.56,black);
}
function studio(f,base,dem){
  // 1778490919.491632. The pale double doors separate the first slot
  // and the other pair. No phone number or guess at the owner's name.
  const cells=[box(5.04,7.04,1.67,2.36),shop(8.27,10.11,lower(f,dem,base,9.2),2.05,2),
    box(11.69,13.66,1.67,2.36),box(15.41,17.41,1.67,2.36)];
  wall(f,base,3.34,cells.map(o=>({...o,white:true})),pale);
  f.face(8.35,10.03,cells[1].b+.04,.8,-.094,pale);
  f.box(.03,4.34,.34,3.25,-.01,.07,black);
  label(f,'TATTOO',2.93,2.22,.071,gold);
  f.face(1.03,2.69,1.59,1.75,.108,gold);
  f.builder.addTri('plasterClean',f.p(.57,1.67,.11),f.p(1.26,1.27,.11),f.p(1.26,2.07,.11),
    [0,0],[1,0],[1,1],f.n,gold);
}
function shopfront(f,base,dem){
  // 1776946596.514031. Entry between two full-height poster fields.
  const floor=lower(f,dem,base,3.1);
  const cells=[shop(.4,2.03,.84,3.39,1),shop(2.28,3.82,floor+.37,3.39,1),
    shop(4.01,5.77,.84,3.39,1),box(5.96,7.26,1.42,3.33)];
  wall(f,base,5.74,cells.map(o=>({...o,white:true})),sand);
  f.box(2.08,3.98,floor-.31,floor+.18,-.01,.73,lead);
  f.box(2.08,3.98,floor+.18,floor+.37,-.01,.38,iron);
  f.box(0,f.L,4.19,4.29,-.01,.21,lead);
  label(f,'PRACOVNÉ',4.85,3.69,.041,black);
  label(f,'ODEVY',6.73,3.69,.04,black);
}
export function renderPlantFace62(b,i,builder,base,dem){
  if(!match(b)||b.f?.[i]&1)return false;
  const f=localFacade47(b,i,builder,base);
  if(b.i===3108&&b.front62)return station(b,i,f,base,dem);
  if(b.i===3155&&i===2&&b.h===5.6)blueFront(f,base,b,dem);
  else if(b.i===2777&&b.front62&&i===1)studio(f,base,dem);
  else if(b.i===2777&&b.front62&&(i===0||i===2))f.face(0,f.L,-3,b.h,0,pale);
  else if(b.i===2788&&i===3&&b.h===5.74)shopfront(f,base,dem);
  else return false;
  return true;
}
const mid=(a,b,t=.5)=>a.map((v,k)=>v+(b[k]-v)*t);
const xyz=([x,z],h)=>[x,h,z];
function cap(builder,p,h,key,col){
  const idx=earcut(p.flat());
  for(let i=0;i<idx.length;i+=3){
    const tri=idx.slice(i,i+3).map(j=>p[j]);
    builder.addTri(key,...tri.map(([x,z])=>[x,h,z]),...tri.map(([x,z])=>[x/4,z/4]),[0,1,0],col,true);
  }
}
function stationRoof(b,builder,base,key,rgb){
  // Dark seam runs across the short dimension 13.9 m from the end.
  const p=b.p,t=b.surveyRidge,a=mid(p[2],p[3],.473),d=mid(p[4],p[5],13.9/26.74);
  const low=[p[0],p[1],p[2],a,d,...p.slice(5)],high=[a,p[3],p[4],d];
  cap(builder,low,base+b.h,key,rgb);
  cap(builder,high,base+t,key,rgb);
  for(const i of [0,2,3]){
    const f=localFacade47({p:high},i,builder,base);
    f.face(0,f.L,b.h,t,0,panel);
  }
  // Three square lights on the long deck and a 2 by 3 panel array
  // on the dark end. The racking thickness cannot be read from HRES.
  const f=localFacade47(b,0,builder,base);
  for(const u of [15.48,27.56,39.68]){
    f.box(u-.95,u+.95,b.h-.015,b.h+.15,-7.41,-5.51,iron);
    f.box(u-.87,u+.87,b.h+.15,b.h+.23,-7.33,-5.59,pale);
  }
  // Two sets of returns immediately behind the array at V=15.2–16.5.
  // The equipment is visible above the left end of 3108_3. The thin
  // isolated column at U=62.1 is recorded as a mast, not as the roof.
  for(const u of [69.55,70.99]){
    f.box(u-.32,u+.32,t-.01,9.12,-5.88,-4.76,iron);
    f.box(u-.36,u+.36,9.12,9.26,-5.92,-4.72,panel);
    for(let i=0;i<5;i++)f.face(u-.24,u+.24,8.29+.12*i,8.324+.12*i,-4.74,lead);
  }
  builder.antennaPass?.(true);
  f.box(62.06,62.2,t-.01,13.26,-11.33,-11.19,iron);
  builder.antennaPass?.(false);
  const g=localFacade47({p:[f.at(70.48,-9.3),f.at(71.01,-8.45)]},0,builder,base);
  for(let i=0;i<3;i++)for(let j=0;j<2;j++){
    const u=i*1.63-2.44,v=j*1.03-1.02;
    g.box(u,u+1.6,t-.01,t+.11,v,v+1,iron);
    g.box(u+.04,u+1.56,t+.11,t+.152,v+.04,v+.96,c('344152'));
  }
}
function studioRoof(b,builder,base,pitch){
  const p=b.p,h=b.h,t=b.surveyRidge;
  const a=mid(p[0],p[1]),d=mid(p[2],p[3]);
  const v=(q,k=h)=>xyz(q,base+k);
  pitch(v(p[1]),v(p[2]),v(d,t));pitch(v(p[1]),v(d,t),v(a,t));
  pitch(v(p[3]),v(p[0]),v(a,t));pitch(v(p[3]),v(a,t),v(d,t));
  const g=localFacade47(b,0,builder,base);
  builder.addTri('plasterClean',v(p[0]),v(p[1]),v(a,t),[0,0],[1,0],[.5,1],g.n,pale);
  // One high opening in the photographed gable 2777_2.
  const f=localFacade47(b,2,builder,base);
  const k=5.81,cut=f.L*.5*(k-h)/(t-h);
  const J=f.p(cut,k,0),K=f.p(f.L-cut,k,0);
  for(const [x,y,z]of [[v(p[2]),J,f.p(cut,h,0)],[v(p[3]),f.p(f.L-cut,h,0),K],[J,K,v(d,t)]])
    builder.addTri('plasterClean',x,y,z,[0,0],[1,0],[.5,1],f.n,pale);
  const light=box(3.47,5.51,5.03,5.66,5);
  perforatedWall(builder,f.at(cut,0),[f.a,f.c],f.n,f.L-2*cut,base,h,k,
    [{...light,l:light.l-cut,r:light.r-cut}],pale);
  window(f,light);
  const street=localFacade47(b,1,builder,base);
  for(const u of [6.24,12.58]){
    // Dormers are narrower and set farther back than the shop below.
    street.box(u-1.1,u+1.1,4.18,6.45,-2.83,-1.03,lead);
    street.box(u-1.22,u+1.22,6.45,6.55,-2.93,-.9,black);
    street.face(u-1.01,u+1.01,5.63,6.38,-1.014,undefined,'winGlassModern');
  }
}
export function renderPlantRoof62(b,builder,top,pitch,key=b.r,rgb){
  if(!b.front62||!match(b))return false;
  const base=top-b.h;
  if(b.i===3108)stationRoof(b,builder,base,key,rgb);
  else if(b.i===2777)studioRoof(b,builder,base,pitch);
  else return false;
  return true;
}
