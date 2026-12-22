import {prepareSvobodu90,porchPaint90} from './svobodu90.js';
import {prepareSvobodu91} from './svobodu91.js';
import {roofBox} from './rimava.js';
import shell from '../data/bodona.json' with {type:'json'};

// SRF1 elevations in the game datum, not relative to the local pavement.
// The uppermost returns are small plant rooms, above the eight inhabited floors.
// The three-section block is on Tomášová C 833/70. The other two retain
// their separate footprints, IDs and heights on L. Svobodu.
const plans = {
  5783: {rim:27.02,cap:29.25,sill:2.28,wall:[.844,.681,.399],accent:[.765,.777,.747],
    loggia:[.527,.641,.479]},
  5872: {rim:27.23,cap:29.47,sill:2.06,wall:[.706,.730,.754],accent:[.266,.620,.373],
    loggia:[.177,.517,.312]},
  5724: {rim:26.78,cap:28.07,sill:1.75,wall:[.523,.571,.632],accent:[.603,.689,.269],
    loggia:[.515,.614,.177]},
};

function restore(b,raw,dem) {
  // All three measured BU parts already link to this parcel. Use their
  // union rather than the offset parcel boundary or three overlapping boxes.
  const p = shell.p.map(pair=>pair.slice());
  const y = p.map(([x,z])=>dem.heightAt(x,z));
  b.p=p;
  b.f=p.map((_,j)=>[1,3,5].includes(j)?2:0);
  b.y0=Math.min(...y);
  b.yg=y.reduce((s,t)=>s+t,0)/p.length;
  if(raw?.[shell.id]) raw[shell.id].p=p;
}

function section(b,edge,profile) {
  const {series,p}=b;
  const [x,z]=p[edge], [u,v]=p[(edge+1)%p.length];
  const length=Math.hypot(u-x,v-z);
  const primary=b.i===shell.id;
  const front=x>u;
  const windows=[], balconies=[];
  series.tint[edge]=profile.wall;
  series.edges[edge]={windows,balconies};
  if(length<30)return; // blank end walls and offsets at the joins

  // The repeated section is 18.0 m along the forest block. The two
  // shorter buildings have a different 4/5/4 bay spacing between cores.
  // Align each pattern to the measured corners, including the small offsets
  // between the three building parts. One bay is about 3.60 m.
  const n=primary?10:18, step=length/n;
  const cores=primary?[2,7]:[2,6,11,15];
  const stacks=primary?[0,4,5,9]:[0,4,8,9,13,17];
  for(let j=0;j<n;j++){
    const centre=(j+.5)*step;
    if(front && cores.includes(j)){
      // The entrance is in the blank band beneath the roof housing.
      const dx=(u-x)/length,dz=(v-z)/length;
      series.entrances.push({edge,x:centre,confirmed:true});
      // 1680/17–20 only has unambiguous high returns over the two
      // outer stairs. Keep the two unmeasured inner positions clear.
      if(b.i!==5724 || j===2 || j===15){
        // Shared roof geometry is emitted by renderRimava.
        const antenna=primary && edge===1 && j===2;
        const inset=antenna?3.24:3.99;
        series.rooms.push({x:x+centre*dx+inset*dz,z:z+centre*dz-inset*dx,
          dx,dz,w:4.08,d:antenna?4.26:3.72,rise:profile.cap-profile.rim});
      }
      continue;
    }
    const deck=!front && stacks.includes(j);
    if(deck)balconies.push(windows.length);
    windows.push([centre,deck?2.45:2.12]);
  }
}

