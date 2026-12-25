import {renderDepotFront57,renderDepotEntry57,renderDepotEnd57} from './civicDepot57.js';
import {Color} from 'three';
import {localFacade47 as local,inset} from './retail47.js';
import {perforatedWall} from './facadePlan.js';
import {drawSection} from './industrialRoofs.js';

// Rectified photos and SRF1 strips, measured in metres from the first
// vertex of each oriented edge. Use only visible bays on the source wall.
const rgb=x=>new Color('#'+x).toArray();
const row=(xs,w,b,t)=>xs.map(x=>[x-w/2,x+w/2,b,t]);
const seq=(x,d,n)=>Array.from({length:n},(_,i)=>x+i*d);
const door=(x,w,t)=>[x-w/2,x+w/2,null,t,'shop'];
const wallPlans={
  // 1_9. Door positions and the two central windows. Side bays and
  // upper returns of the projecting wings are in civicDepot57.
  '1_9':['898e92',[...seq(2.6,4.87,6).map(x=>[x-2.05,x+2.05,null,4.13,'gate']),
    ...row([13.14,17.59],2.65,5.84,7.37)]],
  '1_10':['a2a3a5',[[3.32,5.95,2.52,4.14],[3.6,5.85,5.93,7.46]]],
  '1_11':['969899',[]],
  '1_12':['bf3533',[...row(seq(6.39,1.48,9),1.31,5.91,7.44),
    ...row([5.96,7.36,8.76,10.16],1.28,2.61,4.07),
    ...row(seq(11.62,1.47,5),1.3,3.38,4.11)]],
  '1_0':['bf3533',[...row(seq(.82,1.47,11),1.29,5.91,7.44),
    ...row(seq(.82,1.47,7),1.29,3.38,4.11),...row(seq(11.1,1.47,4),1.29,2.62,4.11)]],
  '1360_2':['e6e3e1',[door(12.58,1.28,2.92),[13.95,16.91,1.27,2.92]]],
  '1610_1':['eeece3',[...row([1.13,3.02,5.2,6.65,17.93,19.1,21.82,23.41,26.47,35.65,37.22,38.52,42.19,43.53,45.21,48.08,49.57,51,53.79,55.35],.83,1.24,2.89),
    door(12.06,2.23,2.43),door(32.39,2.28,2.43)]],
  '1610_6':['eee4d8',[]],
  '1610_7':['eee4d8',[...row([7.98,9.09],.87,1.07,2.78)]],
  '1627_2':['dcdad4',[[.94,5.99,2.44,4.04],[6.68,11.99,2.44,4.04],[12.69,18.02,2.44,4.04],
    [18.66,20.43,2.44,4.04],[21.84,23.61,2.44,4.04]]],
  '1627_3':['a2a4a8',[[.95,2.94,null,2.89,'gate'],[3.58,6.01,null,2.81,'gate'],[7,11.59,1.03,3.75],[.98,2.92,3.1,3.94]]],
  // Rear of 3036 has eight two-light units on the upper floor. Opaque
  // infills in the lower row are preserved as panels instead of glass.
  '3036_1':['bfc4cb',[...row(seq(2.11,3.01,8),2.43,6.31,8.5),
    ...row([7.14,8.99],.63,3.45,4.05),[9.76,12.12,2.37,4.05],[12.62,15.14,2.37,4.05],door(19.43,1.55,4.07)]],
  '3036_4':['c0c5d0',[...row([9.48,11.42],1.43,6.38,8.54),door(11.43,1.38,3.43)]],
  '4928_3':['e4ddd0',[[1.54,2.06,1.74,2.61],[3.76,5.17,1.12,2.6],door(6.91,1.43,3.05),
    [8.14,9.02,1.97,2.99],[8.14,9.02,.71,1.25],[9.85,11.03,1.81,2.64]]],
  '4928_9':['676b70',[door(3.13,1.81,2.88)]],
  '5576_4':['c99471',[...row([1.83,6.91],1.14,2.88,3.69)]]
};
export const serviceFaces48=[...Object.keys(wallPlans),'1_7','1_8'];

