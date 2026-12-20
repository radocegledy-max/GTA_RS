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
  const p=b.p.slice(),base=b.yg+.14,h=b.h,small=b.i===3039;
  if(!small){
    // Run 40: on the 36.5 m long elevation only the thin canopy
    // touches the cadastral line. The returns at both Y 2.1–3.3 and
    // Y 3.9–4.5 are 1.16/1.11 m behind it, including the short
    // return of wall 3 at U 12.20. Preserve the actual atlas origins.
    for(const [j,end,setback] of [[0,3,1.16],[1,2,1.11]]){
      const [x,z]=p[j],[a,c]=p[end],t=setback/Math.hypot(a-x,c-z);
      p[j]=[x+(a-x)*t,z+(c-z)*t];
    }
  }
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
  grid.addPolygon(p);
  if(!small){
    // 1616. Horizontal cap at 4.47–4.63 in SRF1, no ridge in HRES.
    // No reliable street datum along the field. Keep the 4.73 m BU top.
    // The three dark bays have distinct widths. Pass 40 has edges
    // at U=4.8..5.62, 6.1..7.1 and 9.5..10.67 along the short end.
    for(let i=0;i<3;i++)side(i,[]);
    side(3,[win(5.21,.84,2.14,3.54),win(6.61,1.01,2.14,3.54),win(10.09,1.16,2.14,3.54)]);
    // The pale corner fixture projects to V=.63 at 3.67–3.83 m.
    // Two narrow upright traces break the parapet line near its
    // end and centre. Their cross-sections and finishes are estimates.
    const end=frame(3);
    box(end,11.46,.015,3.31,3.67,.43,.06,gray);
    box(end,11.48,.315,3.67,3.82,.38,.65,trim);
    builder.antennaPass?.(true);
    box(end,11.67,-.64,4.69,5.91,.12,.12,gray,'anthraciteMetal');
    box(end,11.73,-18.85,4.69,5.27,.12,.12,gray,'anthraciteMetal');
    builder.antennaPass?.(false);
    const f=frame(0);
    box(f,f.len/2,.59,h-.81,h-.62,f.len,1.26,gray);
    grid.addCeiling?.([p[0],pos(f,0,1.22),pos(f,f.len,1.22),p[1]],base+h-.81);
  }else{
    // Atlas 3039_0..3. The grille at the entrance and the three-light
    // window opposite the small square window are separate components.
    side(0,[win(2.94,3.07,1.97,2.99)]);
    side(1,[win(1.46,1.37,1.94,2.94),win(6.23,.99,2.01,2.94)]);
    side(2,[win(2.94,1.06,2.39,3.18)]);
    // Front pavement in run 40 is at .48, unlike the .16 at the
    // rear. The landing is at .96 and ends at 7.50. Only two
    // intermediate treads (.80, .64) precede it, along the wall.
    side(3,[win(6.39,1.35,.48,2.67,'door'),win(11.25,1.22,1.53,2.46)]);
    const f=frame(3);
    const steel=(u,d,y0,y1,w,l)=>box(f,u,d,y0,y1,w,l,gray,'anthraciteMetal');
    box(f,6.39,.79,-.45,.48,2.22,1.58);
    for(const [u,level] of [[7.63,.32],[7.89,.16]])
      box(f,u,.79,-.36,level,.26,1.58);
    const rail=(u,d,y)=>at(pos(f,u,d),y);
    for(const u of [5.33,6.32,7.44])steel(u,1.50,.46,1.47,.043,.043);
    steel(6.385,1.50,1.43,1.48,2.15,.048);
    steel(7.96,1.50,.14,1.15,.043,.043);
    for(const sign of [-1,1]){
      const d=1.50+sign*.024;
      quad('anthraciteMetal',[rail(7.44,d,1.43),rail(7.96,d,1.11),
        rail(7.96,d,1.16),rail(7.44,d,1.48)],.62,.05,[-sign*f.dz,0,sign*f.dx],gray);
    }
    quad('anthraciteMetal',[rail(7.44,1.476,1.48),rail(7.44,1.524,1.48),
      rail(7.96,1.524,1.16),rail(7.96,1.476,1.16)],.05,.62,[0,1,0],gray);
    for(let j=0;j<=4;j++)steel(5.77+j*.31,.03,.48,2.67,.037,.04);
    grid.addPolygon([[5.28,0],[5.28,1.58],[8.02,1.58],[8.02,0]].map(([u,d])=>pos(f,u,d)));

    // The thin porch roof is offset to the right of the door. Its
    // outer edge drops 32 cm at a depth of 1.74 m.
    const porch=[[4.94,0],[4.94,1.74],[8.56,1.74],[8.56,0]].map(([u,d])=>pos(f,u,d));
    const top=[3.36,3.04,3.04,3.36],end=[-f.dz,0,f.dx];
    const slope=[end[0]*.32,1.74,end[2]*.32].map(x=>x/Math.hypot(.32,1.74));
    quad('plasterClean',porch.map((pt,j)=>at(pt,top[j])),1.74,3.62,slope,trim);
    quad('roofSoffit',porch.map((pt,j)=>at(pt,top[j]-.09)),1.74,3.62,slope.map(x=>-x),white);
    for(const [j,n] of [[0,[-f.dx,0,-f.dz]],[1,end],[2,[f.dx,0,f.dz]]]){
      const a=porch[j],c=porch[j+1];
      quad('anthraciteMetal',[at(a,top[j]-.09),at(c,top[j+1]-.09),at(c,top[j+1]),at(a,top[j])],
        j===1?3.62:1.74,.09,n,gray);
    }
    grid.addCeiling?.(porch,base+2.95);

    // Rear access ladder from 3039_1. Two metal rails resolve at
    // U 11.70 and 12.20, V .54-.73 and the brackets at raw 1.6 and
    // 3.84. Subdivide between the observed rails, rung pitch estimated.
    const back=frame(1);
    const rung=(u,d,s,t,w,l)=>box(back,u,d,s,t,w,l,gray,'anthraciteMetal');
    for(const u of [11.70,12.20]){
      rung(u,.65,.45,4.76,.048,.048);
      for(const y of [1.44,3.68])rung(u,.32,y-.024,y+.024,.046,.68);
      rung(u,.41,4.70,4.76,.048,.52);
    }
    for(let n=0;n<13;n++)rung(11.95,.65,.54+n*.30,.571+n*.30,.50,.032);
    grid.addPolygon([[11.67,.59],[11.67,.69],[12.23,.69],[12.23,.59]].map(([u,d])=>pos(back,u,d)));
  }

  // 3039: the deck falls towards 1, but the outer sides stay level.
  // Six stations per side in pass 40, using the same .16 m registration
  // as the rear ladder. The independent overhead wire passes at 7.52 m.
  const top=small?[h+.80,h+.32,h+.32,h+.96]:[h+.42,h+.42,h+.42,h+.42];
  const rim=p.map(([x,z],i)=>{
    const a=frame(i),c=frame((i+3)%4),d=small?.5:.08;
    return [x-d*(a.dz+c.dz),z+d*(a.dx+c.dx)];
  });
  for(let i=0;i<4;i++){
    const j=(i+1)%4,f=frame(i),lo=h-.02;
    quad('roofSoffit',[at(p[i],lo),at(p[j],lo),at(rim[j],lo),at(rim[i],lo)],f.len/3,.2,[0,-1,0],trim);
    const raised=small&&(i===0||i===2),level=Math.max(top[i],top[j]);
    quad('plasterClean',[at(rim[i],lo),at(rim[j],lo),at(rim[j],raised?level:top[j]),at(rim[i],raised?level:top[i])],
      f.len/3,.3,[-f.dz,0,f.dx],trim);
    if(raised){
      // Close the face behind the raised edge, its cap and the rear end.
      const front=i===0?0:3,back=i===0?1:2;
      const inner=k=>rim[k].map((x,n)=>x+(rim[3-k][n]-x)*.009);
      const u=at(rim[front],level),v=at(rim[back],level);
      const a=at(inner(front),level),c=at(inner(back),level),d=at(inner(back),top[back]);
      quad('plasterClean',[u,v,c,a],f.len/3,.035,[0,1,0],trim);
      quad('plasterClean',[v,c,d,at(rim[back],top[back])],.035,.16,[-frame(1).dz,0,frame(1).dx],trim);
      builder.addTri('plasterClean',a,c,d,[0,0],[1,0],[1,.15],[f.dz,0,-f.dx],trim);
    }
  }
  if(small){
    // Two short, isolated roof traces rise 48 cm above the 5.12 band.
    // The survey resolves no crossbars or signs on them.
    builder.antennaPass?.(true);
    for(const [u,d] of [[3.51,.21],[9.75,.09]])
      box(frame(3),u,d,h+.68,h+1.44,.115,.115,trim,'anthraciteMetal');
    builder.antennaPass?.(false);
  }
  quad('roofFlatWhite',rim.map((q,i)=>at(q,top[i])),frame(0).len/4,frame(1).len/4,[0,1,0],
    small?[.65,.66,.65]:[.39,.31,.23]);
}
