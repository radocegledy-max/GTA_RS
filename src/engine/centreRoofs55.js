import {Color} from 'three';
import earcut from 'earcut';
import {localFacade47,inset} from './retail47.js';

const paint=s=>new Color('#'+s).toArray();
const pale=paint('e7e5df'),steel=paint('494b54'),blue=paint('446585');
const plans={
  2353:['house',2.35,4,0,-396.6,196.9,-401,203],
  3338:['house',3.8,5,0,544.5,-65.8,551.9,-76.1],
  3339:['commercial',4.6,8,1,554.4,-62.8,559.8,-70.3],
  1627:['commercial',6.48,12,2,-638.7,603.7,-632.8,579.8],
  3075:['house',2.82,4,2,127.7,527.4,133.6,516.8],
};
function matches(b){
  const m=plans[b.i];
  if(!m || b.c!==m[0] || b.zbgis || b.square || b.west || b.ho?.length ||
     b.airborneRoof || b.p?.length!==m[2])return false;
  return [...b.p[m[3]],...b.p[m[3]+1]].every((v,k)=>Math.abs(v-m[4+k])<.001);
}
export function prepareCentreRoofs55(models){
  for(const b of models){
    // The light low deck on the orthophoto stops at the high face of
    // 3339. The 8–9 m returns are along that party wall only. Retain the
    // original 3.80 m estimate pending a complete low-roof profile.
    if(b.i===3338 && b.h===3.8 && matches(b) && b.rf?.m==='hip' &&
       !b.sectionEave && !b.ringHeights && !b.surveyRidge){
      b.rf={m:'flat',e:b.p};
      b.r='roofFlatWhite';
      b.rise=.08;
      b.surveyRidge=3.88;
      b.centre55=true;
      continue;
    }
    if((b.i!==2353 && b.i!==3339) || !matches(b) || b.h!==plans[b.i][1] ||
       b.sectionEave || b.ringHeights || b.surveyRidge)continue;
    const hall=b.i===3339;
    if(b.rf?.m!==(hall?'flat':'hip'))continue;
    // 2353 has two horizontal courses at 3.1 and 6.1 m and a flat white
    // top on the orthophoto. The old hip was below the upper wall.
    b.h=hall?6.72:5.68;
    b.estimate={source:'scan',h:b.h};
    b.calibrated=false;
    b.rf={m:'flat'};
    b.r='roofFlatWhite';
    b.centre55=true;
    if(hall){
      b.surveyRidge=9.02;
      b.rise=b.surveyRidge-b.h;
    }
  }
}

function panel(f,profile,bays,tint){
  const xy=[0,-3,f.L,-3,...profile.slice().reverse().flat()],holes=[];
  for(const [l,s,r,t] of bays){
    holes.push(xy.length/2);
    xy.push(l,s,l,t,r,t,r,s);
  }
  const pos=[],uv=[],ix=earcut(xy,holes,2);
  for(let j=0;j<xy.length;j+=2){
    pos.push(f.p(xy[j],xy[j+1],0));
    uv.push([xy[j]/4.2,xy[j+1]/4.2]);
  }
  if(f.builder.addPanel)f.builder.addPanel('plasterClean',pos,uv,ix,f.n,tint);
  else for(let j=0;j<ix.length;j+=3){
    const l=ix[j],r=ix[j+1],t=ix[j+2];
    f.builder.addTri('plasterClean',pos[l],pos[r],pos[t],uv[l],uv[r],uv[t],f.n,tint);
  }
  for(const [l,b,r,t] of bays){
    inset(f,{l,b,r,t,kind:'window'});
    f.box(l-.03,r+.03,b-.045,b,-.14,.083,pale);
    if(r-l>1.5)f.box((l+r)/2-.035,(l+r)/2+.035,b+.04,t-.04,-.127,.012,pale);
  }
}
function rim(f,profile,col){
  for(let i=1;i<profile.length;i++){
    const [u,h]=profile[i-1],[v,t]=profile[i];
    f.builder.addQuad('plasterClean',f.p(u,h-.14,.008),f.p(v,t-.14,.008),
      f.p(v,t,.008),f.p(u,h,.008),[0,0],[1,0],[1,1],[0,1],f.n,col);
  }
}
function roofLine(b,f){
  return b.p.map(([x,z])=>6.72-2.30*((x-f.x)*f.n[0]+(z-f.z)*f.n[2])/9.8);
}
function kupelna(b){
  return b.i===3075 && b.sectionEave===2.82 && b.h===2.82 && b.surveyRidge===8.7961 &&
    ['SRF1','photo+SRF1'].includes(b.sectionWindows?.[2]?.[3]) && !(b.f?.[2]&1) && matches(b);
}
// The 3075_2 frames agree on one small and two double windows, with two
// circular vents. Heights come from the full SRF1 face, since both frames
// were cut off at the low wing datum. The post between the windows is separate.
const front=[[0,3.7237],[3.93,6.53],[10.11,6.53],[12.1313643091,5.0481]];
const openings=[
  [.73,1.58,1.8,2.88],[3.62,1.58,5.48,2.88],[7.54,1.58,9.41,2.88],
  [4.57,5.02,5.42,6.02],[8.46,5.02,9.35,6.02],
];
export function renderCentreWall55(b,i,builder,base){
  if(b.centre55 && b.i===3338 && b.h===3.8 && matches(b)){
    const f=localFacade47(b,i,builder,base);
    f.face(0,f.L,-3,3.8,0,pale);
    f.face(0,f.L,3.8,3.88,0,steel);
    return true;
  }
  if(b.centre55 && b.i===2353 && b.h===5.68 && matches(b)){
    const f=localFacade47(b,i,builder,base);
    f.face(0,f.L,-3,3.12,0,paint('b3aaa4'));
    f.face(0,f.L,3.12,5.68,0,paint('975f59'));
    f.box(0,f.L,3.05,3.16,0,.048,steel);
    return true;
  }
  if(b.centre55 && b.i===3339 && b.h===6.72 && matches(b)){
    const f=localFacade47(b,i,builder,base);
    const line=roofLine(b,localFacade47(b,1,builder,base));
    const profile=[[0,line[i]],[f.L,line[(i+1)%line.length]]];
    // Two recessed lights on the low side. The high edge abuts 3338.
    panel(f,profile,i===1 && !(b.f?.[i]&1)?[[1.72,2.15,3.6,3.51],[5.55,2.15,7.44,3.51]]:[],pale);
    rim(f,profile,blue);
    return true;
  }
  if(i!==2 || !kupelna(b))return false;
  const f=localFacade47(b,i,builder,base);
  panel(f,front,openings,paint('e0dddf'));
  rim(f,front,steel);
  for(const x of [4.79,8.65]){
    const p=j=>f.p(x+.145*Math.cos(j*Math.PI/8),.96+.145*Math.sin(j*Math.PI/8),.012);
    for(let j=0;j<16;j++)builder.addTri('plasterClean',f.p(x,.96,.012),p(j),p(j+1),
      [.5,.5],[1,0],[1,1],f.n,paint('302e31'));
  }
  return true;
}

