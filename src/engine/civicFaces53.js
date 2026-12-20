import {renderCivicDetail55} from './civicDetails55.js';
import {roofBox} from './rimava.js';
import {Color} from 'three';
import {schoolFace} from './schoolFronts.js';

// SRF1 cross-sections and available registered wall photographs.
// Distance is measured from the first end of the original edge. Where
// trees obscure part of a run the visible posts set the remaining pitch.
const plans=new Map();
const color=s=>new Color('#'+s).toArray();
const seq=(x,d,n)=>Array.from({length:n},(_,i)=>x+d*i);
const light=(x,w,b,t,type='light')=>({x,w,b,t,type});
const door=(x,w,t)=>light(x,w,0,t,'door');
const row=(xs,w,...levels)=>levels.flatMap(([b,t])=>xs.map(x=>light(x,w,b,t)));
const band=(b,t,tint,l=0,r=100)=>({b,t,l,r,color:color(tint)});
const add=(id,edges,tint,cells=[],bands=[],canopy)=>{
  for(const j of edges)plans.set(id+'_'+j,{cells:cells.flat(),bands,color:color(tint),canopy});
};

// Okružná: solid return behind the external stair. Photo 6_2 shows
// the dark red parapet wrapping around onto the narrow return.
const mint='bcc8ad';
add(6,[0],mint,[light(7.68,1.24,1.27,2.77)]);
add(6,[2],mint); // the open gallery above wraps all three sides in civicRoofs53
add(6,[17,19],mint);
add(6,[18],mint,[door(1.31,1.27,2.17),light(1.29,1.72,2.24,4.17)]);

// Swimming pool. Three unequal panes in the return (photo 908_18).
// On the measured pool shell this end is open between two inclined fins.
add(908,[18],'dadadd',[
  ...[[.76,1.38],[2.54,1.96],[4.55,1.78]].flatMap(([x,w])=>row([x],w,[2.08,4.47],[4.56,7.99]))
]);
add(908,[19],'c9cdd0');
// The rear is largely obscured. No repeated window grid can be
// confirmed. The light edge on the short wall meets the rear eave.
add(3155,[0],'96979b');
add(3155,[1],'96979b',[],[band(5.34,5.51,'e6ddbf')]);

// 1725_5, pass 9. Right ground-floor reveals at U=9.75, 15.67,
// 21.72 and 27.61. Depth below the spandrel is 1.33-1.35 m,
// compared with 0.36-0.42 m above. The four upper lights repeat
// every 1.2 m. The partly hidden lower frames use the same axes.
const bays=seq(7.39,5.98,4);
const bars=x=>[x-1.2,x,x+1.2];
add(1725,[5],'c6d0b9',[
  row([.99,2.95],.86,[2.04,3.04],[5.7,6.76]).map(q=>({...q,depth:.28})),
  bays.map(x=>({...light(x,4.64,0,3.27,'deepRibbon'),depth:1.34,mullions:bars(x),rail:[]})),
  bays.map(x=>({...light(x,5.02,4.90,6.87),depth:.39,mullions:bars(x),rail:.65}))
]);

// Školská and its neighbour. Each has three tiers of triplets on
// the long bay; the exposed stair end has only a single vertical run.
const foot=[band(-.5,1.06,'938f87')];
add(3869,[1],'d9d8ca',[row([2.31,5.94,9.52],2.08,[1.41,2.92],[4.35,5.75],[7.24,8.65])],foot);
add(3869,[6],'d9d8ca',[light(5.43,2.64,6.88,8.47)],foot);
add(3876,[2],'e0dcd2',[row([5.96],1.02,[4.27,5.72],[7.18,8.6])],foot);
add(3876,[3],'e0dcd2',[row([2.16,5.67,9.31],2.04,[1.51,2.99],[4.25,5.78],[7.21,8.61])],foot);
add(3876,[8],'e0dcd2',[],foot);

