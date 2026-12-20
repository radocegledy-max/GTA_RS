import {localFacade47} from './retail47.js';

// Cukrovarská 1604. On the courtyard side SRF1 shows seven smaller
// green portals opposite the taller street flights. The middle three
// landings have a rise of 64 cm. The two survey passes on the lower
// approaches differ by one height bin. Use the local pavement.
const runs={3:.32,15:.64,20:.64,24:.64,30:.33,34:.33,38:.45};
const slab=b=>b.i===4045&&b.c==='cinziak'&&b.p?.length===39;
const length=([x,z],[a,d])=>Math.hypot(a-x,d-z);
function approaches(b){
  const p=b.p,doors=[];
  for(const key of Object.keys(runs)){
    const i=+key,k=i===15?16:i,end=(k+1)%p.length;
    const [x,z]=p[i],[a,d]=p[(i+1)%p.length],w=length(p[i],p[(i+1)%p.length]);
    const tx=(a-x)/w,tz=(d-z)/w;
    const width=w+(i===k?0:length(p[k],p[end]));
    const depth=([u,v])=>(u-x)*tz-(v-z)*tx;
    const back=Math.min(depth(p[i-1]),depth(p[(end+1)%p.length]))-.073;
    if(width<3.68||width>4.22||back<.46||back>.81)return [];
    const entry={edge:i,x:width/2,confirmed:true,setback74:back};
    if(k!==i)entry.span=width;
    doors.push(entry);
  }
  return doors;
}
export function courtyardDoors74(b,street){
  if(!slab(b))return street;
  return [...street,...(b.courtyard74??approaches(b))];
}
export function courtyardProfile74(b,e){
  if(!slab(b)||!runs[e.i])return;
  const door=b.series?.entrances?.find(d=>d.edge===e.i);
  if(!door?.setback74)return;
  return [runs[e.i],2.65,1.07,b.courtyard74?0:door.setback74,0,.32];
}
export function courtyardShell74(b){
  if(!slab(b)||b.courtyard74||b.series?.floors!==5)return b;
  const doors=approaches(b);
  if(doors.length!==7||b.series.entrances?.length!==14)return b;
  const p=b.p.slice(),edges={...b.series.edges};
  for(const {edge:i,x:u,setback74:back} of doors){
    const [x,z]=p[i],[a,d]=p[(i+1)%p.length],w=length(p[i],p[(i+1)%p.length]);
    const tx=(a-x)/w,tz=(d-z)/w;
    const at=t=>[x+tz*back+tx*t,z-tx*back+tz*t];
    p[i]=at(0);
    if(i===15)p[16]=at(2*u-.095);
    p[(i+(i===15?2:1))%p.length]=at(2*u);
    edges[i]={windows:[],cellar:[],balconies:[]};
  }
  return {...b,p,series:{...b.series,edges},courtyard74:doors};
}

const paint=[.771,.775,.743],green=[.21,.545,.089],mint=[.614,.776,.395];
const frame=[.404,.135,.087],white=[.853,.846,.802];
export function courtyardWall74(b,i,L,stripe){
  if(!b.courtyard74||!runs[i])return;
  const {x}=b.courtyard74.find(d=>d.edge===i);
  stripe(0,L,0,2.60,[.317,.352,.419]);
  stripe(x-1.6,x+1.6,0,3.21,green);
  const bays=[];
  // Five regular residential rows above each approach. The painted
  // strips recur on alternate levels between the window heads.
  for(let row=0;row<5;row++){
    const low=4.08+row*2.85;
    if(row===1||row===3)stripe(0,L,low-1.19,low-.18,mint);
    bays.push({axis:0,l:x-1.07,r:x+1.07,b:low,t:low+1.48,row,
      kind:'window',source:'survey',skol60:true,panes:3,deck:0,balcony:false});
  }
  return {paint,bays};
}

