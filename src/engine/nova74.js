import {Color} from 'three';
import {localFacade47} from './retail47.js';

// Opposite ends of the long hall at Nová 886/2. Front pitch fits use
// individual pass 15, after checking the same slopes in pooled SRF1.
// #3157 3,301 samples: 5.073 + .27164*d. The local lawn is .88–1.04,
// DEM surface .15–.28, so move both eave and ridge down .75 m.
// #3158 1,636 samples: 3.888 + .17209*d. DEM is .43 m below the sloped
// forecourt. The measured high junction is within 1 m of the BU top.
// Photos 1776946471.192024, 1776946428.018894, 1776946418.025113,
// 1776946217.050203. Hidden yard walls have no inferred doors.
const buildings={
  3157:{h:4.32,top:6.40,p:[[397.2,528.3],[406.1,515.9],[393.3,506.7],[384.4,519.1]]},
  3158:{h:3.46,top:4.49,p:[[428.7,538.3],[422.6,546.8],[427.5,550.3],[433.6,541.8]]}
};
function plan(b,s){
  return s&&!b.zbgis&&!b.ho?.length&&!b.airborneRoof&&!b.west&&!b.square&&!b.sectionEave&&
    b.rf?.m==='hip'&&b.p?.length===4&&b.f?.length===4&&(b.f[0]&1)&&
    b.f.slice(1).every(v=>!(v&1))&&s.p.every(([x,z],k)=>b.p[k][0]===x&&b.p[k][1]===z);
}
export function prepareNova74(models){
  for(const b of models){
    const s=buildings[b.i];
    if(!plan(b,s)||b.c!=='house'||b.surveyRidge||b.estimate||
       (b.i===3157 ? b.h!==6.71 : b.h!==2.21||b.use!=='industrial'))continue;
    const estimate={source:'scan',h:s.h};
    Object.assign(b,{nova74:true,calibrated:false,c:'industrial',w:'plasterClean',r:'roofTerra',
      h:s.h,rf:{m:'hip'},rise:+(s.top-s.h).toFixed(2),surveyRidge:s.top,estimate});
  }
}
const col=c=>new Color('#'+c).toArray();
const pale=col('ddd8d2'),green=col('4a6651'),ink=col('4c4140'),earth=col('927e72'),cool=col('bdc7cd');
const rust=col('783e32'),white=col('eee8de'),steel=col('6d6768');
const timbers=['4c403b','443934','514746','4c4141','393337'].map(col);

