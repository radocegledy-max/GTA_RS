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

// The grey returns of the engine bays, including the side entrance.
add(1,[7],'989899',[],[band(-.5,.57,'666564')]);
add(1,[8],'989899',[door(2.26,1.97,2.85),light(2.06,1.94,5.89,7.54)],[band(-.5,.57,'666564')]);
add(1617,[2],'e0d9d4',[light(2.37,3.62,0,3.84,'gate')]);

// Classroom wing. Short recess and window on the projecting bay.
add(2827,[17],'edd395',[],[band(-.5,.53,'968675')]);
add(2827,[20],'dfc490',[light(2.62,2.72,6.44,7.96)],[band(.06,5.61,'d5a55a')]);
add(3111,[3],'f0d7b6',[],[band(-.5,2.79,'ad7454'),band(2.82,3.06,'945a42'),
  band(3.06,3.35,'edd8bc'),band(6.81,7.02,'dfb591'),band(11.13,11.39,'d5af8e')]);

// Two solid leaves below the soffit, glazing on the adjacent wall.
// 3666_2 shows narrow opaque bays at U=4.26–5.88 and 6.60–8.22.
// The first pass on 3666_3 puts its two openings 0.5 m behind the pier.
add(3666,[2],'dedce2',[light(5.07,1.62,0,3.97,'gate'),light(7.41,1.62,0,3.97,'gate')],[band(-.5,.44,'888085')]);
add(3666,[3],'dfdcdb',row([5.42,9.12],2.63,[1.02,2.93]).map(q=>({...q,depth:.51})));

// The ribbon and the entrance screen have different mullion pitch.
add(4911,[0],'b2a7a0',[row(seq(2.03,1.55,17),1.39,[5.08,6.32])],
  [band(-.5,.49,'877971'),band(4.93,6.45,'948581',1.14,27.75)]);
add(4911,[7],'d2ceca',[row(seq(.89,.79,7),.735,[.47,7.61])]);
add(4911,[9],'c2bcb6',[door(1.13,1.49,3.02)]);

// Rear service wall. The two rows have independent openings. The
// smaller lights continue around the corner as one tall stair window.
const base=[band(-.5,.58,'74716f')];
add(5139,[1],'c0bfca',[row([2.62,6.37,10.56],2.26,[4.96,6.23]),
  row([12.78,13.78],.63,[5.08,6.14]),row([6.17,8.51,9.78,11.22],.71,[1.91,3.08]),
  light(13.31,1.37,1.73,3.09)],base);
add(5139,[2],'d0ced2',[row([2.46],1.84,[1.82,3.05],[4.99,6.19]),light(6.27,1.25,3,6.23)],base);
add(5139,[11],'d0ced2',[row([1.51,5.64],1.76,[4.66,6.26])],base);

// Unbroken railway-side rear wall in pass 47, including the link.
add(5551,[1],'969598',[],[band(-.5,.4,'686769')]);

export const publicFaceKeys=Object.freeze([...plans.keys()]);
const ids=new Set(publicFaceKeys.map(k=>parseInt(k,10)));
export function renderPublicFace52(b,i,builder,base,dem){
  if(!ids.has(b.i))return false;
  const key=b.i+'_'+i,plan=plans.get(key);
  if(!plan)return false;
  // The red pressed-steel leaves are visible in both 1617_2 and SRF1.
  const steel=key==='1617_2'?'gateSteel0':key==='3666_2'?'gateSteel1':null;
  const sink=steel?{
    addTri(...args){builder.addTri(...args);},
    addQuad(material,...args){
      builder.addQuad(material==='garageWall'?steel:material,...args);
    }
  }:builder;
  return schoolFace(b,key,sink,base,dem,null,b.p[i],b.p[(i+1)%b.p.length],plan);
}
