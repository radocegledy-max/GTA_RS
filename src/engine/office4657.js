import {Color} from 'three';
import {roofBox} from './rimava.js';
import {squareMesh,drawSquareRoof} from './squareRoofMesh.js';
import {schoolFace} from './schoolFronts.js';

// Úrad práce, Čerenčianska 18. The projection between corners 4 and 7
// is an open entrance over the external staircase, not a five-storey
// tower. Preserve the BU plan, including the stair apron, for the editor.
// Keep the measured window stations on side 3 from its original corner.
function split(p){
  const [x,z]=p[3],[a,c]=p[4],f=22.78/Math.hypot(a-x,c-z);
  return [x+f*(a-x),z+f*(c-z)];
}

export function prepareOffice4657(b){
  if(b.i!==4657||b.zbgis||b.p.length!==10||b.ho?.length||b.airborneRoof||b.sectionEave)return;
  // The crest is 6.35 m along the short end in view 4657_8. Each
  // slope is fitted separately to the top SRF1 returns at that end.
  // GKÚ HRES shows the ridge continuing to the opposite gable.
  const p=[...b.p.slice(0,4),split(b.p),b.p[8],b.p[9]];
  const eave=15.57,top=19.06,crest=Math.hypot(p[6][0]-p[5][0],p[6][1]-p[5][1])-6.35;
  const wings=[[[0,.284,top-.284*crest],[0,-.291,top+.291*crest]]];
  b.office4657=squareMesh({p},{edge:6,eave,wings});
  b.h=eave;
  b.rf={m:'gable'};
  b.surveyRidge=top;
  b.rise=3.49;
}

export function roof4657(b,builder,yTop,key,color){
  drawSquareRoof(builder,{...b,squareRoof:b.office4657,square:{color:'#bb6666'}},yTop,key,color);
}