// The cameras see a short row of narrow windows low down on 3850_0,
// with one central light above. No repeating office grid on this end.
add(3850,[0],'cdc5bb',[row([6.17,8.27,10.48],.8,[2.7,3.81]),
  row([8.18],1.19,[6.06,7.58],[9.89,11.38])],foot);
add(3850,[6],'cdc5bb',[],foot);

// Daxnerova. Keep the low lights below the street windows. The
// covered recess between the two wings has a much lower soffit.
const sand='e3ddd0';
add(4844,[1],sand,[row([2.54],1.12,[1.03,1.96],[3.57,5.4])]);
add(4844,[5],sand);
add(4844,[6],sand,[door(1.66,1.67,2.13),light(1.72,1.16,3.58,5.3),light(1.71,.98,7.37,8.54)],
  [band(6.44,8.62,'9f4f4e')],[.03,2.96,2.97,1.48]);
add(4844,[10,14],sand,[
  {...light(2.45,1.73,.65,1.94),depth:.23},
  {...light(2.45,1.73,3.5,5.48),depth:.25,rail:[]}
]);

// The openings on the diagonal pavilion lie behind a continuous
// stone base. Only the single measured row faces the street.
add(5049,[8],'d7bc9a',[row([1.37,4.58,7.58,10.51,13.43,16.42,19.5],1.34,[2.38,4.61])],
  [band(-.48,.78,'90806e'),band(4.87,5.07,'e6caaa')]);
add(5056,[0],'c3b9ab',[door(6.8,1.58,3.74),row([6.69],1.64,[4.18,5.69],[6.79,8.15],[9.31,10.71])],
  [band(-.48,1.27,'827871'),band(1.27,11.02,'d6cdbf',5.26,8.44)]);

// Registered street frames 2907_7, 2907_9. Both short ends of
// the pilastered facade have wider, paired windows.
const ochre=[band(-.47,.38,'988977'),band(1.5,1.66,'dbb25b'),band(3.35,3.51,'e2b953'),
  band(4.88,5.17,'e3c277')];
// Above the timber leaves the transom sits about 2/3 of the way
// up the opening. The wider end bay has three lower lights.
add(2907,[7],'eee5ca',row([1.01,3.17,5.37,7.59,9.74],1.18,[1.64,3.86])
  .map(q=>({...q,depth:.27,mullions:[q.x],rail:.65})),ochre);
add(2907,[5,9],'eee5ca',[{...light(3.05,2.03,1.64,3.91),depth:.27,mullions:[2.71,3.39],rail:.65}],ochre);

// Hotel Carrera. The small light in the return and vertical HOTEL lettering are
// visible on 5579_0. Only the corner pair breaks the upper cadence.
const peach='e1c4b5';
add(5579,[0],peach,[{...light(2.86,.79,1.85,2.43),depth:.16}],[band(-.49,3.08,'965a4d',1.62),band(8.76,9.03,'935544')]);
add(5579,[1],peach,[row(seq(5.57,3.59,7),1.26,[3.98,5.6],[6.84,8.41]),
  row([29.91,31.02],.91,[3.98,5.6],[6.84,8.41]),light(5.58,1.37,1.55,2.53),
  row([9.16,12.64,16.38],1.26,[.39,2.5]),door(20.5,3.62,3.01),door(30.87,3.61,3.01)],
  [band(-.49,3.08,'995e50'),band(5.85,6.37,'bb7c5e'),band(8.55,8.86,'a85844')]);

// The long office has a pale end gable with an offset dark entrance.
add(2,[2],'cbb59e',[light(4.14,.91,1.34,2.36),light(8.21,5.18,0,2.85,'recess')],
  [band(-.5,.4,'817769'),band(3.84,3.99,'b18e7b')]);

