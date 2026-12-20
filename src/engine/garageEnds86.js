import {prepareGatehouse2791,renderGatehouse2791} from './gatehouse2791.js';
import {prepareGarageGables93,renderGarageGables93} from './garageGables93.js';
import {perforatedWall} from './facadePlan.js';
import {renderGable} from './houseGables.js';
import {roofBox} from './rimava.js';

function matched(b){
  if(!b.rf||b.ho?.length||b.west||b.zbgis||b.square||b.airborneRoof||!Number.isFinite(b.yg))return false;
  return b.i===2030&&(b.c==='house'||b.c==='garage')&&b.p?.length===6&&
    b.p[3][0]===345&&b.p[3][1]===800.4||
    b.i===2737&&b.c==='garage'&&b.p?.length===4&&
    b.p[3][0]===266.9&&b.p[3][1]===584.7;
}

export function prepareGarageEnds86(models){
  prepareGarageGables93(models);
  for(const b of models){
    if(b.i===2791){prepareGatehouse2791(b);continue;}
    if((b.i!==2030&&b.i!==2737)||!matched(b))continue;
    b.garageEnd86=true;
    b.c='garage';
    b.w='plasterClean';
    b.garageEntry=3;
    if(b.i===2030){
      // 2030_3 + 2024 orthophoto. The bright deck covers the entire L.
      // SRF1 returns at 3.21 m above the datum and apron at .35 m,
      // with the cap one voxel above the deck. No residential mansard.
      b.h=2.86;
      b.rf={m:'flat'};
      b.x='#f2e7df';
      b.r='roofFlatWhite';
      b.surveyRidge=2.94;
      b.gateCounts={3:1};
      b.surveyGates={3:[{span:[1.78,2.52],height:2.12,rgb:[119,62,69]}]};
    }else{
      // 2737_3 and the SRF1 triangular end, with crest at ~3.6 m.
      // The concealed rear end follows the roof axis on the orthophoto.
      b.h=2.46;
      b.rf={m:'hip',e:b.p};
      b.x='#d8cfc6';
      b.r='roofBrownTile';
      b.rise=1.11;
      b.surveyRidge=b.h+b.rise;
      b.garageGable={edge:0};
    }
    b.estimate={source:'scan',h:b.h};
    b.calibrated=false;
  }
}

export function renderGarageEnds86(b,builder,dem,grid){
  if(b.i===2791)return renderGatehouse2791(b,builder,grid);
  if(b.garageGable93&&renderGarageGables93(b,builder,grid))return true;
  if(!b.garageEnd86||!matched(b)||b.h<2.1)return false;
  const p=b.p,[x,z]=p[3],[a,c]=p[4%p.length],L=Math.hypot(a-x,c-z);
  const dx=(a-x)/L,dz=(c-z)/L,frame={x,z,dx,dz};
  const pos=(u,d)=>[x+dx*u-dz*d,z+dz*u+dx*d];
  if(b.i===2030){
    // Sheet-metal hood over the two standard operable-looking leaves.
    const [X,Z]=pos(1.78,.038),y=dem.surfaceAt(X,Z);
    if(b.h>2.42)roofBox(builder,frame,1.78,.117,y+2.24,y+2.36,2.87,.31,
      'plasterClean',[.22,.10,.079]);
    return false;
  }
  // 2737_3 is open. Model a usable parking recess within the original
  // footprint. The depth is an estimate, leaving the full rear wall.
  const base=b.yg+.14,H=base+b.h,paint=[.687,.623,.578];
  const l=.81,r=3.54,depth=6.77,head=Math.min(2.12,b.h-.08);
  const n=[-dz,0,dx],left=pos(l,0),right=pos(r,0);
  const backL=pos(l,-depth),backR=pos(r,-depth);
  const ring=[...p,left,backL,backR,right];
  const wall=(A,B,top,tint,opening)=>{
    const ax=B[0]-A[0],az=B[1]-A[1],D=Math.hypot(ax,az);
    perforatedWall(builder,A,[ax/D,az/D],[-az/D,0,ax/D],D,base,-2,top,[],tint,
      'plasterClean',undefined,opening);
  };
  for(let i=0;i<4;i++)wall(p[i],p[(i+1)%4],b.h,paint,i===3?[l,r,head]:null);
  for(let i=4;i<7;i++)wall(ring[i],ring[i+1],head,i===5?[.083,.076,.073]:[.25,.236,.214]);
  const plate=(y,key,normal,tint)=>{
    const at=([X,Z])=>[X,base+y,Z];
    builder.addQuad(key,at(left),at(right),at(backR),at(backL),
      [0,0],[1,0],[1,2.6],[0,2.6],normal,tint);
  };
  plate(head,'plasterClean',[0,-1,0],[.28,.26,.23]);
  plate(.04,'plasterClean',[0,1,0],[.15,.143,.136]);
  grid.addPolygon(ring);
  grid.addCeiling?.([left,right,backR,backL],base+head);

  const pitch=(A,B,C)=>builder.addTri(b.r,A,B,C,
    ...[A,B,C].map(([X,,Z])=>[X/3,Z/3]),[0,1,0],null,true);
  renderGable(b.garageGable,b,H,builder,pitch,paint);
  // One small round dark air vent visible just beneath the ridge.
  const vent=(u,h)=>{
    const [X,Z]=pos(1.89+u,.013);
    return [X,H+.47+h,Z];
  };
  const arc=i=>vent(.069*Math.cos(i*Math.PI/6),.069*Math.sin(i*Math.PI/6));
  for(let i=0;i<12;i++)builder.addTri('anthraciteMetal',vent(0,0),arc(i),arc(i+1),
    [.5,.5],[1,0],[1,1],n);
  return true;
}
