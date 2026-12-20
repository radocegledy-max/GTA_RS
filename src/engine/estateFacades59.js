import {localFacade47} from './retail47.js';

const burgundy=[.261,.045,.052],lemon=[.809,.63,.40],salmon=[.553,.121,.109];
const pastel=[.54,.675,.331],rose=[.819,.586,.493],rim=[.83,.81,.76],baseTint=[.247,.193,.162];
const window59=(x,w,y,t,axis,row=0)=>({l:x-w/2,r:x+w/2,b:y,t,axis,row,kind:'window',
  source:'survey',deck:0,balcony:false});

// Školská 30/32. Frame 1776946208.555492, 36 px/m, 2613_11.
// Retain the old row and axis indices for building inspection.
export function skolska59(b,i,bays,L,H,stripe){
  if(b.i!==2613||i!==11||b.series?.floors!==3||H<11.2||L<35.6)return;
  stripe(0,L,0,1.71,baseTint);
  stripe(0,L,1.71,2.28,salmon);
  for(const x of [9.07,26.36])stripe(x-1.21,x+1.21,2.28,H,salmon);
  const x=[2.09,5.75,9.07,12.49,16.20,19.36,23.01,26.36,29.89,33.48];
  const cells=bays.filter(q=>q.row>=0).map(q=>{
    const j=q.axis,y=2.24+2.99*q.row;
    if([0,4,5,9].includes(j)){
      const glazed=j===5&&q.row===0;
      return {...window59(x[j],2.52,y,y+2.42,j,q.row),deck:3.11,balcony:true,loggia59:true,glazed};
    }
    const wide=j!==2&&j!==7;
    return {...window59(x[j],wide?2.12:1.41,y+.84,y+2.36,j,q.row),triple59:wide};
  });
  // Only bays with visible basement lights. The end trees hide the rest.
  for(const [j,u] of [5.26,6.32,18.64,19.77,22.36,23.47,30.23].entries())
    cells.push({...window59(u,.68,1.22,1.56,-1-j,-1),cellar:true});
  return {paint:lemon,bays:cells};
}
export function schoolBay59(b,i,c,builder,base,box,trim,glass){
  if(c.triple59){
    for(const a of [c.l+.72,c.r-.72])box(trim,a,(c.t+c.b)/2,-.051,.055,c.t-c.b,.078);
    return false;
  }
  if(!c.loggia59)return false;
  const f=localFacade47(b,i,builder,base),{l,r,b:y,t}=c,x=(l+r)/2;
  const d=-1.05,w=c.deck;
  f.face(l,r,y,t,d,lemon);
  f.side(l,y,t,0,d,1,lemon);f.side(r,y,t,d,0,-1,lemon);
  f.slab(l,r,y,0,d,[0,1,0],baseTint);
  f.slab(l,r,t,d,0,[0,-1,0],lemon);
  const glassD=c.glazed?-.03:d+.06;
  const half=c.glazed?1.19:.99;
  box(glass,x,y+1.15,glassD,half*2,2.16,.028);
  for(let j=0;j<=3;j++)box(trim,x-half+j*2*half/3,y+1.15,glassD+.035,.047,2.2,.047);
  for(const h of [y+.09,y+2.23])box(trim,x,h,glassD+.035,half*2,.049,.048);
  if(c.glazed)f.box(l-.18,r+.16,t-.055,t+.025,-.03,.37,rim);
  const extent=w/2;
  f.box(x-extent,x+extent,y-.132,y,.005,.32,burgundy);
  for(const a of [x-extent,x])f.box(a+.063,a+extent-.062,y+.094,y+.966,.227,.259,rim);
  for(const u of [x-extent+.031,x,x+extent-.031])f.box(u-.03,u+.03,y,y+1.087,.226,.286,burgundy);
  for(const h of [y+.058,y+1.046])f.box(x-extent,x+extent,h-.041,h+.041,.215,.302,burgundy);
  for(const u of [x-extent+.029,x+extent-.029])f.box(u-.028,u+.028,y+.999,y+1.09,0,.276,burgundy);
  return true;
}

