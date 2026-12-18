import {roofBox} from './rimava.js';
import {Color} from 'three';
import {schoolFace} from './schoolFronts.js';

// SRF1 cross-sections and available registered wall photographs.
// Distance is measured from the first end of the original edge. Where
// trees obscure part of a run the visible posts set the remaining pitch.
const plans=new Map();
const color=s=>new Color('#'+s).toArray();
const light=(x,w,b,t,type='light')=>({x,w,b,t,type});
const door=(x,w,t)=>light(x,w,0,t,'door');
const row=(xs,w,...levels)=>levels.flatMap(([b,t])=>xs.map(x=>light(x,w,b,t)));
const band=(b,t,tint,l=0,r=100)=>({b,t,l,r,color:color(tint)});
const add=(id,edges,tint,cells=[],bands=[],canopy)=>{
  for(const j of edges)plans.set(id+'_'+j,{cells:cells.flat(),bands,color:color(tint),canopy});
};

// Čerenčianska, deep sheltered opening and a staircase beside it.
// The return (4656_3) retains its surveyed sash material in streetHouses.
add(4656,[0],'d7bcad',[light(6.37,8.85,0,4.14,'recess'),
  row([4.88],1.17,[4.67,5.95],[7.64,8.85],[10.49,11.73])]);

// Both end elevations have a deep brown pair of doors under the
// projecting glazing. The latter crosses the line of the eaves.
const stone=[band(-.5,.51,'868481')];
add(3716,[1],'e2d4c3',[door(3.78,1.91,3.21),light(.65,.89,1.1,2.45)],stone,[2.52,6.17,4.1,.94]);
add(3716,[4],'e2d4c3',[door(7.21,1.72,3.1),light(1.1,1.23,1.29,2.4)],stone,[4.91,8.79,4.1,.97]);

// Železničná. Eight regular axes frame the narrow stair bay.
// Short end has just one inset column with railings.
const apricot='efc6ae', chalk='e9d8d6';
add(4271,[0],apricot,[row([1.84,5.6,9.23,12.9,19.39,23.06,26.79,30.43],1.53,
  [2.38,3.97],[5.49,7.06],[8.45,10]),door(16.37,2.08,2.74),
  row([16.15],1.54,[3.93,5.31],[6.91,8.03],[8.16,9.78])],
  [band(-.6,1.23,'968979'),band(1.23,11.11,chalk,13.78,18.68)],[14.2,18.64,3.52,1.21]);
add(4271,[1],apricot,[row([6.89],1.42,[2.46,4.21],[5.54,7.26],[8.45,10.1])],
  [band(-.6,1.42,'968979'),band(1.42,11.11,chalk,5.68,8.36)]);

// Daxnerova. The basement windows sit underneath the taller sashes.
// The pediment caps sit on the same centres as the high openings.
const daxner=new Map([[3,[1.83,3.88,5.82]],[5,[4.04,7.63,9.73]]]);
for(const [i,xs] of daxner)add(4753,[i],'e6e1d4',[row(xs,1.14,[.33,1.42],[2.71,5.08])],
  [band(-.52,1.82,'bcb8ad'),band(1.82,2.05,'f5eedb'),band(6.11,6.26,'fff7e2')]);

// Green end under the taller, pitched roof section of 1145.
add(1145,[7],'91b372',[row([3.14,8.44],1.67,[1.57,2.87],[4.29,5.65])],
  [band(.44,7.55,'858d8e',4.19,7.18),...stone]);

const mint='b6cfbf',stairs=band(.43,9.95,'b3b0bb',4.36,7.85);
add(4926,[1],mint,[row([5.51],1.46,[3.12,4.31],[6.63,7.95])],[stairs,...stone]);
add(4926,[3],mint,[light(5.58,10.82,.66,3.19),
  light(6.08,1.69,4.13,6.95,'deepRibbon'),light(6.08,1.69,7.97,9.86,'deepRibbon')],
  [stairs,...stone]);

// The end of the office has two large blue fields. Lettering in
// the registered view is unreadable, so only model the panel outlines.
add(5266,[1],'e5e2d6',[row([8],1.21,[2.05,3.5],[4.97,6.37],[7.83,9.1],[10.72,12]),
  row([4.1,12.06],1.21,[4.97,6.37])],
  [[0,4.51],[11.17,15.4]].flatMap(([l,r])=>[band(7.55,9.72,'677d9c',l,r),
    band(9.78,12.31,'4771a7',l,r)]));
add(5266,[4],'e5e2d6',[row([1.63,5.05,8.65],1.99,[2.82,4.03],[5.37,6.83],[8.18,9.52],[10.66,12.04])]);

// Returns of the building on Kpt. Šmála, street side in westHomeFronts.
const red=[...stone,band(4.2,4.46,'994d45')];
add(1812,[2],'ede3ce',[row([1.55,4.65,6.95],.98,[2.01,3.45]),light(3.07,2.05,5.42,6.54)],red);
add(1812,[7],'ede3ce',[light(4.35,2.14,5.42,6.54),light(4.38,1.36,2.01,3.45),
  row([1.52],.86,[2,3.4],[4.18,5.2])],red);

// Recessed rear service door and one side light in the clear SRF1
// slices. The other end of this building is hidden by the neighbouring wing.
add(1593,[2],'94bec1',[door(4.79,1.77,2.77)],stone);
add(1593,[3],'94bec1',[light(4,1.43,1.36,2.77)],stone);

