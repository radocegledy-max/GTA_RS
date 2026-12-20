import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// Sobôtka 4450. The roof changes pitch AND height about 22.5% of
// the way down the long wall. Both the return gable at 9.6 m in SRF1
// and the contrasting fields in HRES GKÚ/NLC constrain this position.
// Leave the perforated northern gable to renderSobotkaOffice.
const plan=[[-2412.52,-1282.45],[-2400.9,-1289],[-2420.32,-1323.65],[-2431.93,-1317.1]];
export const is4450=b=>b.i===6258&&b.sobotkaWork&&b.c==='office'&&b.h===5.1&&b.rise===3.3&&
  b.p.length===4&&plan.every(([x,z],k)=>x===b.p[k][0]&&z===b.p[k][1]);

const paint=hex=>new Color('#'+hex).toArray();
const pale=paint('bbb8b1'),trim=paint('736767'),grey=paint('909598');
const eave=3.77,ridge=5.27;
const first=1.26,last=38.22;
const at=u=>(u-first)/(last-first);
const part=at(9.59);
const mix=(p,q,t)=>p.map((v,k)=>v+(q[k]-v)*t);

// Along edge 3. Real recesses have different sill and head heights.
// No repeated ribbon extending to the blank end of the service wing.
const readings=[
  [2.16,3.8,1.04,2.52,.15],[4.5,6.12,1.84,2.47,.11],[7.13,8.73,1.1,2.52,.17],
  [11.2,12.58,1.49,2.69,.13],[15.1,16.56,1.5,2.69,.15],
  [23.31,24.51,1.65,2.86,.18],[27.45,28.49,1.65,2.86,.18]
];
export function side4450(b,i,builder){
  if(!is4450(b)||i===2)return false;
  const base=b.yg+.14;
  const f=localFacade47(b,i,builder,base),{face,L}=f;
  if(i===0){face(0,L,-2,eave,0,pale);return true;}
  if(i===1){
    // No camera or full return profile on the yard side.
    face(0,L*(1-part),-2,eave,0,pale);
    face(L*(1-part),L,-2,b.h,0,new Color(b.x).toArray());
    return true;
  }
  for(const high of [true,false]){
    const left=high?0:L*part,right=high?L*part:L;
    const bays=readings.filter(([l])=>(l<9.59)===high)
      .map(([l,r,b,t,d])=>({l:L*at(l)-left,r:L*at(r)-left,b,t,d}));
    perforatedWall(builder,f.at(left,0),[f.a,f.c],f.n,right-left,base,-2,high?b.h:eave,
      bays,high?new Color(b.x).toArray():pale);
    for(const bay of bays){
      const {b:s,t,d}=bay,l=left+bay.l,r=left+bay.r;
      f.side(l,s,t,-d,0,1,trim);
      f.side(r,s,t,-d,0,-1,trim);
      f.slab(l,r,s,-d,0,[0,1,0],grey);
      f.slab(l,r,t,-d,0,[0,-1,0],trim);
      face(l,r,s,t,-d,trim);
      face(l+.052,r-.052,s+.052,t-.052,.009-d,undefined,'winGlassModern');
    }
  }
  return true;
}

export function roof4450(b,builder,p,key,face,gable){
  const base=p[0][1]-b.h;
  const level=(p,y)=>[p[0],base+y,p[2]];
  const cross=(t,e,r)=>{
    const l=level(mix(p[3],p[0],t),e),h=level(mix(p[2],p[1],t),e);
    return [l,level(mix(l,h,.5),r),h];
  };
  const entry=cross(0,b.h,8.4),back=cross(part,b.h,8.4);
  const low=cross(part,eave,ridge),end=cross(1,eave,ridge);
  const normal=localFacade47(b,0,builder,base).n;
  const backTint=paint('c8c0b9');
  const steel=paint('3d4856'),sheet=paint('c4d2d7').map((v,i)=>v/steel[i]);
  for(let i=0;i<2;i++){
    const j=i+1;
    face(builder,'roofTerra',entry[i],back[i],back[j],entry[j]);
    face(builder,key,low[i],end[i],end[j],low[j],sheet);
    builder.addQuad('plasterClean',low[i],low[j],back[j],back[i],
      [0,0],[1,0],[1,1],[0,1],normal,backTint);
  }
  gable(builder,end[0],end[2],end[1],pale);

  // Two blue-grey rectangular fields interrupt the warm eastern pitch.
  // Their function and glazing cannot be established from above.
  const panel=(x,t)=>{const a=mix(mix(entry[1],back[1],t),mix(entry[2],back[2],t),x);
    return [a[0],a[1]+.026,a[2]];};
  for(const t of [.276,.709])builder.addQuad('plasterClean',
    panel(.59,t),panel(.79,t),panel(.79,t+.17),panel(.59,t+.17),
    [0,0],[1,0],[1,1],[0,1],[0,1,0],paint('717c80'),true);

  // Four narrow vertical traces stand above the two ridges. Shape and
  // function are unresolved. Keep their tops out of structural heights.
  const f=localFacade47(b,3,builder,base);
  const width=Math.hypot(p[3][0]-p[2][0],p[3][2]-p[2][2]);
  builder.antennaPass?.(true);
  for(const u of [9.07,14.49,26.86,37.92]){
    const x=f.L*at(u),v=-width/2,high=u<9.59;
    f.box(x-.088,x+.088,high?8.23:5.09,high?9.74:6.44,v-.088,v+.088,grey);
  }
  builder.antennaPass?.(false);
  return true;
}