// 3036_2 and 3036_4, matching strips at 35 cm intervals show the
// underside descending from 4.12 m at the wall to 3.43 m at 6.3 m.
// The shorter middle shelter only covers the entrance on face 3.
const shelters={
  2:[.04,19.06,6.28,4.12,3.43,[.51,5.18,9.62,14.04,18.49],5.31],
  3:[4.12,10.98,2.81,3.92,3.66,[],0],
  4:[.12,14.86,6.23,4.12,3.43,[.49,4.69,7.34,10.47,14.03],5.47]
};
function shelter(f,i,grid,base){
  const [l,r,d,s,t,xs,v]=shelters[i],{p,at,builder,box}=f;
  for(const [dy,n] of [[0,[0,-1,0]],[.16,[0,1,0]]])
    builder.addQuad(dy?'roofBitumen':'roofSoffit',p(l,s+dy,0),p(r,s+dy,0),p(r,t+dy,d),p(l,t+dy,d),
      [0,0],[(r-l)/3,0],[(r-l)/3,d/3],[0,d/3],n,undefined,true);
  const metal=rgb('646a73');
  for(const x of [l,r])builder.addQuad('plasterClean',p(x,s,0),p(x,t,d),p(x,t+.16,d),p(x,s+.16,0),
    [0,0],[1,0],[1,.1],[0,.1],[x===l?-f.a:f.a,0,x===l?-f.c:f.c],metal);
  f.face(l,r,t,t+.16,d,metal);
  // Four shallow height bands bound the boom conservatively as the
  // vehicle enters. The actual posts, not the entire apron, are solid.
  for(let k=1;k<=4;k++){
    const a=d*(k-1)/4,c=d*k/4;
    grid?.addCeiling?.([at(l,a),at(r,a),at(r,c),at(l,c)],base+s+(t-s)*k/4);
  }
  for(const u of xs){
    const l=u-.092,r=u+.092,a=v-.092,c=v+.092;
    box(l,r,-2,s+(t-s)*v/d+.02,a,c,metal);
    grid?.addPolygon?.([at(l,a),at(r,a),at(r,c),at(l,c)]);
  }
}

// The short side of 4027. Camera 1610_7 resolves a rainwater pipe,
// projecting red apron and a stack against the end wall. Reconstruct
// its visible surface from pass 40, without inferring individual logs.
// Each sample = depth in cm (hex byte), then RGB, low to high.
// Regenerate with scripts/wood4027.py <units> --extract.
const stack4027=[
  '47767744 5a6e803b 53727a3d 41917966 4a8e725c 4d896057 658a6f5a 6699806a 41876559 3c9a7668',
  '417c6453 448d8052 3e9d975e 37937564 358b6d60 3e84605a 3b895e5e 35946452 389c6c5c 3c976c51',
  '416a514f 3b936b5d 3e795948 396c5a4f 4b8a6a61 47836b6a 3e7a5c5d 388e6b52 3f8c6454 3c806048',
  '3273585c 3b8f6b5b 3e8c6c60 3968585c 637c635e 47726667 3e78686e 3a815847 41846357 3c906a55',
  '3268565a 369a6d6c 3eba9a80 417b635f 68645251 54645258 416e6569 3c8e665e 41927364 3e9a6749',
  '323a2a32 39685055 3c524244 485b4b4f 5b675252 4d604f4f 41503e45 3e3c2b2b 416a5956 4447393d',
  '321e141a 3b25181d 3e22191c 411c1417 535e4944 4a4c3534 46140c0f 40181010 43272022 4a1a1418',
].map(line=>line.split(' ').map(s=>[parseInt(s.slice(0,2),16)/100,rgb(s.slice(2))]));
function canopy4027(f,grid,base){
  const red=rgb('9f5454'),dark=rgb('593c39');
  f.box(9.92,10.06,-.12,4.87,.01,.17,red);
  f.box(.03,f.L,4.8,4.96,-.02,.52,dark);
  f.box(9.95,f.L-.035,3.15,3.34,-.015,1.45,dark);
  f.face(9.95,f.L-.035,3.15,3.34,1.455,red);
  grid?.addCeiling?.([f.at(9.95,0),f.at(f.L-.035,0),f.at(f.L-.035,1.45),f.at(9.95,1.45)],base+3.15);

  const vertex=(i,j,d)=>{
    const x=10.14+.32*i,y=j===0?-.085:.67+.32*j;
    return f.p(x,y,d);
  };
  const tri=(a,b,c,tint)=>{
    const A=b.map((q,i)=>q-a[i]),B=c.map((q,i)=>q-a[i]);
    const n=[A[1]*B[2]-A[2]*B[1],A[2]*B[0]-A[0]*B[2],A[0]*B[1]-A[1]*B[0]];
    const length=Math.hypot(...n);
    f.builder.addTri('plasterClean',a,b,c,[0,0],[.1,0],[.1,.1],n.map(v=>v/length),tint);
  };
  const surface=Array.from({length:8},(_,j)=>Array.from({length:11},(_,i)=>{
    const adjacent=stack4027.slice(Math.max(j-1,0),j+1).flatMap(row=>row.slice(Math.max(i-1,0),i+1));
    return vertex(i,j,adjacent.reduce((s,[z])=>s+z,0)/adjacent.length);
  }));
  for(let j=0;j<7;j++){
    const row=surface[j],top=surface[j+1];
    for(let i=0;i<10;i++){
      const tint=stack4027[j][i][1];
      tri(row[i],row[i+1],top[i+1],tint);
      tri(row[i],top[i+1],top[i],tint);
      if(j===6){
        const l=vertex(i,7,0),r=vertex(i+1,7,0);
        tri(top[i],top[i+1],r,tint);tri(top[i],r,l,tint);
      }
    }
    const l=vertex(0,j,0),r=vertex(10,j,0);
    tri(l,row[0],top[0],dark);tri(l,top[0],vertex(0,j+1,0),dark);
    tri(row[10],r,vertex(10,j+1,0),dark);tri(row[10],vertex(10,j+1,0),top[10],dark);
  }
  // The stack is solid. Keep the overhang outside it free at grade.
  const outline=[f.at(10.14,0),f.at(13.34,0)];
  for(let i=9;i>=0;i--){
    const d=Math.max(...stack4027.map(row=>row[i][0]));
    outline.push(f.at(10.14+.32*(i+.5),d));
  }
  grid?.addPolygon?.(outline);
}

