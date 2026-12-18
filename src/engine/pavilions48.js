import {roofBox} from './rimava.js';
import {schoolFace} from './schoolFronts.js';

// Public service buildings. Retain all four atlas references and original
// edge endpoints. Do not copy the flat roof treatment to adjacent houses.
export function preparePavilions48(models){
  for(const b of models){
    if((b.i!==3039&&b.i!==1616)||b.p.length!==4||b.ho?.length||b.use!=='publicServices'||b.rf?.m!=='hip')continue;
    b.pavilion48=true;
    b.c='civic';
    b.rf={m:'flat'};
    b.r='roofFlatWhite';
    b.h=b.i===3039?4:4.31;
    if(b.i===3039){
      b.estimate={source:'scan',h:b.h};
      b.calibrated=false;
      b.surveyRidge=4.96;
      b.rise=.96;
    }
  }
}

const white=[.81,.8,.78],gray=[.34,.34,.33],trim=[.59,.61,.63];
const win=(x,w,b,t,type='light')=>({x,w,b,t,type});
export function renderPavilion48(b,builder,dem,grid){
  const p=b.p,base=b.yg+.14,h=b.h,small=b.i===3039;
  const frame=i=>{
    const [x,z]=p[i],[u,v]=p[(i+1)%4],len=Math.hypot(u-x,v-z);
    return {x,z,dx:(u-x)/len,dz:(v-z)/len,len};
  };
  const pos=(f,u,d)=>[f.x+f.dx*u-f.dz*d,f.z+f.dz*u+f.dx*d];
  const box=(f,u,d,lo,hi,w,l,color=gray,material='plasterClean')=>
    roofBox(builder,f,u,d,base+lo,base+hi,w,l,material,color);
  const at=([x,z],y)=>[x,base+y,z];
  const quad=(key,ps,w,d,n,tint)=>builder.addQuad(key,...ps,[0,0],[w,0],[w,d],[0,d],n,tint);
  const side=(i,cells)=>{
    const f=frame(i);
    const bands=small?[{l:0,r:f.len,b:-.6,t:.39,color:gray}]:[];
    schoolFace(b,'pavilion',builder,base,dem,null,p[i],p[(i+1)%4],{color:white,cells,bands});
  };
  grid.addPolygon(b.p);
  if(!small){
    // 1616. Horizontal cap at 4.47–4.63 in SRF1, no ridge in HRES.
    // No reliable street datum along the field. Keep the 4.73 m BU top.
    // Three dark bays on the unobscured end at 5.1, 6.6 and 10.1 m.
    for(let i=0;i<3;i++)side(i,[]);
    side(3,[5.12,6.61,10.09].map(x=>win(x,1.08,2.14,3.54)));
    const f=frame(0);
    box(f,f.len/2,.49,h-.81,h-.62,f.len,1.08,gray);
  }else{
    // Atlas 3039_0..3. The grille at the entrance and the three-light
    // window opposite the small square window are separate components.
    side(0,[win(2.94,3.07,1.97,2.99)]);
    side(1,[win(1.46,1.37,1.94,2.94),win(6.23,.99,2.01,2.94)]);
    side(2,[win(2.94,1.06,2.39,3.18)]);
    side(3,[win(6.18,1.16,.94,3.1,'door'),win(11.25,1.22,1.93,2.95)]);
    const f=frame(3);
    const steel=(u,d,y0,y1,w,l)=>box(f,u,d,y0,y1,w,l,gray,'anthraciteMetal');
    box(f,6.25,.84,3.36,3.53,3.6,1.77,trim);
    box(f,6.18,.74,-.45,.94,1.92,1.48);
    // Width and orientation from 3039_3, treads interpolated to terrain.
    for(let j=0;j<6;j++){
      const u=7.14+(j+.5)*.29,level=.94-(j+1)*.15;
      box(f,u,.74,-.48,level,.29,1.48);
      steel(u,1.46,level-.015,level+1.075,.04,.04);
    }
    const slopingRail=(d,sign)=>{
      const upper=pos(f,7.14,d),lower=pos(f,8.88,d);
      quad('anthraciteMetal',[at(upper,1.92),at(lower,1.02),at(lower,1.08),at(upper,1.98)],
        1,.04,[-sign*f.dz,0,sign*f.dx],gray);
    };
    slopingRail(1.435,-1);
    slopingRail(1.485,1);
    const topRail=(u,d,y)=>at(pos(f,u,d),y);
    quad('anthraciteMetal',[topRail(7.14,1.435,1.98),topRail(7.14,1.485,1.98),
      topRail(8.88,1.485,1.08),topRail(8.88,1.435,1.08)],.05,1,[0,1,0],gray);
    for(const u of [5.24,6.18,7.12])steel(u,1.46,.92,1.97,.044,.044);
    steel(6.18,1.46,1.92,1.98,1.94,.054);
    for(let j=0;j<=4;j++)steel(5.61+j*.285,.03,.94,3.11,.037,.04);
    grid.addPolygon([[5.22,0],[5.22,1.49],[8.88,1.49],[8.88,0]].map(([u,d])=>pos(f,u,d)));
  }

  // The return profiles of 3039 have a shallow fall towards wall 1.
  // Subtract .16 m median local pavement bias from the 5.12/4.48 bands.
  // The isolated line of points at 7.52 m continues beyond the site.
  const top=small?[h+.96,h+.32,h+.32,h+.96]:[h+.42,h+.42,h+.42,h+.42];
  const rim=p.map(([x,z],i)=>{
    const a=frame(i),c=frame((i+3)%4),d=small?.5:.08;
    return [x-d*(a.dz+c.dz),z+d*(a.dx+c.dx)];
  });
  for(let i=0;i<4;i++){
    const j=(i+1)%4,f=frame(i),lo=h-.02;
    quad('roofSoffit',[at(p[i],lo),at(p[j],lo),at(rim[j],lo),at(rim[i],lo)],f.len/3,.2,[0,-1,0],trim);
    quad('plasterClean',[at(rim[i],lo),at(rim[j],lo),at(rim[j],top[j]),at(rim[i],top[i])],f.len/3,.3,[-f.dz,0,f.dx],trim);
  }
  quad('roofFlatWhite',rim.map((q,i)=>at(q,top[i])),frame(0).len/4,frame(1).len/4,[0,1,0],
    small?[.65,.66,.65]:[.39,.31,.23]);
}
