import {towerFoot144} from './towerEnds144.js';
import {rimavaTowerWall} from './rimava.js';

// Rožňavská 850/7, 848/3, 847/1, 849/5 and 863/36. The mapped front rectangle
// outlines the entrance cover, not a thirty-metre lift shaft. At all
// ten residential rows its vertical profile is flush with the adjacent
// panels. Only the canopy projects, at 2.66, 2.51, 2.83, 2.64 and 3.20 m in SRF1.
// Edge, ring length, width, canopy depth, head above the threshold.
const towers={
  // Sídlisko Rimava. The registered projections at the centre of
  // the west fronts extend only across the low entrance landings.
  2313:[6,16,3.25,.95,2.60],
  2314:[2,16,3.27,1.23,2.50],
  2315:[13,17,3.19,1.26,2.51],
  2316:[4,17,3.19,1.29,2.57],
  3324:[13,16,3.8,1.29,2.57],
  3326:[3,18,3.8,1.28,2.52],
  3818:[2,16,3.54,1.15,2.67],
  2530:[3,16,3.42,1.32,2.65],
  3330:[5,16,3.65,1.06,2.56]
};

export function roznavskaShell83(b){
  const cfg=towers[b.i];
  if(!cfg||b.roznavska83!=null||b.c!=='cinziak'||b.p?.length!==cfg[1]||
     b.series?.floors!==10||b.series.entrances?.length!==1)return b;
  const [i]=cfg,door=b.series.entrances[0],p=b.p.slice();
  if(door.edge!==i||!door.confirmed)return b;
  // Keep the editable contour and all edge IDs. The two former
  // returns are now short collinear joints outside the window.
  const [x,z]=p[i-1],[a,t]=p[i+2],len=Math.hypot(a-x,t-z);
  if(len<3.01||len>3.78)return b;
  const at=f=>[x+(a-x)*f,z+(t-z)*f];
  p[i]=at(.055);p[i+1]=at(.945);
  const x0=len*.445;
  const ref={windows:[[x0,2.08]],cellar:[],balconies:[]};
  if(b.i===3818||b.i===2530||b.series.tower124&&b.i!==2313)ref.surveyKey=b.i+'_'+i;
  const edges={...b.series.edges,[i]:ref};
  return towerFoot144({...b,p,roznavska83:i,series:{...b.series,edges,entrances:[{...door,x:x0}]}},b.p);
}

const wine=[.58,.082,.117],slate=[.232,.196,.183],grey=[.628,.663,.642];
const chalk=[.801,.76,.699],pink=[.74,.116,.236],ochre=[.793,.493,.287];
export function roznavskaWall83(b,i,source,L,H,stripe){
  if(b.roznavska83==null||Math.abs(i-b.roznavska83)>1)return rimavaTowerWall(b,i,source,L,H,stripe);
  const middle=i===b.roznavska83;
  const bays=middle?source.map(c=>{
    // Two upper rows and the top opening on 850/7 are weak in
    // the colour pass. Carry the established grid across those gaps.
    const inferred=b.i===3324&&[5,6,9].includes(c.row)||b.i===2530&&c.row===7||
      b.i===2313||b.i===2314&&c.row===9||b.i===2315&&c.row>=5;
    return {...c,skol60:true,panes:3,inferred,source:inferred?'repeat':'survey'};
  }):[];
  if(b.series.tower124)return rimavaTowerWall(b,i,bays,L,H,stripe);
  let paint=grey;
  if(b.i===3324){
    stripe(0,L,0,2.48,slate);
    stripe(0,L,2.48,5.87,wine);
    if(middle){
      stripe(0,L,11.44,22.64,wine);
      stripe(0,L,28.26,H,wine);
    }
  }else if(b.i===2530){
    stripe(0,L,0,2.16,b.series.basement);
    paint=[.477,.508,.604];
  }else if(b.i===3818){
    stripe(0,L,0,2.25,b.series.basement);
    paint=[.78,.451,.375];
  }else if(b.i===3326){
    stripe(0,L,0,2.36,b.series.basement);
    paint=chalk;
    for(let k=0;k<10;k++){
      const lo=k*2.817+2.42;
      stripe(0,L,lo,lo+1.12,k%2?chalk:[.837,.466,.26]);
      if(!(k%2))stripe(0,L,lo+1.12,lo+2.817,pink);
    }
  }else{
    paint=[.718,.699,.701];
    stripe(0,L,0,3.09,[.25,.236,.214]);
    if(i<=b.roznavska83)for(let k=0;k<5;k++){
      const y=3.09+5.598*k;
      stripe(0,middle?L*.31:L,y,y+2.8,ochre);
    }
  }
  return {paint,bays};
}

export function roznavskaCanopy83(b,u,base,box,trim,frame,iron){
  const [,,width,depth,head]=towers[b.i];
  const h=base+head;
  box(trim,u,h+.064,(depth-.056)/2,width,.128,depth+.056);
  box(frame,u,h+.152,(depth-.026)/2,width+.068,.048,depth+.086);
  box(iron,u+1.02,base+1.25,.058,.14,.29,.097);
}