// Mládeže 1. Front 2602_11, gable 1776946419.224366 and 2602_8.
// Both side returns are low gables. A double light on 2602_1 and
// a single one on 2602_9 face the street, above the two fences.
export function prepareMladeze59(models){
  for(const b of models)if(b.i===2602&&b.c==='cinziak'&&b.series?.floors===2&&b.p.length===12){
    const edges={...b.series.edges};
    for(const j of [1,2,3,4,6,7,8,9])edges[j]={windows:[],balconies:[]};
    b.series={...b.series,edges,entrances:[{edge:8,x:6.4,confirmed:true}]};
  }
}
function wing(b){return b.i===2602&&b.c==='cinziak'&&b.p?.length===12&&b.series?.floors===2&&b.h>5.99;}
function sideLight917(f,u,b,w,h,split=false){
  const l=u-w/2,r=u+w/2,t=b+h,edge=split?.068:Math.min(.066,w*.095);
  f.box(l-.036,r+.036,b-.034,t+.035,.004,.042,baseTint);
  f.face(l,r,b,t,.046,[.123,.133,.149],'sashPane');
  for(const x of [l,r-edge])f.box(x,x+edge,b,t,.045,.099,rim);
  for(const y of [b,t-edge])f.box(l+edge,r-edge,y,y+edge,.045,.099,rim);
  if(split)f.box(u-.046,u+.046,b+edge,t-edge,.045,.108,rim);
  f.box(l-.055,r+.055,b-.054,b-.018,.004,.153,rim);
}
export function lowWing59(b,i,builder,base,dem,addDoor){
  if(!wing(b)||![1,2,3,4,6,7,8,9].includes(i))return false;
  const f=localFacade47(b,i,builder,base),L=f.L;
  const H=i<5?3.42:3.61;
  if(i===8){
    const split=4.10;
    f.face(0,split,-2.5,H,0,pastel);
    f.face(split,L,-2.5,H,0,rose);
    const u=b.series.entrances[0].x,[x,z]=f.at(u,0);
    const grade=dem.surfaceAt(x,z);
    addDoor(x,grade,z,f.n[0],f.n[2],f.a,f.c,Math.atan2(f.n[0],f.n[2]),1.04,2.16);
    f.box(u-.84,L-.025,grade-base+2.25,grade-base+2.31,.01,.77,baseTint);
    // Three small light openings in the photographed band. The wide one
    // has an off-centre divider, visible on both registered views.
    for(const [l,r,s,t] of [[.98,1.69,2.7,3.04],[2.46,3.91,2.7,3.04],[4.56,5.05,2.55,3.08]]){
      f.box(l-.047,r+.047,s-.047,t+.047,.002,.062,rim);
      f.face(l,r,s,t,.065,[.25,.285,.315],'sashPane');
    }
    f.box(2.94,3.01,2.69,3.05,.065,.096,rim);
  }else if(i===1||i===9){
    // 1776946404.333636 and 1776946410.829595. Distinct sill heights
    // and mullions on opposite sides, not a repeated apartment grid.
    f.face(0,L,-2.5,H,0,i===1?[.50,.656,.54]:[.605,.513,.404]);
    if(i===1)sideLight917(f,1.88,1.48,1.04,1.10,true);
    else sideLight917(f,.97,1.78,1.07,1.23);
  }else f.face(0,L,-2.5,H,0,i===7?pastel:rose);
  f.face(0,L,-2.5,.54,.008,baseTint);
  if(i!==2&&i!==8&&i!==4&&i!==6)f.box(0,L,H-.12,H,.01,.12,baseTint);
  return true;
}
export function mladezeRoof59(b,builder,base,pitch){
  if(!wing(b))return false;
  const p=b.p,t=b.h,peak=t+b.rise;
  const xyz=([x,z],h)=>[x,base+h,z];
  const lerp=([x,z],[a,c],s)=>[x+(a-x)*s,z+(c-z)*s];
  function tri(a,b,c){
    const det=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]);
    if(det>0)pitch(a,b,c);else pitch(a,c,b);
  }
  function cap(a,b,c,d){
    tri(a,b,c);tri(a,c,d);
  }
  function wall(a,c,low,hi,bottom,top,col){
    const dx=c[0]-a[0],dz=c[1]-a[1],L=Math.hypot(dx,dz),n=[-dz/L,0,dx/L];
    if(hi===low)builder.addTri('plasterClean',xyz(a,low),xyz(c,bottom),xyz(c,top),[0,0],[1,0],[1,1],n,col);
    else if(top===bottom)builder.addTri('plasterClean',xyz(a,low),xyz(c,bottom),xyz(a,hi),[0,0],[1,0],[0,1],n,col);
    else builder.addQuad('plasterClean',xyz(a,low),xyz(c,bottom),xyz(c,top),xyz(a,hi),[0,0],[1,0],[1,1],[0,1],n,col);
  }
  const left=lerp(p[6],p[5],-2.06/12.52),right=lerp(p[6],p[5],1+2.02/12.52);
  cap(xyz(p[11],t),xyz(p[0],t),xyz(p[1],peak),xyz(p[10],peak));
  cap(xyz(p[10],peak),xyz(p[1],peak),xyz(right,t),xyz(left,t));
  wall(p[0],p[1],t,t,t,peak,rim);
  wall(p[10],p[11],t,peak,t,t,pastel);
  wall(p[1],right,3.42,peak,3.42,t,rim);
  wall(left,p[10],3.61,t,3.61,peak,pastel);
  wall(right,p[5],3.42,t,3.42,t,rim);
  wall(p[6],left,3.61,t,3.61,t,pastel);
  // 1776946500.673672 sees the two square lights on the continuation
  // of wall 10 behind the lower roof. Fit to that plane, which is not
  // quite collinear with edge 10. The attic arch straddles the apex.
  const side=localFacade47({p:[left,p[10]]},0,builder,base);
  for(const x of [-1.79,-.96])sideLight917(side,side.L+x,5.51,.49,.5);
  const g=localFacade47(b,10,builder,base);
  const x=-.16,y=t+1.00,rad=.493;
  const c=g.p(x,y,.031);
  for(let j=0;j<16;j++){
    const v=k=>g.p(x+rad*Math.cos(k*Math.PI/16),y+rad*Math.sin(k*Math.PI/16),.031);
    builder.addTri('anthraciteMetal',c,v(j),v(j+1),[0,0],[1,0],[0,1],g.n,baseTint);
  }
  g.box(x-.51,x+.51,y-.037,y,.018,.088,baseTint);
  g.box(x-.014,x+.014,y,y+rad,.031,.067,baseTint);
  for(const [i,H,R,q] of [[2,3.42,5.47,.515],[8,3.61,5.98,.575]]){
    const a=p[i],c=p[i+1],m=lerp(a,c,q);
    const end=i===2?right:left;
    const front=i===2?p[1]:p[10],rear=i===2?p[4]:p[7];
    const peakPt=lerp(front,end,(i===2?q:1-q)*7.12/5.1);
    const corner=i===2?c:a;
    // Intersect the actual rear wall line, including its cadastral skew.
    const dx=p[6][0]-p[5][0],dz=p[6][1]-p[5][1];
    const v=([u,w])=>(w-p[5][1])*dx-(u-p[5][0])*dz;
    const split=v(corner)/(v(corner)-v(m));
    const tieHeight=H+(R-H)*split;
    wall(a,m,H,H,H,R,pastel);wall(m,c,H,R,H,H,rose);
    if(i===2)wall(rear,p[5],H,H,H,tieHeight,rose);
    else wall(p[6],rear,H,tieHeight,H,H,pastel);
    cap(xyz(front,H),xyz(i===2?a:c,H),xyz(m,R),xyz(peakPt,R));
    const link=i===2?p[5]:p[6];
    // Clip the rear slope at the main wall. Its final strip runs all the
    // way to the inner return. Do not span the re-entrant corner twice.
    const cut=lerp(corner,m,split);
    cap(xyz(peakPt,R),xyz(m,R),xyz(cut,tieHeight),xyz(end,tieHeight));
    cap(xyz(cut,tieHeight),xyz(corner,H),xyz(rear,H),xyz(link,tieHeight));
  }
  return true;
}

