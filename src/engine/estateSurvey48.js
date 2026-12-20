import {westDoors75} from './estateApproaches75.js';
import {malohontskaFittings133} from './estateFacades56.js';
import {renderEstateRoofs52} from './estateFacades52.js';
import {prepareEstateFacades50} from './estateFacades50.js';
import {roofBox} from './rimava.js';

// Parcel-local approach walls. MV SR Register adries points locate the
// side and number of landings. Pin the axes to actual returns, projecting
// bays and paths on the GKÚ/NLC 2024 orthomosaic. Entries at a redundant
// joint use the combined span of the two aligned wall segments.
const surveyed=new Set([607,854,2103,2202,2377,2383,3324,4605,4707,4711,4885]);
const length=(b,j)=>Math.hypot(...b.p[j].map((p,k)=>p-b.p[(j+1)%b.p.length][k]));
const repeat=(step,n)=>Array.from({length:n},(_,k)=>k*step);

function shape(b,h,crest){
  b.h=b.blockHeight=h;
  b.calibrated=false;
  b.estimate={source:'scan',h};
  if(crest){
    b.rf={m:'hip',e:b.p};
    b.r='roofTerra';
    b.surveyRidge=crest;
    b.rise=crest-h;
  }else{
    b.rf={m:'flat'};
    b.r='roofBitumen';
    delete b.rise;
    delete b.surveyRidge;
  }
}

export function prepareEstateSurvey48(models){
  for(const b of models){
    if(b.c!=='cinziak'||!surveyed.has(b.i))continue;
    const series={...b.series,edges:{...b.series?.edges},entrances:[]};
    const edge=series.edges;
    const entry=(i,x,joint=false)=>{
      const door={edge:i,x,confirmed:true};
      if(joint)door.span=length(b,i)+length(b,i+1);
      series.entrances.push(door);
    };
    const centres=ids=>ids.forEach(i=>entry(i,length(b,i)/2));
    const tint=(ids,color)=>{
      series.tint={...series.tint};
      for(const i of ids)series.tint[i]=color;
    };
    switch(b.i){
      case 607:
        // Jánošíkova 20,22,24. Three 18 m modules, each with a
        // courtyard path opposite the corresponding lift house.
        for(const x of [9.18,27.28,45.38])entry(1,x);
        edge[1]={windows:repeat(18.1,3).flatMap(d=>[1.9,5.5,9.18,12.76,16.3].map(x=>[x+d,1.66])),
          entryAxes:[2,7,12],balconies:[]};
        if(b.p.length===4&&Math.abs(length(b,3)-54.304)<.03){
          // The rear portals were superimposed on the default 17-bay
          // elevation. Keep the unobserved upper grid unchanged, but
          // reserve every ground opening which crosses a real doorway.
          const xs=[8.93,26.98,45.03],windows=[],entryAxes=[];
          for(const x of xs)series.entrances.push({edge:3,x});
          for(let j=0;j<17;j++){
            const x=length(b,3)*(j+.5)/17;
            if(xs.some(a=>Math.abs(a-x)<2.57))entryAxes.push(j);
            windows.push([x,1.66]);
          }
          edge[3]={windows,entryAxes,balconies:[]};
          Object.assign(series,{janosikova159:true,floors:6,pitch:2.8,sill:1.41});
        }
        break;
      case 854:
        // Stairs turn toward the photographer, left of 854_18.
        // Fall back to the mapped centre only on a different ring.
        series.entrances=westDoors75(b)??[];
        if(!series.entrances.length)centres([18,25,31,37,43]);
        // The large, completely blank end 854_13 is the same wine
        // finish as the returns on 854_15 and 854_18.
        tint([13,15,16,17,18,21,22,23,24,25,28,29,30,31,34,35,36,37,40,41,42,43],[.37,.059,.091]);
        tint([14,20,27,33,39,45],[.754,.731,.679]);
        break;
      case 2103:
        for(const x of [9.55,28.65,47.75])entry(0,x);
        break;
      case 2202:
        // Numbers 16 and 18. The short projection is split at the
        // centre. On the other approach the door sits below a loggia.
        entry(6,(length(b,6)+length(b,7))/2,true);
        entry(0,edge[0].windows[5][0]);
        edge[0]={...edge[0],entryAxes:[5]};
        break;
      case 2377:
        // P. Dobšinského 40/42. The first landing straddles the joint.
        // 2377_0 shows the projecting left stack. Two drives disagree
        // vertically here. Do not shift the roof or alter storey count.
        entry(0,10.05,true);
        entry(1,17.52);
        edge[0]={windows:[[2.81,2.2],[6.42,2.2]],balconies:[0],floors:8};
        edge[1]={windows:repeat(3.61,7).map(d=>[3.08+d,2.2]),balconies:[],entryAxes:[4],floors:8};
        break;
      case 2383:
        // Registered end wall 2383_2: three high windows with the
        // glazed doorway aligned directly under the rightmost.
        edge[2]={windows:[.43,.64,.84].map(t=>[length(b,2)*t,1.23]),
          entryAxes:[2],balconies:[],surveyKey:'2383_2'};
        entry(2,edge[2].windows[2][0]);
        break;
      case 3324:
        shape(b,30.99);
        centres([13]);
        // Bright ochre gables and loggias, dark red reveals in
        // 3324_2/4/10/11/15. Undocumented rear finish stays intact.
        tint([2,4,10],[.813,.355,.108]);
        tint([11,15],[.64,.155,.137]);
        series.loggia=[.71,.266,.096];
        break;
      case 4605:
        centres([3]);
        for(const i of [7,12])entry(i,(length(b,i)+length(b,i+1))/2,true);
        break;
      case 4707:
        entry(2,(length(b,2)+length(b,3))/2,true);
        centres([11]);
        break;
      case 4711:{
        // Gorkého 1,3,5. Scan 4711_0 shows 3 residential storeys,
        // three narrower landing stacks and a green plinth. The
        // opposite side 4711_2 has twelve dwelling stacks.
        shape(b,10.30,13.80);
        Object.assign(series,{floors:3,pitch:2.90,sill:2.24});
        tint([0,2],[.652,.718,.563]);
        const windows=[.050,.116,.184,.253,.320,.377,.443,.512,.578,.645,.702,.769,.837,.904,.967]
          .map((t,j)=>[t*length(b,0),[2,7,12].includes(j)?1.21:1.41]);
        const entryAxes=[2,7,12];
        edge[0]={windows,entryAxes,balconies:[],surveyKey:'4711_0'};
        for(const j of entryAxes)entry(0,windows[j][0]);
        break;
      }
      case 4885:
        // The approaches run directly under the ochre loggias. Keep
        // their stack above each door, including the split first bay.
        entry(4,(length(b,4)+length(b,5))/2,true);
        tint([2,7,9,11,13,15],[.747,.246,.093]);
        tint([17,21,25],[.828,.792,.715]);
        series.loggia=[.696,.695,.617];
        for(const i of [9,13]){
          entry(i,edge[i].windows[0][0]);
          edge[i]={...edge[i],entryAxes:[0]};
        }
        break;
    }
    b.series=series;
  }
  prepareEstateFacades50(models);
}

