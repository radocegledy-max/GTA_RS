import earcut from 'earcut';
import {roofBox} from './rimava.js';
import {clementisaBays909} from './civicSurvey.js';
import {schoolFace,renderSchoolFront} from './schoolFronts.js';

// Dr. Clementisa 1857/13. SRF1 along wall 30: parapet 16.60 up to
// the wing joint and 5.60 beyond. Adjacent ground .54–.98. Across
// the entrance: 8.90–9.12 over paving .32–.76. Gym walls 34/35:
// 9.34–10.00 over ground at ~1.42. GKÚ HRES separates six decks.
const chalk=[.74,.72,.69],grey=[.54,.56,.58],cool=[.49,.57,.67];
const range=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i);
const length=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
const split=16.14;
const centre=16.01,west=12.03,hall=8.35,gym=8.24,annex=4.66;

export function renderClementisa909(b,builder,base,key='roofBitumen',rgb,dem={surfaceAt:()=>base},collision){
  const p=b.p,scale=b.h/west;
  const [x,z]=p[30],L=length(p[30],p[31]);
  const dx=(p[31][0]-x)/L,dz=(p[31][1]-z)/L;
  const pos=(u,v)=>[x+dx*u+dz*v,z+dz*u-dx*v];
  const mix=(a,c,f)=>a.map((v,j)=>v+f*(c[j]-v));
  // These shared vertices partition the exact original ring. The
  // returns are built only between the roofs they connect.
  const A=mix(p[30],p[31],split/L),B=pos(split,50.13);
  const W=pos(-17.56,50.13),C=pos(-1.93,50.13);
  const D=mix(p[0],p[1],.60),G=pos(36.4,15.4);
  const H=pos(36.4,33.1),I=pos(23.6,33.1),J=pos(23.6,46.5);
  const top=h=>base+h*scale;
  const box=(f,u,v,s,t,w,d,mat,tint)=>roofBox(builder,f,u,v,top(s),top(t),w,d,mat,tint);
  const plans=[
    [[...range(14,22),W],west],
    [[...range(23,30),A,B,C],centre],
    [[A,31,32,33,34,G,H,I,J,1,2,B],annex],
    [[G,34,35,0,D,H],gym],
    [[I,H,D,1,J],gym],
    [[...range(2,14),W,22,23,C,B],hall]
  ];
  const pt=i=>typeof i==='number'?p[i]:i;
  for(const [ids,h] of plans){
    const pts=ids.map(pt),tri=earcut(pts.flat());
    for(let i=0;i<tri.length;i+=3){
      const ps=tri.slice(i,i+3).map(k=>pts[k]);
      const bright=h===gym&&ids[0]===G;
      builder.addTri(bright?'roofFlatWhite':key,...ps.map(([x,z])=>[x,top(h),z]),
        ...ps.map(([x,z])=>[x/5,z/5]),[0,1,0],bright?undefined:rgb,true);
    }
  }
  function wall(i,a,c,h,low=-3){
    if(i===17&&renderSchoolFront(b,17,builder,base,dem,collision))return;
    const l=length(a,c),dx=(c[0]-a[0])/l,dz=(c[1]-a[1])/l;
    const frame={x:a[0],z:a[1],dx,dz};
    let cells=[];
    if(i===30||i==='annex'){
      const start=i===30?0:split;
      cells=clementisaBays909(30,L).filter(q=>q.x>start&&q.x<start+l).map(q=>({...q,x:q.x-start}));
    }else if(i===-1){
      // The east face of the teaching wing rises from the annex.
      // Keep the measured top rows over the entire 49 m. The
      // lower row and the smaller stair pair are reconstructed.
      for(const [s,t] of [[5.87,7.80],[9.1,11.14],[12.7,14.8]]){
        for(const x of [3.39,6.3,9.21,12.12,19.44,22.35,25.26,28.17,31.08,33.99,36.9,39.81,42.72,45.63,48.54])
          cells.push({x,w:2.38,b:s,t});
        for(const x of [15.24,17.31])cells.push({x,w:1.11,b:s-.16,t:t+.14});
      }
    }else if(typeof i==='number'&&i>=0)cells=clementisaBays909(i,l);
    if(i===8||i===10){
      // SRF1: front strip at V=70.8, door plane at V=66.2,
      // with the short front projection another 2.26 m forward.
      const [x,w,depth]=i===8?[8.76,9.40,4.6]:[2.48,4.4,6.86];
      cells.push({x,w,b:0,t:3.74,depth,type:'door'});
    }
    const plan={
      cells:cells.map(q=>({...q,b:q.b*scale,t:q.t*scale})),
      bottom:low<0?low:low*scale,color:i===35?grey:chalk,
      bands:low<0?[{l:0,r:l,b:-.6,t:.46*scale,color:grey}]:[]
    };
    if(!schoolFace({...b,h:h*scale},'909_'+i,builder,base,dem,collision,a,c,plan))
      schoolFace({...b,h:h*scale},'909_'+i,builder,base,dem,collision,a,c,{...plan,cells:[]});
    box(frame,l/2,.006,h-.125,h,l,.13,'anthraciteMetal');
    if(i===8||i===10){
      const q=cells.at(-1),u=q.x,w=q.w;
      // The .32 / .54 / .76 / .98 m bands are distinct in the
      // cloud. Only the flight at wall 8 projects beyond the ring.
      const outset=i===8?.84:0;
      const tread=(v,d,t)=>box(frame,u,v,-.68,t,w,d,'plasterClean',grey);
      tread(outset-.21,.42,.31);
      tread(outset-.63,.42,.53);
      tread((outset-.84-q.depth)/2,q.depth+outset-.84,.75);
      if(outset)collision?.addPolygon([[u-w/2,-.03],[u-w/2,outset],[u+w/2,outset],[u+w/2,-.03]]
        .map(([t,d])=>[a[0]+t*dx-d*dz,a[1]+t*dz+d*dx]));
      box(frame,u,.01,4.81,4.96,w+.17,.11,'plasterClean',cool);
    }
  }
  for(const [ids,h] of plans){
    for(const [j,i] of ids.entries()){
      const k=ids[(j+1)%ids.length];
      if(typeof i==='number'&&(i+1)%36===k)wall(i,p[i],p[k],h);
    }
  }
  wall(30,p[30],A,centre);
  wall('annex',A,p[31],annex);
  wall(0,p[0],D,gym);
  wall(0,D,p[1],gym);
  for(const [a,c,h,lo] of [[p[22],W,west,hall],[W,p[14],west,hall],
    [B,C,centre,hall],[C,p[23],centre,hall],[p[2],B,hall,annex],
    [G,p[34],gym,annex],[H,G,gym,annex],[I,H,gym,annex],[p[1],J,gym,annex],[J,I,gym,annex]])
    wall(-2,a,c,h,lo);
  wall(-1,A,B,centre,annex);
  // Raised plant room on the north-east roof at U=57 m. SRF1
  // resolves the upper rim at 12.20. Lengths of both roof lights
  // come from the ortho. Their height and divisions are approximate.
  const f={x,z,dx,dz};
  box(f,19.96,-62.25,hall-.03,11.48,3.42,4.78,'plasterClean',grey);
  box(f,19.96,-62.25,11.48,11.63,3.63,4.94,'roofBitumen');
  for(const [mid,v,n] of [[-6.82,61.87,7],[2.25,53.51,11]]){
    box(f,mid,-v,hall-.01,hall+.16,n+.14,1.76,'anthraciteMetal');
    for(let j=0;j<n;j++)
      box(f,mid-(n-1)*.5+j,-v,hall+.16,hall+.23,.945,1.58,'winGlassModern');
  }
}
