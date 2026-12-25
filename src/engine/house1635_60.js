// Dom Tehlová 1500/12 (building 1635). The 2024 orthophoto shows only its
// foundations and the model kept a guessed hipped box on the cadastral
// ring. The owner states the house stands; the 2026 ground scan
// (public/scan-tiles) has it as a shell: an L of two gabled blocks, ridges
// across the plot, and a single-storey annex towards the street.
// Every number is read from that cloud and kept in house1635-60.json with
// what the cloud does not show (render, glazing, three of the walls).
import {Color} from 'three';
import data from '../data/house1635-60.json' with {type:'json'};
import {perforatedWall} from './facadePlan.js';
import {photo61,extras61} from './house1635_61.js';

export const house1635=data;
const tone=hex=>new Color(hex).toArray();
// v61: materials and colours as the photo crops show them (house1635-61.json).
const c61=photo61.colors;
const brick=tone(c61.brick.hex),light=tone(c61.block.hex),grey=tone(c61.annex.hex),cream=tone(c61.annexBand.hex);
const timber=tone(c61.timber.hex);
const slate=tone(c61.roof.hex),dark=tone(data.colors.void.hex);
const {o,d,n}=data.frame,[west,east]=data.blocks,annex=data.annex;
const xz=(s,t)=>[o[0]+d[0]*s+n[0]*t,o[1]+d[1]*s+n[1]*t];
const at=(s,t,h)=>{const [x,z]=xz(s,t);return [x,data.zero+h,z];};
const S=[d[0],0,d[1]],N=[-d[0],0,-d[1]],E=[n[0],0,n[1]],W=[-n[0],0,-n[1]];
const low=-1.6;

// Top of the roof of a block above the line s.
export const roofAt60=(k,s)=>k.ridge[1]-(s<k.ridge[0]?k.north*(k.ridge[0]-s):k.south*(s-k.ridge[0]));
const top=(k,s)=>roofAt60(k,s)-data.roofGap;

export function useHouse1635(models){
  const b=models.find(m=>m.i===data.id);
  if(!b||b.p?.length!==6||b.aerial||b.surveyWings||Math.hypot(b.p[1][0]-o[0],b.p[1][1]-o[1])>.05)return false;
  b.house60=data;
  return true;
}

// A wall on a line of constant s (along t) or constant t (along s).
// cells: [from,to,bottom,top] along the wall; crest: heights at both ends
// and, for a gable, the ridge.
function wall(builder,axis,c,[a,b],normal,rgbAt,cells,crest){
  const p=(q,h)=>axis==='s'?at(c,q,h):at(q,c,h);
  const [x,z]=axis==='s'?xz(c,a):xz(a,c),[x1,z1]=axis==='s'?xz(c,b):xz(b,c);
  const L=b-a,t=[(x1-x)/L,(z1-z)/L];
  const flat=Math.min(...crest.map(q=>q[1]));
  const holes=cells.map(([l,r,s,e])=>({l:l-a,r:r-a,b:s,t:e}));
  const cut=photo61.brickTop,body=rgbAt==='annex'?grey:light;
  if(rgbAt==='brick'){
    perforatedWall(builder,[x,z],t,normal,L,data.zero,low,cut,holes.filter(h=>h.t<=cut),brick);
    perforatedWall(builder,[x,z],t,normal,L,data.zero,cut,flat,holes.filter(h=>h.b>=cut),light);
  }else perforatedWall(builder,[x,z],t,normal,L,data.zero,low,flat,holes,body);
  if(rgbAt==='annex'){
    const y0=flat-c61.annexBand.h,q=(u,y)=>{const P=p(a+u,y);return [P[0]+normal[0]*.02,P[1],P[2]+normal[2]*.02];};
    builder.addQuad('plasterClean',q(0,y0),q(L,y0),q(L,flat),q(0,flat),[0,0],[L/3,0],[L/3,.1],[0,.1],normal,cream);
  }
  // Gable above the level part.
  const ring=[[a,flat],[b,flat],...crest.slice().reverse().filter(q=>q[1]>flat+.01)];
  for(let i=1;i+1<ring.length;i++){
    const P=ring[0],Q=ring[i],R=ring[i+1];
    builder.addTri('plasterClean',p(...P),p(...Q),p(...R),[P[0]/4.2,P[1]/4.2],[Q[0]/4.2,Q[1]/4.2],[R[0]/4.2,R[1]/4.2],normal,light);
  }
  // Openings: the cloud has no returns there; a dark niche, no invented frame.
  const inn=normal.map(v=>-v*.3),sh=([X,Y,Z])=>[X+inn[0],Y,Z+inn[2]];
  for(const [l,r,s,e] of cells){
    const A=p(l,s),B=p(r,s),C=p(r,e),D=p(l,e);
    const q=(P,Q,R,Z,nn,rgb)=>builder.addQuad('plasterClean',P,Q,R,Z,[0,0],[1,0],[1,1],[0,1],nn,rgb);
    q(sh(A),sh(B),sh(C),sh(D),normal,dark);
    const side=[t[0],0,t[1]];
    q(A,sh(A),sh(D),D,side,body);
    q(B,sh(B),sh(C),C,side.map(v=>-v),body);
    q(A,B,sh(B),sh(A),[0,1,0],body);
    q(D,C,sh(C),sh(D),[0,-1,0],body);
  }
}