function frame(b,ux,uz){
  const n=Math.hypot(ux,uz),dx=ux/n,dz=uz/n;
  const u=Math.min(...b.p.map(([x,z])=>x*dx+z*dz));
  const v=Math.min(...b.p.map(([x,z])=>z*dx-x*dz));
  return {x:u*dx-v*dz,z:u*dz+v*dx,dx,dz};
}

export function renderEstateRoofs48(b,builder,base){
  renderEstateRoofs52(b,builder,base);
  if(b.i===2381&&b.c==='cinziak'&&b.p.length===33)malohontskaFittings133(b,builder,base);
  if(b.c!=='cinziak')return;
  if(b.i===854&&b.blockRoof&&b.rf?.m==='flat')return folded(b,builder,base);
  if(![3324,4711,4648].includes(b.i))return;
  // The antenna and plant room survey is tied to the original map
  // origin. Do not shift it along with the low ground projections.
  const plan=b.ends144?.plan?{p:b.ends144.plan}:b;
  const origin=b.i===3324?frame(plan,.58954,-.80774):b.i===4711?frame(b,.77561,.63121):frame(b,.49567,-.86851);
  const y=base+b.h;
  const box=(u,v,w,d,lo,hi,key='anthraciteMetal',color)=>
    roofBox(builder,origin,u,v,y+lo,y+hi,w,d,key,color);
  function mast(u,v,lo,top){
    builder.antennaPass?.(true);
    box(u,v,.115,.115,lo,top);
    box(u,v,1.05,.08,top-1.10,top-1.01);
    box(u,v,.62,.08,top-.63,top-.56);
    builder.antennaPass?.(false);
  }
  if(b.i===3324&&b.rf?.m==='flat'){
    // 197 distinct upper returns trace one raised core, not a pitched
    // envelope. SRF1 roof edge 31.0–31.5, core 33.7, two narrow
    // equipment clusters at opposite ends reach 36.1 m above street.
    box(15.91,8.48,8.72,5.15,.06,2.60,'plasterClean',[.36,.38,.40]);
    box(15.91,8.48,8.96,5.33,2.60,2.71,'roofFlatWhite');
    box(14.20,8.52,3.98,4.36,2.71,2.76,'roofBitumen');
    for(const v of [7.03,7.99,8.95,9.91])box(17.91,v,2.89,.50,2.71,2.81,'plasterClean',[.73,.73,.68]);
    mast(2.12,3.56,.03,5.12);
    mast(25.74,3.53,.03,5.11);
  }
  const flue=(u,v,w,d,h)=>{
    box(u,v,w,d,0,h-.10,'plasterClean',[.58,.51,.41]);
    box(u,v,w+.14,d+.14,h-.1,h);
  };
  if(b.i===4711&&b.rf?.m==='hip'){
    // Six short light stacks stand on the street slope at v ≈ 2.6 m.
    for(const u of [3.4,13.5,19.1,29.3,34.9,45.0])flue(u,2.68,.54,1.03,3.94);
    mast(24.28,5.3,2.78,7.11);
  }
  if(b.i===4648&&b.rf?.m==='mansard'){
    flue(3.04,4.74,.81,.56,4.31);
    flue(20.21,4.78,.85,.58,4.79);
  }
}

