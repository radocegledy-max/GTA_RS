import {Color} from 'three';
import sections from '../data/house-features69.json' with {type:'json'};
import {localFacade47} from './retail47.js';

const color=h=>new Color('#'+h).toArray();
const white=color('efecdf'),shade=color('554840'),brown=color('694533');
const blue=color('363e4e'),dark=color('422f29'),steel=color('787779');
const finishes={
  2641:['d7ba64',white],2645:['cfb6a1',dark],2660:['c7a186',dark],2666:['bf907f',brown],
  2668:['f8d6b3',white],2688:['dd8074',white],2714:['eedb65',white],2718:['cf906b',white],
  2725:['a4673c',white],2726:['e9ccb8',white],2758:['dabca9',shade],2760:['d5b484',white],
  2762:['e2e0d9',white],2763:['c8b7b2',dark],2773:['d1cdc0',brown],2840:['bb978e',brown],
  2856:['c6a691',white],2866:['d8d0c3',white],3077:['cbb69f',dark],3125:['e6d9d4',white]
};
export function houseFace69(b,i){
  if(!finishes[b.i]||b.c!=='house'||b.zbgis||b.west||b.ho?.length||b.homeDoors?.[i])return null;
  const s=sections[b.i+'_'+i];
  if(!s||b.h!==s.h||!b.p?.[i]||(b.f?.[i]&1)||(b.surveyRidge??null)!==s.ridge||
    JSON.stringify(b.sectionWindows?.[i]??null)!==JSON.stringify(s.previous))return null;
  const pair=[...b.p[i],...b.p[(i+1)%b.p.length]];
  if(!pair.every((v,n)=>v===s.p[n]))return null;
  const [hex,frame]=finishes[b.i];
  return {tint:color(hex),frame,solid:b.i===2725||b.i===2760};
}
function casing(f,l,r,y,t,col,d=.09){
  f.box(l-.075,l,y-.04,t,d-.09,d,col);
  f.box(r,r+.075,y-.04,t,d-.09,d,col);
  f.box(l-.075,r+.075,t,t+.075,d-.09,d,col);
  f.box(l-.086,r+.086,y-.065,y,d-.09,d+.07,col);
}
function light(f,l,r,y,t,n,trim,depth=.03){
  const a=depth+.075;
  casing(f,l,r,y,t,trim,a);
  f.face(l,r,y,t,depth+.025,undefined,'winGlassModern');
  for(let i=1;i<n;i++){
    const u=l+(r-l)*i/n;
    f.box(u-.033,u+.033,y,t,depth+.01,a,trim);
  }
}
function quad(f,pts,normal,col,material='plasterClean'){
  f.builder.addQuad(material,...pts,[0,0],[1,0],[1,1],[0,1],normal,col,true);
}
function tri(f,a,b,c,col){
  f.builder.addTri('plasterClean',a,b,c,[0,0],[1,0],[.5,1],f.n,col,true);
}
// d increases towards the scanner. Place each panel on the matching
// render plane, with an independent rim and a thin air gap to the tiles.
function rack(f,l,r,d0,d1,height,slope,columns,rows,pv=true){
  const pos=(u,d,y)=>f.p(u,height-slope*d+y,d);
  const a=Math.hypot(slope,1),N=[f.n[0]*slope/a,1/a,f.n[2]*slope/a];
  const plane=(l,r,s,t,y,tint,material)=>quad(f,[pos(l,s,y),pos(r,s,y),pos(r,t,y),pos(l,t,y)],N,tint,material);
  const W=(r-l)/columns,Z=(d1-d0)/rows;
  plane(l-.03,r+.03,d0-.03,d1+.03,.064,shade);
  for(let i=0;i<columns;i++)for(let j=0;j<rows;j++){
    const x=l+i*W,z=d0+j*Z;
    plane(x,x+W,z,z+Z,.085,steel);
    plane(x+.035,x+W-.035,z+.034/a,z+Z-.034/a,.099,pv?blue:undefined,pv?'plasterClean':'shopGlass');
    if(pv){
      plane(x+W*.49,x+W*.51,z,z+Z,.104,steel);
      plane(x,x+W,z+Z*.49,z+Z*.51,.104,steel);
    }
  }
}
function blind(f,l,r,t,h,tint){
  f.box(l-.066,r+.066,t,t+.128,.072,.16,tint);
  f.face(l,r,t-h,t,.105,tint);
  for(let y=t-.057;y>t-h;y-=.059)f.face(l,r,y-.006,y,.113,shade);
}
function air(f,u,y){
  f.box(u-.40,u+.40,y-.285,y+.285,.01,.35,white);
  const c=f.p(u-.087,y,.364);
  const at=t=>f.p(u-.087+.216*Math.cos(t),y+.216*Math.sin(t),.364);
  for(let j=0;j<18;j++)tri(f,c,at(j*Math.PI/9),at((j+1)*Math.PI/9),steel);
  for(let a=-4;a<5;a++){
    const w=Math.sqrt(.216**2-(.045*a)**2);
    f.face(u-.087-w,u-.087+w,y+.045*a-.007,y+.045*a+.007,.373,white);
  }
  f.face(u+.23,u+.35,y+.13,y+.19,.363,blue);
}
function boxDormer(f){
  // Box bay set behind the façade. The roof intersects its cheeks
  // near d = -2.05 m, the top return lies slightly further in.
  f.box(4.39,8.48,5.25,6.39,-2.36,-.79,dark);
  f.box(4.12,8.74,6.38,6.53,-2.37,-.47,brown);
  f.box(4.12,8.74,6.51,6.59,-2.37,-.47,shade);
  light(f,4.62,8.24,5.61,6.20,3,dark,-.77);
  rack(f,9.41,10.15,-1.98,-1.03,4.97,.736,1,1,false);
  air(f,3.54,3.49);air(f,11.63,3.49);
}
function clippedEnd(f){
  const y=4.75,t=5.56;
  const corners=[f.p(6.43,y,.075),f.p(8.99,y,.075),f.p(8.36,t,.075),f.p(7.14,t,.075)];
  quad(f,corners,f.n,undefined,'winGlassModern');
  for(const u of [7.20,8.25])f.box(u-.033,u+.033,y,t,.052,.125,brown);
  f.box(6.40,9.02,y-.109,y,.004,.15,brown);
  f.box(7.09,8.41,t,t+.087,.004,.15,brown);
  for(const [x,X] of [[6.37,7.08],[8.93,8.30]]){
    quad(f,[f.p(x,y,.115),f.p(x+.12,y,.115),f.p(X+.12,t,.115),f.p(X,t,.115)],f.n,brown);
  }
}
function centralGable(f,tone){
  const a=f.p(4.63,6.41,.48),b=f.p(9.08,6.41,.48),c=f.p(6.88,8.56,.48);
  quad(f,[a,b,f.p(6.91,8.56,.48),c],f.n,tone);
  f.slab(4.63,9.08,6.41,0,.48,[0,-1,0],tone);
  const p=f.p(6.88,8.69,.75),q=f.p(6.88,8.70,-3.49);
  for(const [foot,v] of [[a,4.47],[b,9.24]]){
    const t=f.p(v,6.47,.75),u=f.p(v,6.47,-3.49);
    quad(f,[t,p,q,u],[0,1,0],blue);
    quad(f,[foot,c,p,t],[0,-1,0],white);
    const lip=([x,y,z])=>[x,y-.122,z];
    quad(f,[lip(t),lip(p),p,t],f.n,blue);
  }
  f.box(5.14,8.62,6.30,6.40,.07,.37,white);
}
export function renderFeature69(b,i,builder,base,bays,face){
  const f=localFacade47(b,i,builder,base),id=b.i;
  const cells=bays.filter(q=>q.kind==='window');
  for(const [j,{l,r,b:y,t}] of cells.entries()){
    casing(f,l,r,y,t,face.frame);
    if(r-l>1.17){
      for(const ratio of id===2718?[.33,.67]:id===2856?[.42]:[.5]){
        const u=l+(r-l)*ratio;
        f.box(u-.03,u+.03,y+.016,t-.016,-.105,.056,face.frame);
      }
    }
    if(id===2773)f.box(l,r,t-.41,t-.35,-.10,.058,face.frame);
    if(id===2688)blind(f,l,r,t,j===0?.61:.24,color('ce9864'));
    if(id===3077){
      blind(f,l,(l+r)/2,t,j===0?.47:.79,white);
      blind(f,(l+r)/2,r,t,j===0?.47:1.04,white);
    }
    if(id===2645&&j<cells.length-1){
      const X=cells[j+1].l;
      f.face(r,X,y,t,.023,color('9a5c4d'));
      for(let h=y+.15;h<t-.02;h+=.15)f.face(r,X,h,h+.012,.029,color('c49176'));
    }
  }
  if(id===2666)clippedEnd(f);
  if(id===2725){
    light(f,2.77,3.69,5.19,6.21,1,white);
    f.box(.03,f.L-.03,3.21,3.30,.025,.62,shade);
    f.face(.04,f.L-.04,.41,3.19,.028,color('875137'));
  }
  if(id===2760){
    light(f,2.83,4.36,5.21,5.76,3,white);
  }
  if(id===2762)centralGable(f,face.tint);
  if(id===2840&&i===1)boxDormer(f);
  if(id===2714)rack(f,2.68,7.20,-1.72,-.06,4.98,.66,4,1);
  if(id===2726){
    rack(f,2.18,10.33,-.94,.04,4.48,2.07,8,2);
    f.face(.12,f.L-.12,.33,1.08,.015,color('997774'));
    for(const u of [6.66,8.97])f.face(u-.20,u+.20,.64,.91,.034,shade);
  }
  if(id===2718)rack(f,4.12,4.83,-2.04,-1.44,4.16,.83,1,1,false);
  if(id===3125)f.face(.04,f.L-.04,.31,1.07,.024,color('b06b4d'));
  if(id===2668)f.face(.02,f.L-.02,.34,1.11,.019,color('bd9176'));
  if(id===2758)f.face(.02,f.L-.02,.36,1.08,.019,color('b39387'));
  if(id===2763)f.face(.02,f.L-.02,.36,.83,.021,color('976e69'));
  if(id===2866){
    f.box(.08,.15,.4,6.54,.013,.126,shade);
    for(const y of [1.19,4.01])f.box(6.83,8.94,y-.059,y,.008,.18,white);
  }
}
