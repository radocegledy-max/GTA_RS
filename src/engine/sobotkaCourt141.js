import {Color} from 'three';
import earcut from 'earcut';

// Žánovská 4838/25, C 4334/3. All three GKÚ/NLC cycles show an open
// terrace in the south-west of the BU footprint. Keep that survey in
// full and change only the model and its matching collision polygon.
const ref='bu/85718EE9-1D4E-4667-89C0-ADF7558A8C31';
const source=p=>p?.length===22&&p[0][0]===-2442.36&&p[21][1]===-350.49;
export function courtPlan141(plan){
  if(plan.i!==6285||plan.ref!==ref||plan.c!=='house'||!source(plan.p))return plan;
  const p=plan.p.slice(),f=plan.f.slice();
  p.splice(6,4,[-2453.664,-341.001],[-2449.714,-341.679]);
  f.splice(6,4,plan.f[6],plan.f[9]);
  return {...plan,p,f,buFootprint:plan.p};
}
export function isCourt141(b){
  return b.i===6285&&b.west===ref&&b.c==='house'&&b.rf?.m==='hip'&&
    source(b.buFootprint)&&b.p.length===20&&b.p[6][0]===-2453.664;
}
const tx=Math.cos(-.17),tz=Math.sin(-.17);
const pos=(u,t)=>[-2465+(118+tx*u-tz*t)/12,-362+(180+tz*u+tx*t)/12];
export function prepareCourt141(b,dem){
  if(!isCourt141(b))return;
  b.rf.e=[[0,0],[50,0],[50,-42],[194,-42],[194,-2],[214,-2],
    [214,125],[193,125],[193,165],[50,165],[50,81],[0,81]]
    .map(([u,t])=>pos(u,t)).reverse();
  b.orthoRoofRgb=[1105,1606,1841];
  // The unchanged south entrance is still on the same pair of points.
  if(b.houseEntry)b.houseEntry=b.houseEntry.map(i=>i>9?i-2:i);
  if(!dem)return;
  // No inferred depth. Reproduce the visible circular patch on the
  // open paved surface at ground level, following the local grade.
  const at=(u,t,lift)=>{
    const [x,z]=pos(u,t);
    return [x,dem.heightAt(x,z)+lift,z];
  };
  const court=b.court141={paving:[],disc:[]};
  const tile=(l,r,t,d)=>court.paving.push([[l,t],[l,d],[r,d],[r,t]].map(([x,z])=>at(x,z,.136)));
  for(const t of [74,100.5])for(const x of [6,30])tile(x,x+24,t,t+26.5);
  tile(35,54,127,141);
  const mid=at(31,103,.175);
  const rim=i=>at(31+17.5*Math.cos(Math.PI*i/16),103+17.5*Math.sin(Math.PI*i/16),.175);
  for(let i=0;i<32;i++)court.disc.push([mid,rim(i+1),rim(i)]);
}
export function court141(b,builder,v,top,rise,key,rgb,slope){
  const y=top+.11,h=rise-.11;
  const point=(u,t,g=0)=>{
    const [x,z]=pos(u,t);
    return [x,y+g,z];
  };
  if(b.court141){
    const uv=([x,,z])=>[x/2.2,z/2.2];
    for(const p of b.court141.paving)builder.addQuad('sidewalk',...p,...p.map(uv),[0,1,0]);
    for(const p of b.court141.disc){
      builder.addTri('plasterClean',...p,[0,0],[.1,0],[0,.1],[0,1,0],[.31,.81,.94],true);
    }
  }
  const paint=new Color(b.x).toArray();
  const wall=(p,q,r,n)=>builder.addTri('plasterClean',p,q,r,[0,0],[.5,0],[.25,.25],n,paint,true);
  const roof=face=>slope(builder,key,face,rgb);
  const west=[-tx,0,-tz],east=[tx,0,tz],north=[tz,0,-tx],south=[-tz,0,tx];
  const a=.48*h,k=.53*h;
  const slab=(u,t)=>k*(165-t)/75,low=u=>a*(194-u)/104;
  const A=point(41,38,a),B=point(90,38,a),N=point(90,-42,a),D=point(90,90,a);
  const P=point(109,-2,low(109)),R=point(109,90,low(109)),T=point(50,90);
  roof([v[0],v[11],A]);
  roof([v[0],v[1],B,A]);
  roof([v[11],v[10],B,A]);
  roof([N,B,v[1],v[2]]);
  roof([B,D,T,v[10]]);
  roof([N,B,P,v[4],v[3]]);
  roof([B,D,R,P]);
  wall(v[2],v[3],N,north);

  const U=point(109,-2,k),V=point(214,-2,k),W=point(109,90,k),X=point(214,90,k);
  const H=point(109,42.5,h),J=point(214,42.5,h);
  const Y=point(50,90,k),I=point(214,125,slab(214,125)),K=point(193,125,slab(193,125));
  roof([H,J,V,U]);
  roof([H,J,X,W]);
  roof([Y,W,X,I,K,v[8],v[9]]);
  for(const p of [[P,R,W],[P,W,U],[U,W,H],[T,Y,v[9]]])wall(...p,west);
  for(const p of [[v[5],V,X],[v[5],X,I],[v[5],I,v[6]],[V,X,J],[K,v[7],v[8]]])wall(...p,east);
  for(const p of [[P,v[4],V],[P,V,U],[v[4],v[5],V],[T,D,Y],[Y,D,W],[D,R,W]])wall(...p,north);
  wall(v[6],v[7],K,south);
  wall(v[6],K,I,south);

  const outline=[...b.rf.e,...b.p];
  const caps=earcut(outline.flat(),[b.rf.e.length]);
  const at=i=>[outline[i][0],top,outline[i][1]];
  for(let i=0;i<caps.length;i+=3){
    const [a,c,d]=caps.slice(i,i+3);
    builder.addTri('roofSoffit',at(a),at(c),at(d),[0,0],[1,0],[0,1],[0,-1,0]);
  }
  function mark(l,r,t,u,face,col){
    const c=12*(face(l,t)-face(l,u))/(u-t);
    const n=[-tz*c,1,tx*c].map(x=>x/Math.hypot(c,1));
    const field=(s,t)=>point(s,t,face(s,t)+.04);
    builder.addQuad('plasterClean',field(l,t),field(r,t),field(r,u),field(l,u),
      [0,0],[.15,0],[.15,.09],[0,.09],n,col,true);
  }
  for(const [t,u] of [[94,108],[111,132],[136,156]])mark(61,101,t,u,slab,[.047,.082,.107]);
  for(const t of [108,132])mark(61,101,t,t+3,slab,[.15,.22,.29]);
  mark(106,112,106,120,slab,[.83,.87,.92]);
  mark(138,143,18,24,(_,t)=>k+(t+2)*(h-k)/44.5,[.16,.11,.10]);
}