// The fence along the playground is continuous across the offset
// between #2604 and #3157. Pooled SRF1 places it 3.36 to 3.23 m in
// front of the former and 2.01 to 2.18 m in front of the latter.
// The two local street datums differ by .25 m.
export function novaFence74(f,grid,long=false){
  const half=.045,length=long?f.L+.024:f.L;
  const depth=u=>long?3.36-.13*u/length:2.01+.011*u;
  const count=long?32:16,step=length/count;
  for(let i=0;i<count;i++){
    const x=i*step,z=x+step,d=depth(x+step/2);
    const top=long ? 1.78-.37*i/(count-1) : 1.66;
    f.box(x,z,-.2,top,d-half,d+half,ink);
    for(let j=0;j<7;j++){
      const u=x+j*step/7;
      f.face(u+.006,u+step/7-.008,-.15,top-.005,d+half+.004,timbers[(j+i*3)%timbers.length]);
    }
    f.box(x,x+.05,-.2,top+.05,d-.07,d+.07,steel);
  }
  grid?.addPolygon([f.at(0,depth(0)-.07),f.at(length,depth(length)-.07),
    f.at(length,depth(length)+.07),f.at(0,depth(0)+.07)]);
}
function paintedEnd(f,upper){
  // The first double casement is clear in two views. A second inset
  // is mostly behind a tree. Keep its pale opaque appearance.
  const low=2.01,high=3.10;
  f.face(0,f.L,-2.5,low,0,pale);
  f.face(0,f.L,high,upper,0,pale);
  let u=0;
  for(const [x,z,clear]of [[1.14,2.88,true],[8.95,10.22,false]]){
    f.face(u,x,low,high,0,green);
    f.side(x,low,high,-.15,0,1,cool);f.side(z,low,high,-.15,0,-1,cool);
    f.slab(x,z,high,-.15,0,[0,-1,0],white);f.slab(x,z,low,-.15,.03,[0,1,0],cool);
    f.face(x,z,low,high,-.14,white);
    if(clear){
      const m=(x+z)/2;
      for(const [l,r]of [[x+.094,m-.046],[m+.046,z-.094]])
        f.face(l,r,low+.10,high-.09,-.128,undefined,'winGlassModern');
      f.box(m-.044,m+.044,low,high,-.137,-.083,white);
    }else f.face(x+.064,z-.064,low+.07,high-.07,-.12,cool);
    f.box(x-.04,z+.04,low-.04,low,-.027,.073,white);
    u=z;
  }
  f.face(u,f.L,low,high,0,green);
}
export function renderNova74(b,builder,base,roofKey,roofRgb,grid){
  const s=buildings[b.i];
  if(!b.nova74||!plan(b,s)||b.c!=='industrial'||b.h!==s.h||b.surveyRidge!==s.top||b.r!=='roofTerra')return false;
  const f=b.p.map((q,i)=>localFacade47(b,i,builder,base));
  const gable=b.i===3157,front=gable?1:2;
  for(const [i,w]of f.entries()){
    if(gable&&i===2)paintedEnd(w,s.h);
    else if(gable&&i===1){
      w.face(0,w.L,-2.5,2.01,0,pale);
      w.face(0,w.L,2.01,3.10,0,green);
      w.face(0,w.L,3.10,s.h,0,pale);
      novaFence74(w,grid);
    }else w.face(0,w.L,-2.5,s.h,0,!gable&&i===front?earth:pale);
    if(i===front||gable&&i===3){
      w.box(0,w.L,s.h-.154,s.h-.038,-.012,.118,gable?steel:rust);
      w.box(w.L-.16,w.L-.048,-.55,s.h-.05,.003,.121,gable?cool:rust);
    }
  }
  function section(i){
    const w=f[i];
    builder.addTri('plasterClean',w.p(0,s.h,0),w.p(w.L,s.h,0),w.p(w.L/2,s.top,0),
      [0,0],[w.L/5,0],[w.L/10,b.rise/5],w.n,pale);
  }
  function pitch(a,c,d,e){
    const at=([x,z],h)=>[x,base+h,z];
    const p=at(a,s.h),q=at(c,s.h),r=at(d,s.top),v=at(e,s.top);
    const uv=([x,y,z])=>[((x-f[front].x)*f[front].a+(z-f[front].z)*f[front].c)/3.2,(y-base-s.h)*Math.hypot(1,(gable?7.63:6.02)/b.rise)/3.2];
    for(const [x,y,z]of [[p,q,r],[p,r,v]])builder.addTri(roofKey,x,y,z,uv(x),uv(y),uv(z),[0,1,0],roofRgb,true);
  }
  const [a,c,d,e]=b.p;
  if(gable){
    section(0);section(2);
    const mid=(p,q)=>p.map((x,j)=>(x+q[j])*.5),left=mid(a,c),right=mid(d,e);
    pitch(c,d,right,left);pitch(e,a,left,right);
  }else{
    // One uninterrupted pitch into the high wall of #2604.
    f[0].face(0,f[0].L,s.h,s.top,0,pale);
    for(const i of [1,3]){
      const w=f[i],x=i===1?0:w.L;
      builder.addTri('plasterClean',w.p(0,s.h,0),w.p(w.L,s.h,0),w.p(x,s.top,0),
        [0,0],[w.L/5,0],[x/5,b.rise/5],w.n,pale);
    }
    pitch(d,e,a,c);
  }
  return true;
}