// Rožňavská 850/7, 848/3, 847/1, 849/5 and 863/36. Compare 3324_11/_15, 3326_1/_5/_12
// 3818_0/_4/_10, 2530_1/_5/_11 and 3330_3/_7 with SRF1. They share
// one grid. The right pair of openings switches balcony access every floor
// on the short right and long elevations. The left balcony stack is fixed.
// Keys: fixed short wall, paired short wall, long wall, two end panels.
const towers={
  // 1061/7 has a split rear wall. Its final three axes are edge 10.
  2313:[4,8,14,3,13],
  2314:[0,4,6,15,5,10],
  2315:[10,15,4,9,3],
  2316:[2,6,12,0,11],
  3324:[11,15,5,4,10],
  3326:[1,5,12,11,17],
  3818:[0,4,10,9,15],
  2530:[1,5,11,10,0],
  3330:[3,7,13,2,12]
};
const vents={
  '2530_1':[3.31,6.97,10.05,11.02], '2530_5':[1.91,2.88,6.03,9.52],
  '2530_11':[1.85,5.47,9.02,16.38,20.09,23.68],
  '3818_0':[3.24,6.60,10.70], '3818_4':[1.62,5.63,9.21],
  '3818_10':[2.43,9.72,16.73,23.85],
  '3326_1':[2.53,6.12,9.23,10.06], '3326_5':[1.62,2.38,5.51,9.19],
  '3330_3':[2.64,6.31,9.46,10.32], '3330_7':[1.76,2.58,5.89,9.68]
};
function light(x,w,b,t,axis,row){
  return {axis,row,b,t,l:x-w/2,r:x+w/2,source:'survey',kind:'window',balcony:false,deck:0};
}
export function shapeEstateFacades59(b,i,info,bays){
  const walls=towers[b.i];
  if(!walls||b.c!=='cinziak'||info.floors!==10||b.series?.floors!==10)return bays;
  const wall=walls.indexOf(i);
  if(wall<0)return bays;
  // The end panel photographs show uninterrupted plinths, no large
  // basement glazing repeated under the residential windows.
  const result=bays.filter(q=>!q.cellar||b.series.tower124);
  if(wall===3||wall===4)return result;
  const L=info.edges[i].len;
  const first=wall===1||wall===5?1:4;
  for(let k=0;k<result.length;k++){
    const c=result[k];
    if(c.row<0||c.kind!=='window')continue;
    const x=(c.l+c.r)/2,y=info.sill+info.pitch*c.row;
    if(wall===2&&c.axis===2){
      // A landing window, offset by half a storey. SRF1 3326_12
      // shows the recess at 2.5–3.9 m, followed by a solid band.
      result[k]=light(x,1.42,y-1.23,y+.14,c.axis,c.row);
      continue;
    }
    const pair=wall>0&&(c.axis===first||c.axis===first+1);
    const fixed=(wall===0||wall===2)&&c.axis===0;
    if(!fixed&&!pair)continue;
    const deck=fixed||c.axis===first+c.row%2;
    if(!deck){
      result[k]=light(x,1.4,y,c.t,c.axis,c.row);
      continue;
    }
    const w=Math.min(3.55,2*x-.08,2*(L-x)-.08);
    if(w<2.7)continue;
    result[k]={...light(x,2.08,y-.83,c.t,c.axis,c.row),balcony:true,deck:w,deck59:true};
  }
  if(b.series.tower124){
    // Gaps in the upper scan of 1060/5 and the west wall of 1059/3.
    return result.map(c=>c.row>=0&&(b.i===2313&&c.row>=5||b.i===2315&&i===15&&c.row>=7)
      ?{...c,source:'repeat',inferred:true}:c);
  }
  // 3324's four front vents are already added by paintEstateFacades52.
  const xs=vents[b.i+'_'+i]??(wall===2?result.filter(c=>c.row===0&&(c.axis===1||c.axis===3)).map(c=>(c.l+c.r)/2):[]);
  const low=info.sill-1.93;
  xs.forEach((x,j)=>result.push({...light(x,.52,low,low+.56,-1-j,-1),cellar:true}));
  return result;
}

