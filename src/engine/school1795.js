import earcut from 'earcut';
import {roofBox} from './rimava.js';
import {school1795Bays} from './civicSurvey.js';
import {schoolFace,renderSchoolFront} from './schoolFronts.js';

// School no. 3028. The two photographed façades keep independent
// tops. On 1795_5 the parapet returns are at 9.25, paving .89.
// The main teaching wing reaches 12.77 over pavement 1.11, with
// a higher rear return (14.09 versus .89). The link is estimated
// from wall 3. GKÚ HRES confirms the joint and the entry projection.
const west=8.36,gym=9.87,link=9.46,school=11.66,high=13.20;
const pale=[.78,.74,.72],trim=[.48,.45,.44];
const mix=(a,c,f)=>a.map((v,i)=>v+f*(c[i]-v));
const length=(a,c)=>Math.hypot(c[0]-a[0],c[1]-a[1]);
const width=3.84,depth=2.78;

export function renderSchool1795(b,builder,base,roofKey='roofBitumen',rgb,dem={surfaceAt:()=>base},collision){
  const p=b.p,scale=b.h/gym,level=h=>base+scale*h;
  const [x,z]=p[12],L=length(p[12],p[13]);
  const dx=(p[13][0]-x)/L,dz=(p[13][1]-z)/L;
  const at=(u,v)=>[x+dx*u-dz*v,z+dz*u+dx*v];
  const W=mix(p[4],p[5],.691),D=mix(p[2],p[16],.71);
  const C=mix(p[3],p[14],.283),A=at(L-width,0),B=at(L-width,depth),E=at(L,depth);
  const plans=[
    [[W,5,6,7,8],west],
    [[3,4,W,8,9,10,C],link],
    [[C,10,11,12,A,B,E,13,14],school],
    [[14,15,16,17,18,D,2,3,C],high],
    [[18,19,0,1,2,D],gym]
  ];
  const pt=i=>typeof i==='number'?p[i]:i;
  const frame={x,z,dx,dz};
  const box=(f,u,v,s,t,w,d,key,color)=>roofBox(builder,f,u,v,level(s),level(t),w,d,key,color);
  function wall(i,a,c,h,bottom=-3){
    if((i===5||i===19)&&renderSchoolFront(b,i,builder,base,dem,collision))return;
    const l=length(a,c),dx=(c[0]-a[0])/l,dz=(c[1]-a[1])/l;
    const cells=school1795Bays(i,l);
    if(i==='entry')cells.push({x:1.9,w:2.24,b:.66,t:3.13,type:'door',depth:.15});
    const plan={
      cells:cells.map(q=>({...q,b:q.b*scale,t:q.t*scale})),
      bottom:bottom<0?bottom:bottom*scale,color:pale,
      bands:bottom<0?[{l:0,r:l,b:-.6,t:.6*scale,color:trim}]:[]
    };
    if(!schoolFace({...b,h:h*scale},'1795_'+i,builder,base,dem,collision,a,c,plan))
      schoolFace({...b,h:h*scale},'1795_'+i,builder,base,dem,collision,a,c,{...plan,cells:[]});
    box({x:a[0],z:a[1],dx,dz},l/2,.006,h-.11,h,l,.13,'anthraciteMetal');
  }
  for(const [ids,h] of plans){
    const pts=ids.map(pt),tri=earcut(pts.flat());
    for(let i=0;i<tri.length;i+=3){
      const ps=tri.slice(i,i+3).map(k=>pts[k]);
      builder.addTri(roofKey,...ps.map(([x,z])=>[x,level(h),z]),
        ...ps.map(([x,z])=>[x/5,z/5]),[0,1,0],rgb,true);
    }
    for(const [j,i] of ids.entries()){
      const k=ids[(j+1)%ids.length];
      if(typeof i==='number'&&(i+1)%20===k)wall(i,p[i],p[k],h);
    }
  }
  wall(4,p[4],W,link);
  wall('west',W,p[5],west);
  wall(12,p[12],A,school);
  wall('left',A,B,school);
  wall('entry',B,E,school);
  wall('right',E,p[13],school);
  for(const [a,c,h,lo] of [[W,p[8],link,west],[C,p[10],school,link],[C,p[14],high,school],
    [p[3],C,high,link],[p[18],D,high,gym],[D,p[2],high,gym]])
    wall('return',a,c,h,lo);

  // The door plane lies 2.78 m forward of the long wall. Both
  // side returns are present at ground and at parapet height.
  // The SRF1 bands step down .66 m to the foot of the approach.
  // Stair subdivisions and the underside of the canopy are estimates.
  box(frame,L-3.74,2.54,3.43,3.98,7.48,5.08,'plasterClean',pale);
  const tread=(v,d,t)=>box(frame,L-width/2,v,-.72,t,width,d,'plasterClean',trim);
  tread(3.22,.88,.66);
  tread(3.96,.6,.44);
  tread(4.56,.6,.22);
  collision?.addPolygon([at(L-width,-.03),at(L-width,4.86),at(L,4.86),at(L,-.03)]);
  // Two columns of five lights on the gym are visible in GKÚ.
  // Frame thickness and rise above the membrane are approximate.
  for(const u of [45.39,48.36])for(const v of [-11.23,-13.41,-15.58,-20.47,-22.62]){
    box(frame,u,v,gym-.01,gym+.19,1.05,1.08,'anthraciteMetal');
    box(frame,u,v,gym+.19,gym+.31,.89,.92,'winGlassModern');
  }
}
