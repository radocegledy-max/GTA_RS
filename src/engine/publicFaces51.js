import {roofBox} from './rimava.js';
import {Color} from 'three';
import {gym2525} from './civicSurvey.js';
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

// Hospital. Rendered plinth and solid end to the building with a white roof.
add(2402,[11],'d9d8d6',[],[band(-.5,1.28,'906c66')]);
add(2409,[0],'d7b275',[row([3.06,5.25,8.4],1.04,[.77,2.2],[3.86,5.34]),door(6.8,1.26,2.32)],
  [band(-.5,.57,'7b6552'),band(2.77,2.91,'dcbf86')]);
add(5042,[0],'e7e5df',[door(4.2,1.18,2.24)],[band(-.5,.38,'aaa5a2')]);
add(5042,[2],'e7e5df',[],[band(-.5,.38,'aaa5a2')]);
// 5043_0. Pass 47 starts 1.60 m along edge 0, as measured on both
// perpendicular returns. Distances below are relative to the cadastral
// corner. Only the upper panes of the three left bays are recessed.
// Keep the two dark lower strips flush. The trees at the far end hide
// most of the ground floor, where no further opening is confirmed.
const leftBays=[1.24,2.64,4.21];
const clinicGlass=(x,depth,b=5.32,t=6.72)=>({...light(x,1.15,b,t),depth});
add(5043,[0],'d6d1c9',[
  ...leftBays.map((x,j)=>clinicGlass(x,[.25,.22,.27][j],5.38)),
  ...[6.51,9.04,11.47,13.86].map((x,j)=>clinicGlass(x,[.29,.24,.33,.22][j],1.62,2.94)),
  clinicGlass(6.51,.26,6.21),clinicGlass(9.04,.28),clinicGlass(11.47,.23),
  clinicGlass(13.86,.22),clinicGlass(16.32,.15)
],[band(-.5,.67,'817674'),...leftBays.flatMap(x=>[
  band(.67,7.36,'93919a',x-.58,x+.58),
  band(.67,1.63,'565359',x-.56,x+.56),
  band(2.4,3.57,'645d63',x-.56,x+.56),
  band(6.75,7.34,'524e55',x-.56,x+.56)
])]);
add(5043,[2],'d8d2c9',[row([1.37,3.7,6.08,8.42],1.15,[5.08,6.38])],[band(-.5,.67,'817674')]);
// The return has one shallow rectangular housing projecting from
// the plaster, with uninterrupted material behind it.
add(5043,[3,4,5,6,7,8,9],'d7d4cb',[],[band(-.5,.57,'85817f')]);
const shell=[band(-.5,.71,'838083')];
add(5360,[2],'e2e0d9',[row([2.02,5.11,7.92],1.28,[4.32,5.82])],shell);
add(5360,[5],'d9d4cd',[door(1.59,.88,2.16)],shell);
add(5362,[12],'d5d3d0',[
  row(seq(3.24,2.16,8),1.31,[2.41,3.8],[5.81,7.21],[9.15,10.59])
],[band(-.5,1.65,'686463'),band(4.4,4.62,'c1bbb6'),band(7.86,8.08,'c1bbb6')]);

// Hurbanova. The two flanks differ. One shutter is closed, only
// the central projecting bay has slim sidelights.
const base=[band(-.5,.92,'775654'),band(.92,1.05,'e1c4bd'),band(4.76,4.93,'ecd8d2')];
const pink='d5b3ac';
add(2472,[1],pink,[row([4.75,9.96,14.01],1.26,[2.04,3.96])],base);
add(2472,[2],pink,[light(1.26,1.82,1.98,4.01)],[...base,band(1.97,4.02,'715953',2.93,4.68)]);
add(2472,[4],pink,[light(2.66,1.13,1.98,4.01),row([1.59,3.75],.57,[1.98,4.01])],base);
add(2472,[6],pink,[light(2.19,1.44,2.01,4.02)],base);
add(2472,[3,5],pink,[],base);
add(2472,[9],'d6c6bd',[row([.99,2.57,4.17],1.04,[1.9,3.42])],base);