// Frosted panels, a projecting concrete plate and a short return at
// each end. Keep the two panes behind the rail as ordinary frame geometry.
export function renderEstateDeck59(b,c,box,pools){
  if(!c.deck59)return false;
  const x=(c.l+c.r)/2,w=c.deck,d=1.02,y=c.b-.04;
  const {trimWhite:trim,balconyIron:steel,balconyPanel:panel}=pools;
  box(trim,x,y-.078,d/2,w,.156,d);
  for(const s of [-1,1]){
    const u=x+s*(w/2-.055);
    box(panel,u,y+.515,d/2,.045,.84,d-.075);
    box(steel,u,y+1.04,d/2,.046,.048,d);
    for(const z of [.038,d-.052])box(steel,u,y+.52,z,.041,1.04,.04);
    box(panel,x+s*(w/4-.02),y+.515,d-.06,w/2-.105,.84,.042);
  }
  box(steel,x,y+.52,d-.05,.04,1.04,.041);
  box(steel,x,y+1.04,d-.05,w-.06,.048,.052);
  // Narrow opaque threshold to the side of the glazed door.
  const u=x-.31;
  box(trim,u,(c.t+c.b)/2,-.048,.053,c.t-c.b,.085);
  box(trim,x+.36,c.b+.37,-.049,1.29,.74,.072);
  return true;
}