// 4014. The 1627_2 strip in atlas 21 shows a pale pink leaf at
// the end of the first bay and two red leaves in the next bays.
// SRF1 places the glazing 17–20 cm behind the wall, the threshold
// at +24 cm and the heads at +2.4 m. Frame spacing, handles and the
// step count at the edge of the approach are estimates.
function plant4014(b,f,base,rows,tint,dem){
  const upper=rows.map(([l,r,b,t],i)=>({l,r,b,t,revealDepth:.198,lights:i<3?9:3}));
  const lower=[[.94,5.02,4],[6.68,9.01,2],[10.13,11.99,2],
    [12.69,14.4,2],[15.52,18.02,3],[18.66,20.43,2],[21.84,23.61,2]]
    .map(([l,r,lights])=>({l,r,b:1.67,t:2.36,lights,revealDepth:.212}));
  const doors=[[5.09,5.99,'dca3a9'],[9.08,10.06,'b93047'],[14.47,15.45,'ae3647']]
    .map(([l,r,color])=>({l,r,b:.22,t:2.36,revealDepth:.16,kind:'door',color}));
  const cells=[...upper,...lower,...doors];
  perforatedWall(f.builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,-3,b.h,cells,rgb(tint));
  const trim=rgb('555560'),steel=rgb('bab9b4'),stone=rgb('898586');
  let edge=0;
  for(const cell of cells){
    inset(f,cell,b.i);
    if(!cell.color)continue;
    const {l,r,b:s,t,color}=cell;
    f.face(edge,l,-2,1.05,.006,trim);
    f.face(l+.039,r-.039,s+.026,t-.035,-.143,rgb(color));
    f.box(r-.22,r-.063,s+1,s+1.037,-.145,-.079,steel);
    edge=r;
  }
  f.face(edge,f.L,-2,1.05,.006,trim);
  // Three paved strips, separated by the planted beds in the
  // scan. Only the returns in front of the doors are at +24 cm.
  for(const [l,r] of [[4.92,6.17],[8.91,10.22],[14.29,15.65]]){
    f.box(l,r,-.6,.22,0,1.31,stone);
    f.box(l,r,-.6,.08,1.31,2.1,stone);
  }
  for(const [l,r,h] of [[0,4.92,.17],[6.17,8.91,.24],[10.22,14.29,.24],[15.65,f.L,.15]]){
    const terrain=u=>dem.surfaceAt(...f.at(u,2.24))-base+.023;
    const quad=(p,q,d,e)=>f.builder.addQuad('parkLawn',p,q,d,e,
      [0,0],[(r-l)/3,0],[(r-l)/3,.5],[0,.5],[0,1,0]);
    quad(f.p(l,h,0),f.p(r,h,0),f.p(r,h,1.23),f.p(l,h,1.23));
    quad(f.p(l,h,1.23),f.p(r,h,1.23),f.p(r,terrain(r),2.24),f.p(l,terrain(l),2.24));
  }
  // 1627_2, tapered evergreen. Its stem is hidden. Estimate its
  // axis and species from the green SRF1 sections above the grass.
  f.box(2.42,2.6,.12,2.54,1.36,1.55,rgb('443528'));
  const crown=[[.32,1.93,1.19],[.94,2.81,1.41],[1.94,3.54,1.28],[2.86,4.04,.94],[3.58,4.56,.55]];
  for(const [k,[bottom,top,r]] of crown.entries())for(let j=0;j<5;j++){
    const angle=Math.PI*j/5+.47*k,dx=Math.cos(angle),dz=Math.sin(angle);
    const at=(a,h)=>f.p(2.51+dx*a*r,h,1.48+dz*a*r);
    f.builder.addQuad('treeLeafCard',at(-1,bottom),at(1,bottom),at(.68,top),at(-.68,top),
      [0,0],[1,0],[1,1],[0,1],[f.n[0],0,f.n[2]],rgb('82995f'),true);
  }
}