// Solid end walls and the two different ends on Školská.
add(1608,[1],'dfb8ad',[],stone);
add(5054,[1],'eabda4',[],stone);
add(1607,[2],'d3d5cc',[],stone);
add(3301,[1],'d99869',[],stone);
// The short white end in 3301_3 has five transoms and one stair
// axis above. Only the first 12 m of the rear are clearly resolved.
add(3301,[3],'deded5',[row([1.53,4.04,6.54,9.02,11.52],1.43,[2.39,3.29]),
  row([6.56],1.34,[4.79,6.28],[8.46,9.88])],stone);
add(3301,[4],'e0dfd6',[row([1.73,4.78,7.89,10.91],2.12,[4.83,6.48]),
  row([1.73,4.78,7.89],2.12,[8.13,9.77])],stone);
add(2910,[18],'ede3c9',[],[band(2.57,2.78,'dac69d'),band(6.76,6.94,'dac69d'),band(11.25,11.48,'dac69d')]);

export const civicFaceKeys=Object.freeze([...plans.keys()]);
const ids=new Set(civicFaceKeys.map(k=>parseInt(k,10)));
export function renderCivicFace54(b,i,builder,base,dem){
  if(!ids.has(b.i))return false;
  const key=b.i+'_'+i,plan=plans.get(key);
  if(!plan)return false;
  const [x,z]=b.p[i],[a,c]=b.p[(i+1)%b.p.length];
  if(!schoolFace(b,key,builder,base,dem,null,[x,z],[a,c],plan))return false;
  const len=Math.hypot(a-x,c-z),dx=(a-x)/len,dz=(c-z)/len;
  const p=(u,v,d)=>[x+dx*u-dz*d,base+v,z+dz*u+dx*d];
  const face=(material,l,r,s,t,d,col)=>builder.addQuad(material,p(l,s,d),p(r,s,d),p(r,t,d),p(l,t,d),
    [0,0],[1,0],[1,1],[0,1],[-dz,0,dx],col);
  const glazing=(l,r,s,t,count)=>{
    face('trimWhite',l-.08,r+.08,s-.08,t+.08,.042);
    face('winGlassModern',l,r,s,t,.054);
    for(let j=1;j<count;j++){
      const u=l+(r-l)*j/count;
      face('trimWhite',u-.032,u+.032,s,t,.069);
    }
    face('trimWhite',l,r,t-.43,t-.37,.072);
  };
  if(b.i===3716){
    const shift=b.h-5.1;
    if(i===1)glazing(2.65,6.3,4.28+shift,6.55+shift,4);
    else glazing(4.88,8.56,4.15+shift,6.25+shift,4);
    const q=plan.cells[0],l=q.x-q.w/2,r=q.x+q.w/2;
    face('plasterClean',l,r,.05,q.t-.57,-.15,color('60443c'));
    face('plasterClean',q.x-.026,q.x+.026,.05,q.t-.57,-.13,color('392825'));
  }
  if(key==='3301_3'){
    // The vertical steel access ladder at U=10.2. The protective
    // cage projects just over a metre. Stop at the roof in this LOD.
    const steel=(u,d,y,t,w,l)=>roofBox(builder,{x,z,dx,dz},u,d,base+y,base+t,w,l,'anthraciteMetal');
    for(const u of [9.97,10.46]){
      steel(u,.32,1.14,b.h,.049,.048);
      for(let y=1.34;y<b.h-.12;y+=1.69)steel(u,.16,y,y+.044,.049,.36);
    }
    for(let y=1.3;y<b.h;y+=.29)steel(10.215,.32,y,y+.031,.51,.04);
    for(const u of [9.79,10.64])steel(u,1.07,2.22,b.h,.03,.03);
    for(let y=2.23;y<b.h-.04;y+=.92){
      steel(10.215,1.07,y,y+.031,.88,.031);
      for(const u of [9.79,10.64]){
        steel(u,.69,y,y+.031,.031,.78);
        steel(u<10?9.88:10.55,.32,y,y+.031,.21,.031);
      }
    }
  }
  if(key==='1145_7'){
    const shift=b.h-7.55;
    for(const u of [3.14,8.44])glazing(u-.835,u+.835,7.35+shift,8.67+shift,2);
  }
  if(key==='4271_1'||key==='4926_3'){
    const ledges=key==='4271_1'?[2.46,5.54,8.45]:[4.13,7.97];
    const center=key==='4271_1'?6.89:6.08;
    for(const y of ledges){
      for(const h of [.07,.88])face('anthraciteMetal',center-.88,center+.88,y+h,y+h+.046,.086);
      for(let j=-5;j<=5;j++){
        const u=center+j*.17;
        face('anthraciteMetal',u-.018,u+.018,y+.02,y+.91,.08);
      }
    }
  }
  if(b.i===4753){
    for(const u of daxner.get(i)){
      for(const a of [-.65,.65])face('trimWhite',u+a-.07,u+a+.07,2.57,5.23,.05);
      roofBox(builder,{x,z,dx,dz},u,.075,base+5.23,base+5.35,1.69,.2,'trimWhite');
      builder.addTri('plasterClean',p(u-.83,5.35,.1),p(u+.83,5.35,.1),p(u,5.72,.1),
        [0,0],[1,0],[.5,.3],[-dz,0,dx],color('f7efd9'));
    }
  }
  return true;
}
