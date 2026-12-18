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

// The two outer screens on 4045_32 are visible over the left pair
// of infill panels in the registered colour section. Depth returns
// at rail height and in front of the glass line up within 10 cm.
// Keep ambiguous higher returns open, including those hidden by trees.
export function cukrovarskaDeck74(b,i,c,builder,base,box,trim){
  if(!slab(b)||i!==32||!c.balcony)return false;
  const f=localFacade47(b,i,builder,base),x=(c.l+c.r)/2;
  const y=c.b-.04,top=y+2.85-.15,left=x-1.73,right=x+1.73;
  const w=right-left,d=.97;
  box(trim,x,y-.075,d/2,w,.15,d);
  if(c.row===4)box(trim,x,top+.075,d/2,w,.15,d);
  for(const edge of [left+.05,right-.05])box(trim,edge,(y+top)/2,d/2,.10,top-y,d);
  const closed=c.axis===1&&(c.row===1||c.row===2);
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