export function prepareBodona(models,raw,dem) {
  for(const b of models){
    const profile=plans[b.i];
    if(!profile)continue;
    if(b.i===shell.id)restore(b,raw,dem);
    b.c='cinziak';
    b.w='svCinziak';
    b.rf={m:'flat'};
    const base=b.yg+.14;
    b.h=profile.rim-base-.42;
    b.estimate={source:'scan',h:b.h};
    b.series={family:'L. Svobodu',floors:8,pitch:2.8,sill:profile.sill-base+2.8,
      basement:profile.accent.map(c=>c*.64),
      edges:{},tint:{},loggia:profile.loggia,entrances:[],rooms:[]};
    for(let i=0;i<b.p.length;i++)section(b,i,profile);
    if(b.i===5872)prepareSvobodu90(b);
    if(b.i===5724||b.i===5783)prepareSvobodu91(b);
    // All three L. Svobodu / Bodona 8-storey twin slabs (#5783 orange, #5872 & #5724 green)
    // share the exact same T06B parapet margin (+0.93 m above the 8th-floor window top,
    // placing the 8th-floor balcony hoods 0.13 m below the roof lip with no oversized blank attic).
    if(b.i===5872||b.i===5724){
      const topWin=b.series.sill+7*b.series.pitch+1.45;
      b.h=Number((topWin+0.93).toFixed(2));
      b.estimate={source:'scan',h:b.h};
      for(const r of b.series.rooms)r.rise=1.29;
    }
  }
}

// Two narrow clusters over the north-east housing extend to absolute Y
// 34.31 and 34.97 m. Locations follow SRF1 returns in the frame of edge 1.
// Approximate the fittings as two tiers of vertical aerial panels.
function aerials(b,builder,cap) {
  const [x,z]=b.p[1], {dx,dz}=b.series.rooms[0];
  for(const [u,inset,height,radius] of [[9.13,1.36,5.06,.47],[8.79,3.04,5.72,.60]]){
    const mount={x:x+u*dx+inset*dz,z:z+u*dz-inset*dx,dx,dz};
    const metal='anthraciteMetal';
    roofBox(builder,mount,0,0,cap-.04,cap+.14,.45,.45,metal);
    roofBox(builder,mount,0,0,cap+.10,cap+height,.145,.145,metal);
    for(let i=0;i<3;i++){
      const angle=Math.PI*(2*i/3+.5);
      const c=Math.cos(angle),s=Math.sin(angle);
      const arm={...mount,dx:dx*c+dz*s,dz:dz*c-dx*s};
      for(const [a,d] of [[.72,2.38],[2.91,height-.12]]){
        const y=cap+(a+d)/2;
        roofBox(builder,arm,radius/2,0,y-.06,y+.06,radius,.10,metal);
        roofBox(builder,arm,radius,0,cap+a,cap+d,.16,.28,'plasterClean',[.66,.68,.71]);
      }
    }
  }
}

// Narrow painted risers above the measured entrances. The original structural
// wall stays intact, including below this shallow trim and between sections.
export function renderBodona(b,builder,base,entries=[]) {
  const profile=plans[b.i];
  if(!profile || !b.series?.entrances || b.h<4.2)return;
  if(b.series.svobodu90)return porchPaint90(b,builder,base,entries);
  if(b.i===shell.id)aerials(b,builder,base+b.h+.42+profile.cap-profile.rim);
  if(b.series.svobodu91)return;
  for(const {edge,x:centre} of b.series.entrances){
    const [x,z]=b.p[edge],[u,v]=b.p[(edge+1)%b.p.length];
    const len=Math.hypot(u-x,v-z),dx=(u-x)/len,dz=(v-z)/len;
    const at=(offset,h,d)=>[x+dx*(centre+offset)-d*dz,base+h,z+dz*(centre+offset)+d*dx];
    const low=3.12,high=b.h-.12,half=1.42;
    const quad=(a,c,d,e,n)=>builder.addQuad('plasterClean',a,c,d,e,
      [0,0],[.71,0],[.71,(high-low)/4],[0,(high-low)/4],n,profile.accent);
    quad(at(-half,low,.06),at(half,low,.06),at(half,high,.06),at(-half,high,.06),[-dz,0,dx]);
    for(const sign of [-1,1]){
      const k=sign*half;
      quad(at(k,low,0),at(k,low,.06),at(k,high,.06),at(k,high,0),[dx*sign,0,dz*sign]);
    }
    for(const h of [low,high]){
      quad(at(-half,h,0),at(half,h,0),at(half,h,.06),at(-half,h,.06),[0,h===low?-1:1,0]);
    }
  }
}