export function renderServices48(b,i,builder,base,dem,grid){
  if(b.f?.[i]&1)return false;
  const key=b.i+'_'+i,plan=wallPlans[key],covered=b.i===3036&&shelters[i];
  if(key==='1_7'||key==='1_8')return renderDepotEnd57(b,i,builder,base,grid);
  if(!covered&&!plan)return false;
  const f=local(b,i,builder,base),{face,x,z,L,a,c,n}=f;
  if(covered)shelter(f,i,grid,base);
  // Retain the independently measured second-storey banks on faces 2/3.
  if(!plan)return false;
  const [tint,rows]=plan;
  if(key==='1627_2'&&b.c==='commercial'&&b.h>=4.2&&b.p.length===12&&
      x===-638.7&&z===603.7&&b.p[3][0]===-632.8&&b.p[3][1]===579.8){
    plant4014(b,f,base,rows,tint,dem);
    return true;
  }
  const cells=rows.map(([l,r,bottom,t,kind])=>{
    const ground=dem.surfaceAt(...f.at((l+r)*.5,0))-base;
    return {l,r,b:bottom??ground-.04,t,kind};
  });
  if(key==='1_11'&&renderDepotEntry57(b,f,base,grid))return true;
  if(key==='1_9'&&renderDepotFront57(b,f,base,dem,grid,cells))return true;
  perforatedWall(builder,[x,z],[a,c],n,L,base,-3,b.h,cells,rgb(tint));
  for(const cell of cells)inset(f,cell,b.i);
  const grey=rgb('979a9f'),red=rgb('bd3935');
  if(key==='1_10'){
    // Visible in 1_10 and the offset cluster in pass 9 at U=5.8…6.66.
    f.box(5.90,6.74,3.54,4.4,-.01,.36,rgb('bebdc0'));
    f.face(6.09,6.60,3.64,4.29,.37,rgb('777880'));
  }
  if(key==='1_0')face(17.37,L,-2,b.h,.02,grey);
  if(key==='1_12')face(0,3.74,-2,b.h,.02,grey);
  if(key==='1_9'){
    face(10.49,19.83,4.98,5.84,.02,red);
    face(10.49,19.83,7.37,b.h,.02,red);
    for(const [l,r] of [[10.49,11.815],[14.465,16.265],[18.915,19.83]])face(l,r,5.84,7.37,.02,red);
  }
  if(key==='1610_7'&&b.services48&&b.h===3.74&&b.p.length===8&&
    f.x===-742.8&&f.z===575.8&&b.p[0][0]===-737.8&&b.p[0][1]===563.2){
    canopy4027(f,grid,base);
  }
  if(key==='1610_1')for(const x of [12.06,32.39])f.box(x-1.6,x+1.6,2.66,2.9,0,1.05,rgb('875743'));
  if(key==='3036_1')for(const x of [17.02,23.08])face(x-1.23,x+1.23,2.37,4.05,.008,grey);
  return true;
}