// Dom osvety. The side return is an unfenestrated rendered wall.
add(4733,[1],'d0cfc5',[],[band(-.5,1.28,'757576')]);

// Gym: blind end walls beyond the long high window band.
add(2525,[0,1,2,4,6],'edd68d',[],[band(-.5,.63,'a5a18e')]);
const [width2525,axes2525,levels2525]=gym2525;
add(2525,[5],'edd68d',row(axes2525,width2525,...levels2525)
  .map(q=>({...q,depth:.19,mullions:[],rail:[]})),[band(-.5,1.3,'a6b492')]);
add(1624,[3],'d7d1ca',[door(5.19,1.43,2.46)],[band(-.5,.49,'857e77')]);
add(1624,[5],'d7d1ca',[],[band(-.5,.49,'857e77')]);
add(3037,[0],'a8acb3',[
  row(seq(.57,1.06,12),.86,[.81,2.63],[3.83,6.15])
],[band(-.5,.46,'666c76'),band(2.67,3.76,'676973',0,13.23)]);

export const publicFaceKeys=Object.freeze([...plans.keys()]);
const ids=new Set(publicFaceKeys.map(k=>parseInt(k,10)));
export function renderPublicFace51(b,i,builder,base,dem){
  if(!ids.has(b.i))return false;
  const key=b.i+'_'+i,plan=plans.get(key);
  if(!plan)return false;
  const a=b.p[i],c=b.p[(i+1)%b.p.length];
  if(b.i===2525&&b.publicRoof51&&i<=2){
    // Leave the slope above the horizontal courses to drawSquareRoof.
    const {floor,eave}=b.publicRoof51;
    const h=b.h-Math.min(b.h-1,eave-floor);
    return schoolFace({...b,h},key,builder,base,dem,null,a,c,plan);
  }
  if(b.i===5043&&b.publicRoof51&&i===0){
    if(!schoolFace(b,key,builder,base,dem,null,a,c,plan))return false;
    const L=Math.hypot(c[0]-a[0],c[1]-a[1]);
    const frame={x:a[0],z:a[1],dx:(c[0]-a[0])/L,dz:(c[1]-a[1])/L};
    // Twelve height slices of one slim trace behind the coping. Its
    // diameter and function cannot be resolved at 16 cm spacing.
    const top=base+b.h;
    builder.antennaPass?.(true);
    roofBox(builder,frame,1.93,-.29,top-.05,top+2.07,.062,.062,'anthraciteMetal');
    builder.antennaPass?.(false);
    return true;
  }
  if(b.i===5043&&b.publicRoof51&&i>=3&&i<=9){
    const {low,eave,top}=b.publicRoof51;
    const h=i===9?b.h:b.h+low-eave;
    if(!schoolFace({...b,h},key,builder,base,dem,null,a,c,plan))return false;
    const len=Math.hypot(c[0]-a[0],c[1]-a[1]),dx=(c[0]-a[0])/len,dz=(c[1]-a[1])/len;
    const frame={x:a[0],z:a[1],dx,dz};
    const box=(l,r,s,t,d,depth,tint)=>roofBox(builder,frame,(l+r)/2,d,base+s,base+t,
      r-l,depth,'plasterClean',color(tint));
    if(i===7){
      box(5.58,7.72,2.65,3.54,.18,.39,'a19d94');
      box(5.73,7.58,2.76,3.42,.38,.04,'605e57');
    }
    if(i===9){
      // Narrow vertical projection from the return, continuing
      // 1.2 m above the raised roof edge. Purpose unknown.
      const peak=h+top-eave+1.2;
      box(.32,1.13,2.49,peak-.08,.42,.89,'96928d');
      box(.28,1.17,peak-.08,peak,.41,.96,'736e67');
    }
    return true;
  }
  return schoolFace(b,key,builder,base,dem,null,a,c,plan);
}