function stack(f,l,r,a,c,h,t,w){
  f.box(l,r,h,t-.12,a,c,paint('a2a3a6'));
  f.box(l-.055,r+.055,t-.12,t,a-.055,c+.055,steel);
  for(let i=0;i<w;i++){
    const x=l+(r-l)*(i+.5)/w,z=(a+c)*.5;
    const half=Math.min(.29,(r-l)/w*.31,(c-a)*.31);
    f.slab(x-half,x+half,t+.003,z-half,z+half,[0,1,0],paint('212328'));
  }
}
export function renderCentreRoof55(b,builder,base,pitch,walls){
  if(b.centre55 && b.i===3338 && b.h===3.8 && matches(b)){
    const v=b.p.map(([x,z])=>[x,base+3.88,z]),ix=earcut(b.p.flat(),[],2);
    for(let j=0;j<ix.length;j+=3)pitch(v[ix[j]],v[ix[j+1]],v[ix[j+2]]);
    return true;
  }
  if(b.i===1627 && b.h===6.48 && b.rf?.m==='flat' && matches(b)){
    // SRF1 above two projecting sections of the west wall. Two flues
    // per stack are visible in the orthophoto. Keep the 6.9 m main roof.
    const f=localFacade47(b,2,builder,base);
    stack(f,8.84,10.64,-13.6,-12.15,6.46,11.9,2);
    stack(f,13.85,15.65,-13.7,-12.25,6.46,11.9,2);
    return false;
  }
  if(b.centre55 && b.i===3339 && b.h===6.72 && matches(b)){
    // The blue coping on edge 2 rises 2.30 m over 9.80 m. The two
    // narrow returns above it are separately located in the orthophoto.
    const f=localFacade47(b,1,builder,base),h=roofLine(b,f);
    const v=b.p.map(([x,z],i)=>[x,base+h[i],z]),ix=earcut(b.p.flat(),[],2);
    for(let j=0;j<ix.length;j+=3)pitch(v[ix[j]],v[ix[j+1]],v[ix[j+2]]);
    for(const x of [4.74,7.39])stack(f,x-.22,x+.22,-6.69,-6.24,8.1,9.8,1);
    return true;
  }
  if(!kupelna(b))return false;
  // Half-hip above the upper windows. The SRF1 fascia ends at 6.53 m,
  // with the crest set back 1.5 m from the street. On the 763 reddish
  // returns over the front strip the mean deviation drops 38 to 24 cm.
  const f=localFacade47(b,2,builder,base);
  const a=f.p(3.93,6.53,0),c=f.p(10.11,6.53,0),tip=f.p(6.975,8.7961,-1.50);
  const rear=[122.29216,base+8.7961,516.40561];
  pitch(a,tip,c);
  for(const [j,l,r,top,bottom,count] of [[1,1,2,3.7249,3.7237,3],[3,0,3,5.0469,5.0481,4]]){
    const pt=(i,h)=>[b.p[i][0],base+h,b.p[i][1]];
    const p=pt(l,top),q=pt(r,bottom),side=j===1?a:c;
    pitch(rear,p,tip);
    pitch(q,side,tip);
    const at=i=>p.map((x,k)=>x+(q[k]-x)*i/count);
    for(let i=0;i<count;i++)pitch(at(i),at(i+1),tip);
    const g=localFacade47(b,j,builder,base);
    const [left,right]=j===1?[top,bottom]:[bottom,top];
    builder.addQuad('plasterClean',g.p(0,b.h,0),g.p(g.L,b.h,0),g.p(g.L,right,0),g.p(0,left,0),
      [0,0],[1,0],[1,1],[0,1],g.n,walls?.[j]?.tint??pale);
    rim(g,[[0,left],[g.L,right]],steel);
  }
  const g=localFacade47(b,0,builder,base),tint=walls?.[0]?.tint??pale;
  const peak=(rear[0]-g.x)*g.a+(rear[2]-g.z)*g.c;
  const profile=[[0,5.0469],[peak,8.7961],[g.L,3.7249]];
  for(let j=1;j<3;j++){
    const [s,h]=profile[j-1],[u,t]=profile[j];
    builder.addQuad('plasterClean',g.p(s,b.h,0),g.p(u,b.h,0),
      g.p(u,t,0),g.p(s,h,0),[0,0],[1,0],[1,1],[0,1],g.n,tint);
  }
  rim(g,profile,steel);
  return true;
}