// SRF1 roof sections. #5135 has a full 4.5 m parapet on both opposite
// walls, although the two adjacent exterior ground levels differ by ~2 m.
// The strong line at -2.7 m behind 5295_1 is a ridge, not wall height.
const heights={
  1360:[4.55,7.65],1591:[4.55,7.54],1610:[3.74,7.95],
  5135:[4.07,4.49],5295:[3.92,6.12]
};
export function prepareServices48(models){
  for(const b of models){
    const s=heights[b.i];
    if(!s||b.c!=='commercial'||b.ho?.length||b.zbgis||b.square)continue;
    b.h=s[0];b.estimate={source:'scan',h:b.h};b.calibrated=false;
    b.rf={m:'flat'};b.services48=true;
    b.r=b.i===5135||b.i===1591?'roofBitumen':'roofTerra';
    if(b.i!==5135){
      b.surveyRidge=s[1];b.rise=+(s[1]-s[0]).toFixed(2);
    }
  }
}

function band(p,builder,base,lo,hi){
  for(let i=0;i<p.length;i++){
    const f=local({p},i,builder,base);
    f.face(0,f.L,lo,hi,0,rgb('e6e2d9'));
  }
}
function section1610(b,builder,base,key,rgbRoof){
  // Separate gables: the red attic shutter belongs to the wider end.
  // Three measured profiles meet at the footprint break and the step
  // 46.7 m along the long facade. Neither ridge spans the entire block.
  const p=b.p,t=46.7/Math.hypot(p[2][0]-p[1][0],p[2][1]-p[1][1]);
  const lerp=(a,b)=>a.map((v,i)=>v+(b[i]-v)*t);
  const a=lerp(p[1],p[2]),c=lerp(p[4],p[3]);
  const part=(poly,h,ridge)=>{
    if(h>b.h)band(poly,builder,base,b.h,h);
    drawSection({p:poly},builder,base+h,key,rgbRoof,{angle:21.461,points:[[0,h],[5.01,ridge],[10,h]]});
  };
  part([p[0],...p.slice(4)],5.24,7.95);
  part([p[0],p[1],a,c,p[4]],4.14,6.74);
  part([a,p[2],p[3],c],b.h,5.86);
  const f=local(b,6,builder,base);
  f.box(4.44,5.84,4.79,6.7,0,.085,rgb('973e3a'));
}
export function renderServicesRoof48(b,builder,yTop,key,rgbRoof){
  if(!b.services48||b.i===5135)return false;
  const p=b.p,base=yTop-b.h;
  if(b.i===1610)section1610(b,builder,base,key,rgbRoof);
  else if(b.i===1591){
    // The central mass has continuous high returns across 0 and 15.
    // Preserve the measured low roof at 13 and the low lateral wings.
    const short=local(b,0,builder,base),a=short.at(0,-12.1),c=short.at(short.L,-12.1);
    const top=[p[0],p[1],p[2],c,a,p[15]];
    const low=[...p.slice(2,16),a,c];
    for(const [poly,h]of [[low,b.h],[top,7.54]]){
      if(h>b.h)band(poly,builder,base,b.h,h);
      drawSection({p:poly},builder,base+h,key,rgbRoof,{angle:0,points:[[0,h],[100,h]]});
    }
  }else if(b.i===1360){
    // Ridge runs perpendicular to 1360_2. The high windows are in the
    // gable itself, above the eave rather than into the lower storefront.
    drawSection(b,builder,yTop,key,rgbRoof,{angle:27.541,points:[[0,4.97],[8.46,7.65],[18.4,b.h]]});
    const f=local(b,2,builder,base);
    for(const [x,w]of [[10.5,1.31],[14,.89]]){
      f.face(x-w/2,x+w/2,4.75,5.63,.025,rgb('dddcd8'));
      f.face(x-w/2+.065,x+w/2-.065,4.82,5.56,.039,undefined,'winGlassModern');
    }
  }else if(b.i===5295){
    drawSection(b,builder,yTop,key,rgbRoof,{angle:32.143,
      points:[[0,4.98],[8,4.37],[11.03,6.12],[13.93,b.h]]});
  }
  return true;
}