// Edge, first plinth light, horizontal module, count, sill and balcony
// centres. 4045_5 shows the light infill in front of a green wall. The
// coloured returns on the other seven faces separate the two planes.
// On 26 only the two left recesses are resolved below the foliage.
const sections={
  1: [.47,1.79,8,2.34,[4.90,8.50]],
  5: [.92,1.77,4,2.34,[5.37]],
  13:[1.60,1.80,4,2.26,[2.32]],
  18:[.99,1.77,8,2.23,[5.42,9.02]],
  22:[1.06,1.76,8,2.21,[5.57,9.17]],
  26:[1.54,1.61,2,2.19,[5.84]],
  32:[.79,1.77,8,2.34,[5.18,8.83]],
  36:[.95,1.79,8,2.34,[5.32,9.05]]
};

export function courtyardSection74(b,i,source,L,stripe){
  if(!slab(b)||!sections[i]||b.series?.floors!==5)return;
  const [first,step,n,low,axes]=sections[i];
  const stacks=source.filter(c=>c.balcony&&c.row===1).map(c=>c.axis);
  if(stacks.length!==axes.length||first+(n-1)*step+.33>L||axes.at(-1)+1.73>L)return;
  stripe(0,L,0,low+.76,[.317,.352,.419]);
  for(const x of axes)stripe(x-1.73,x+1.73,3.21,b.h,green);
  const bays=source.filter(c=>!c.cellar).map(c=>{
    if(c.balcony){
      const x=axes[stacks.indexOf(c.axis)],w=(c.r-c.l)/2;
      return {...c,l:x-w,r:x+w,deck:3.34,court138:true};
    }
    // Light horizontal panels below rows two and four on the wings.
    if(c.row===1||c.row===3)stripe(c.l-.06,c.r+.06,c.b-1.18,c.b-.19,mint);
    return {...c,skol60:true,panes:3};
  });
  for(let k=0;k<n;k++){
    const x=first+k*step;
    bays.push({axis:-1-k,row:-1,cellar:true,l:x-.29,r:x+.29,b:low,t:low+.55,
      kind:'window',source:'survey',skol60:true,panes:1,deck:0,balcony:false});
  }
  return {paint,bays};
}

// The two outer screens on 4045_32 are visible over the left pair
// of infill panels in the registered colour section. Depth returns
// at rail height and in front of the glass line up within 10 cm.
// Keep ambiguous higher returns open, including those hidden by trees.
export function cukrovarskaDeck74(b,i,c,builder,base,box,trim){
  if(!slab(b)||!sections[i]||!c.balcony||(i!==32&&!c.court138))return false;
  const f=localFacade47(b,i,builder,base),x=(c.l+c.r)/2;
  const y=c.b-.04,top=y+2.85-.15,left=x-1.73,right=x+1.73;
  const w=right-left,d=.97;
  box(trim,x,y-.075,d/2,w,.15,d);
  if(c.row===4)box(trim,x,top+.075,d/2,w,.15,d);
  for(const edge of [left+.05,right-.05])box(trim,edge,(y+top)/2,d/2,.10,top-y,d);
  const closed=i===32&&c.axis===1&&(c.row===1||c.row===2);
  const metal=closed?white:frame;
  for(const u of [left+.11,x,right-.11])f.box(u-.03,u+.03,y+.05,y+1.02,d-.085,d,metal);
  for(const h of [y+.065,y+1.01])f.box(left+.09,right-.09,h,h+.055,d-.085,d,metal);
  for(const a of [left+.14,x+.03])f.box(a,a+w/2-.17,y+.125,y+.996,d-.062,d-.022,white);
  if(closed){
    const l=left+.09,r=right-.09,s=y+1.065;
    f.face(l,r,s,top,d-.055,white,'winGlassModern');
    for(let k=0;k<=4;k++){
      const u=l+(r-l)*k/4;
      box(trim,u,(top+s)/2,d-.015,.055,top-s,.065);
    }
    for(const level of [s+.024,top-.024])box(trim,x,level,d-.017,r-l,.048,.067);
  }
  return true;
}