// #854 is an L. Its metal roof turns the corner at the shared short
// wing. The scan establishes the front and back rim and five upper
// edges. Interpolate the unseen centre ridge between those heights.
// Do not double the five cores with the default flat-roof version.
function folded(b,builder,base){
  const {frame:[x,z,dx,dz],rooms,rise,width}=b.blockRoof;
  const point=([u,v,y])=>[x+dx*u-dz*v,y,z+dz*u+dx*v];
  const face=(...p)=>{
    const uv=p.map(([u,v])=>[u/4,v/4]);
    if(p.length===3)builder.addTri('burgundyRoof',...p.map(point),...uv,[0,1,0],null,true);
    else builder.addQuad('burgundyRoof',...p.map(point),...uv,[0,1,0],null,true);
  };
  const top=base+b.h+.42,edge=top+.045,ridge=top+1.39;
  function wall(a,c){
    const len=Math.hypot(c[0]-a[0],c[1]-a[1]);
    const n=[(c[1]-a[1])/len,0,(a[0]-c[0])/len];
    const bottom=base+b.h-.02;
    builder.addQuad('burgundyRoof',point([a[0],a[1],bottom]),point([c[0],c[1],bottom]),
      point(c),point(a),[0,0],[len/4,0],[len/4,(c[2]-bottom)/4],[0,(a[2]-bottom)/4],
      [n[0]*dx-n[2]*dz,0,n[0]*dz+n[2]*dx],null,true);
  }
  const A=[-.11,3.55,edge],B=[88.03,3.55,edge],C=[88.03,16.58,edge];
  const D=[12.29,16.58,edge],E=[12.29,19.09,edge],F=[-.11,19.09,edge];
  const M=[6.09,10.06,ridge],N=[81.51,10.06,ridge],W=[6.09,19.09,ridge];
  face(A,B,N,M);face(B,C,N);face(C,D,M,N);face(D,E,W,M);face(F,A,M,W);
  for(const [a,c] of [[A,B],[B,C],[C,D],[D,E],[E,W],[W,F],[F,A]])wall(a,c);
  for(const [u,v] of rooms){
    const h=top+rise;
    const P=[u-width/2,v,h],Q=[u+width/2,v,h-.04];
    const R=[u+width/2,10.06,ridge+.03],S=[u-width/2,10.06,ridge+.03];
    face(P,Q,R,S);
    wall(P,Q);wall(Q,R);wall(R,S);wall(S,P);
  }
  return true;
}