const tone=hex=>new Color('#'+hex).toArray();
export function officeFront4657(b,builder,base,dem,collision,plan){
  const join=split(b.p),[x,z]=b.p[8],L=Math.hypot(join[0]-x,join[1]-z);
  const dx=(join[0]-x)/L,dz=(join[1]-z)/L,frame={x,z,dx,dz};
  const paint=(start,end,s)=>schoolFace(b,'4657_3',builder,base,dem,null,start,end,
    {...s,cells:s.cells.filter(q=>q.b+.33<b.h)});
  const cells=[];
  for(const [lo,hi] of [[3.69,5.35],[7.26,9.03],[10.83,12.58],[14.09,15.46]]){
    for(const u of [2.67,5.65,8.63,11.61]){
      cells.push({x:L-u,w:2.26,b:lo,t:hi,type:'light',depth:.29,mullions:[L-u],rail:[]});
    }
  }
  for(const [lo,hi] of [[7.07,8.84],[10.48,12.23],[13.62,15.46]]){
    cells.push({x:L-15.91,w:5.25,b:lo,t:hi,type:'light',depth:1.75,rail:[]});
  }
  cells.push({x:L-15.91,w:4.7,b:2.08,t:4.28,type:'door',depth:.61,rail:[]});
  const body={...plan,cells};
  if(!paint(b.p[3],join,plan)||!paint(join,b.p[8],body))return false;
  const point=(u,d,y)=>[x+dx*u+dz*d,base+y,z+dz*u-dx*d];
  const box=(l,r,s,t,a,c,col)=>roofBox(builder,frame,(l+r)/2,-(a+c)/2,base+s,base+t,r-l,c-a,
    col?'plasterClean':'anthraciteMetal',col);
  const block=(l,r,a,c)=>collision?.addPolygon([[l,a],[l,c],[r,c],[r,a]].map(
    ([u,d])=>[x+dx*u+dz*d,z+dz*u-dx*d]));
  const deck=tone('b5ada4'),metal=tone('636264'),rust=tone('a0534e');
  const slab=(l,r,a,c,s,t,fall,h,col)=>{
    const A=point(l,a,s),B=point(r,a,t),C=point(r,c,t-fall),D=point(l,c,s-fall);
    const [E,F,G,H]=[A,B,C,D].map(([x,y,z])=>[x,y-h,z]);
    const v=(t-s)/(r-l),w=fall/(c-a),m=Math.hypot(1,v,w);
    const up=[(-dx*v+dz*w)/m,1/m,(-dz*v-dx*w)/m],out=[dz,0,-dx],side=[dx,0,dz];
    const face=(A,B,C,D,n,width,height)=>builder.addQuad('plasterClean',A,B,C,D,
      [0,0],[width/4,0],[width/4,height/4],[0,height/4],n,col);
    const neg=n=>n.map(k=>-k);
    face(A,B,C,D,up,r-l,c-a);face(H,G,F,E,neg(up),r-l,c-a);
    face(E,F,B,A,neg(out),r-l,h);face(G,H,D,C,out,r-l,h);
    face(H,E,A,D,neg(side),c-a,h);face(F,G,C,B,side,c-a,h);
  };
  // Three alternating ramp flights. Surveyed landings at .96, 1.60
  // and 2.40 m above the datum, with pavement .32 m above datum.
  // Handrail sections, riser count and the hidden bases are estimates.
  const flight=(l,r,s,t,a,c)=>{
    slab(l,r,a,c,s,t,0,.135,deck);
    for(const d of [a+.03,c-.03]){
      for(const h of [.72,.98])slab(l,r,d-.025,d+.025,s+h,t+h,0,.045,metal);
      const n=Math.ceil((r-l)/1.44);
      for(let j=0;j<=n;j++){
        const u=l+(r-l)*j/n,y=s+(t-s)*j/n;
        box(u-.025,u+.025,j%2?y-.06:-.2,y+.97,d-.025,d+.025);
      }
    }
  };
  flight(4.53,11.78,.02,.64,3.55,5.15);
  flight(2.44,11.78,1.28,.64,1.94,3.55);
  flight(2.44,12.53,1.28,2.08,.32,1.94);
  box(11.78,13.29,.49,.64,1.94,5.15,deck);
  box(.89,2.44,1.13,1.28,.32,3.55,deck);
  for(const u of [.97,13.19]){
    const a=u<1?.32:1.94,c=u<1?3.55:5.15,y=u<1?1.28:.64;
    for(const d of [a+.06,(a+c)/2,c-.06])box(u-.032,u+.032,-.18,y+.98,d-.032,d+.032);
    for(const h of [.72,.98])box(u-.03,u+.03,y+h-.05,y+h,a,c,metal);
  }
  block(.89,13.29,.32,3.55);
  block(4.53,13.29,3.55,5.15);
  box(12.53,18.86,1.89,2.08,0,1.94,deck);
  for(let j=0;j<13;j++)box(13.29,18.86,-.2,2.08-j*.16,1.94+.3*j,2.24+.3*j,deck);
  block(13.29,18.86,0,5.84);
  for(const u of [13.35,18.8]){
    for(let j=0;j<=4;j++){
      const d=1.94+j*.975;
      box(u-.028,u+.028,1.98-j*.48,3.05-j*.48,d-.028,d+.028);
    }
    for(const y of [2.8,3.06])slab(u-.025,u+.025,1.94,5.84,y,y,1.92,.048,metal);
  }
  // The long awning slopes out over the ramp. A second transverse
  // crease is visible in the point cloud directly over the stairs.
  slab(.48,13.02,0,5.76,4.92,4.92,1.59,.18,rust);
  slab(13.02,15.95,0,6.32,4.92,5.77,1.74,.18,rust);
  slab(15.95,19.28,0,6.32,5.77,4.92,1.74,.18,rust);
  for(const [u,d] of [[1.03,1.94],[7.05,1.94],[13.17,3.68],[18.97,3.68]]){
    box(u-.085,u+.085,-.2,4.83-d*.276,d-.085,d+.085);
    if(u>18.86)block(u-.085,u+.085,d-.085,d+.085);
  }
  return true;
}