// One roof plane as a thin slab: top, underside and the four edges.
function plane(builder,k,s0,s1){
  const [t0,t1]=k.over,g=.16;
  const c=[[s0,t0],[s0,t1],[s1,t1],[s1,t0]].map(([s,t])=>at(s,t,roofAt60(k,s)));
  const u=c.map(([x,y,z])=>[x,y-g,z]);
  const run=Math.hypot(s1-s0,roofAt60(k,s1)-roofAt60(k,s0))/2.4,w=(t1-t0)/2.4;
  builder.addQuad('roofSlate',c[0],c[1],c[2],c[3],[0,0],[w,0],[w,run],[0,run],[0,1,0],slate,true);
  // v61: the gables are open, so the underside is seen: bare timber.
  builder.addQuad('plasterClean',u[0],u[1],u[2],u[3],[0,0],[w,0],[w,run],[0,run],[0,-1,0],timber,true);
  const edge=(i,j,nrm)=>builder.addQuad('plasterClean',c[i],c[j],u[j],u[i],[0,0],[1,0],[1,.1],[0,.1],nrm,slate);
  edge(0,1,s0<s1?N:S);edge(2,3,s0<s1?S:N);edge(1,2,E);edge(3,0,W);
}

export function renderHouse1635(b,builder,grid){
  if(!b.house60)return false;
  const w={...data.walls,...Object.fromEntries(Object.entries(photo61.walls).map(([k,v])=>[k,{...data.walls[k],...v}]))};
  const plate=photo61.gables.plate,open=(a,c)=>[[a,plate],[c,plate]];
  const level=(k,s,a,c)=>[[a,top(k,s)],[c,top(k,s)]];
  const [ws0,ws1]=west.s,[es0,es1]=east.s,[wt0,wt1]=west.t,[et0,et1]=east.t;
  // North wall under both roofs.
  wall(builder,'s',ws0,[wt0,wt1],N,'light',[],level(west,ws0,wt0,wt1));
  wall(builder,'s',es0,[et0,et1],N,'light',[],level(east,es0,et0,et1));
  // Gables.
  // v61: no masonry above the wall plate, the roof frame stands open.
  wall(builder,'t',et1,[es0,es1],E,'light',w.east.openings,open(es0,es1));
  wall(builder,'t',wt0,[ws0,ws1],W,'brick',w.west.openings,open(ws0,ws1));
  // The taller west block shows above the east roof and beside the yard.
  wall(builder,'t',wt1,[ws0,ws1],E,'brick',[],open(ws0,ws1));
  // Street side of both blocks.
  wall(builder,'s',es1,[et0,et1],S,'light',w.mainS.openings,level(east,es1,et0,et1));
  wall(builder,'s',ws1,[wt0,wt1],S,'brick',w.wingS.openings,level(west,ws1,wt0,wt1));
  // Annex.
  const [at0,at1]=annex.t,[as0,as1]=annex.s,flat=(a,c)=>[[a,annex.top],[c,annex.top]];
  wall(builder,'s',as1,[at0,at1],S,'annex',w.annexS.openings,flat(at0,at1));
  wall(builder,'t',at1,[as0,as1],E,'annex',[],flat(as0,as1));
  wall(builder,'t',at0,[as0,as1],W,'annex',w.annexW.openings,flat(as0,as1));
  builder.addQuad('roofSlate',at(as0,at0,annex.top),at(as0,at1,annex.top),at(as1,at1,annex.top),at(as1,at0,annex.top),
    [0,0],[2,0],[2,3],[0,3],[0,1,0],slate);
  for(const k of data.blocks){
    plane(builder,k,k.eave[0],k.ridge[0]);
    plane(builder,k,k.ridge[0],k.eave[1]);
  }
  extras61(builder,at,{west,east,roofAt:roofAt60,gap:data.roofGap});
  grid?.addPolygon([xz(ws0,wt0),xz(ws0,et1),xz(es1,et1),xz(es1,wt1),xz(ws1,wt1),xz(ws1,wt0)]);
  grid?.addPolygon([xz(as0,at0),xz(as0,at1),xz(as1,at1),xz(as1,at0)]);
  return true;
}