export const civicFaceKeys=Object.freeze([...plans.keys()]);
const ids=new Set(civicFaceKeys.map(k=>parseInt(k,10)));
export function renderCivicFace53(b,i,builder,base,dem,collision){
  if(!ids.has(b.i))return false;
  const key=b.i+'_'+i,plan=plans.get(key);
  if(!plan)return false;
  const [x,z]=b.p[i],[a,c]=b.p[(i+1)%b.p.length];
  const bronze=color(b.i===2907?'8e5541':'8d614e');
  const sink=key==='908_18'||b.i===2907?{
    addTri(...args){builder.addTri(...args);},
    addPanel:builder.addPanel?.bind(builder),
    addQuad(k,a,c,d,e,u,v,w,t,n,rgb){
      const trim=k==='trimWhite';
      builder.addQuad(trim?'plasterClean':k,a,c,d,e,u,v,w,t,n,trim?bronze:rgb);
    }
  }:builder;
  // 908_19 is the sill of a triangular side, closed above it in
  // plavaren90. A rectangular wall to the eave would cover the slope.
  const wall=b.plavaren90?{...b,h:i===19 ? .10:b.surveyRidge}:
    b.i===6&&(i===2&&b.civicRoof53||i>=17)?{...b,h:4.31}:b;
  if(!schoolFace(wall,key,sink,base,dem,null,[x,z],[a,c],plan))return false;
  const len=Math.hypot(a-x,c-z),dx=(a-x)/len,dz=(c-z)/len;
  const p=(u,v,d)=>[x+dx*u-dz*d,base+v,z+dz*u+dx*d];
  const face=(material,l,r,s,t,d,col)=>builder.addQuad(material,p(l,s,d),p(r,s,d),p(r,t,d),p(l,t,d),
    [0,0],[1,0],[1,1],[0,1],[-dz,0,dx],col);

  // The outside stair is isolated in the depth slice 0.35–0.9 m.
  // The slope is measured; tread count and rail sections are estimates.
  const obstacle=(l,r,s,t)=>collision?.addPolygon([[l,s],[l,t],[r,t],[r,s]]
    .map(([u,d])=>[x+dx*u-dz*d,z+dz*u+dx*d]));
  const box=(u,d,lo,hi,w,depth,tint)=>roofBox(builder,{x,z,dx,dz},u,d,
    base+lo,base+hi,w,depth,'plasterClean',tint);
  // Only the first recess has a continuous light apron resolved
  // 0.34 m in front of the glass. Its hidden base is estimated.
  if(key==='1725_5')box(8.06,-1.19,-.46,1.79,3.1,.36,color('c1c6b8'));
  if(key==='6_0'){
    const iron=color('843730'),steel=color('878785'),end=7.41;
    const [ex,,ez]=p(end,0,.42),foot=dem.surfaceAt(ex,ez)-base;
    const level=u=>4.31+(foot-4.31)*u/end;
    const step=end/24;
    for(let j=0;j<24;j++){
      const height=level(j*step);
      box((j+.5)*step,.4,height-.18,height,step,.83,steel);
    }
    for(let j=0;j<=8;j++){
      const u=j*end/8;
      box(u,.78,level(u)-.14,level(u)+1.08,.055,.06,iron);
    }
    for(const [h,thick] of [[-.12,.21],[.53,.036],[1.04,.063]]){
      const a=level(0)+h,b=level(end)+h;
      const pts=[p(0,a,.817),p(end,b,.817),p(end,b+thick,.817),p(0,a+thick,.817)];
      const uv=[[0,0],[1,0],[1,1],[0,1]];
      builder.addQuad('plasterClean',...pts,...uv,[-dz,0,dx],iron);
      builder.addQuad('plasterClean',...pts.reverse(),...uv,[dz,0,-dx],iron);
    }
    obstacle(0,end,-.02,.84);
  }
  if(key==='2_2'){
    // The red returns beyond the end wall form a pitched canopy.
    // The ridge is near u=7.9 and continues past depth 7 m.
    const iron=color('893832'),uv=[[0,0],[1,0],[1,2],[0,2]];
    for(const [u,sign] of [[4.62,-1],[10.78,1]]){
      const eave=2.57,ridge=3.92,slope=(ridge-eave)/Math.abs(7.91-u);
      const n=[dx*slope*sign,1,dz*slope*sign].map(v=>v/Math.hypot(slope,1));
      const pts=[p(u,eave,0),p(7.91,ridge,0),p(7.91,ridge,7.23),p(u,eave,7.23)];
      builder.addQuad('plasterClean',...pts,...uv,n,iron);
      builder.addQuad('plasterClean',...pts.reverse(),...uv,n.map(v=>-v),iron);
      box(u,3.61,eave-.12,eave,.1,7.24,iron);
      for(const d of [3.34,6.99]){
        box(u,d,-.55,eave,.11,.11,iron);
        obstacle(u-.08,u+.08,d-.08,d+.08);
      }
    }
  }
  if(key==='6_18'){
    // The top landing is the roof of the narrow entrance bay. Above
    // 5.6 m the points recede by 1.1 m to the main wall behind it.
    const [X,Z]=b.p[17],[A,C]=b.p[0],railing=color('853b37');
    const t=4.31;
    const frame={x,z,dx,dz};
    roofBox(builder,frame,len/2,-.01,base+t+.23,base+t+1.06,len,.07,'plasterClean',railing);
    for(const u of [.04,len/2,len-.04]){
      roofBox(builder,frame,u,-.01,base+t,base+t+1.21,.06,.065,'plasterClean',railing);
    }
    roofBox(builder,frame,len/2,-.01,base+t+1.16,base+t+1.22,len,.08,'trimWhite');
    builder.addQuad('plasterClean',[X,base+t,Z],[A,base+t,C],[A,base+b.h,C],[X,base+b.h,Z],
      [0,0],[1,0],[1,1],[0,1],[-dz,0,dx],color(mint));
  }
  if(key==='5579_1')renderCivicDetail55(key,builder,base,dem,collision,[x,z],[a,c]);
  if(key==='4844_10'||key==='4844_14'){
    // The two street cellar windows each have a diagonal steel mesh,
    // visible through the fence on both frames. Clip both directions
    // at the edges of the reveals, keeping the glazing recessed.
    const steel=color('aca9a3');
    for(const sign of [-1,1])for(let j=-5;j<=5;j++){
      const f=u=>1.295+sign*(u-2.45)+.25*j;
      const l=Math.max(1.59,2.45-sign*.25*j-.625),r=Math.min(3.31,2.45-sign*.25*j+.625);
      const d=sign>0?-.067:-.052;
      builder.addQuad('plasterClean',p(l,f(l)-.014,d),p(r,f(r)-.014,d),
        p(r,f(r)+.014,d),p(l,f(l)+.014,d),[0,0],[1,0],[1,1],[0,1],[-dz,0,dx],steel);
    }
    roofBox(builder,{x,z,dx,dz},2.45,.06,base+3.33,base+3.44,2.01,.18,'plasterClean',color('bfa780'));
  }
  if(key==='5579_0'){
    const ink=color('422f29');
    // Stroke outlines in local metres. The letters read top to bottom.
    const left=[0,.14,0,.7],right=[.48,.62,0,.7],top=[0,.62,.56,.7];
    const mid=[0,.62,.28,.42],bottom=[0,.62,0,.14];
    const letters=[[left,right,mid],[left,right,top,bottom],[top,[.24,.38,0,.56]],
      [left,top,mid,bottom],[left,bottom]];
    letters.forEach((glyph,j)=>{
      const h=7.95-1.01*j;
      for(const [l,r,s,t] of glyph)face('plasterClean',6.12+l,6.12+r,h+s,h+t,.048,ink);
    });
  }
  if(key==='2_2'){
    // A window straddles the eave on the gable. Its trim projects
    // slightly in front of both the wall and the triangular roof infill.
    face('plasterClean',3.65,4.99,4.15,5.81,.046,color('b6907e'));
    face('winGlassModern',3.77,4.86,4.31,5.67,.064);
    face('trimWhite',4.28,4.35,4.29,5.71,.082);
  }
  return true;
}
