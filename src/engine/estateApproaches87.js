import {localFacade47} from './retail47.js';

// Hostinského 1793. The lower cut of the SRF1 pass shows three
// sheltered entrances between pairs of projecting loggias. The
// continuous slab is also the canopy. Only the end photograph is
// registered independently. Retain the original gables and roofs.
const red=[.45,.186,.158],base=[.352,.288,.278],plum=[.313,.196,.163];
const leaf=[.428,.627,.153],iron=[.242,.233,.226];
const enabled=b=>b.i===2378&&b.c==='cinziak'&&b.p?.length===25&&b.series?.host87;

export function prepareHostinskeho87(b,series){
  if(b.p?.length!==25)return;
  series.host87=true;
  series.entrances=[[3,9.23],[4,.82],[4,15.04]].map(([edge,x])=>({edge,x,confirmed:true}));
}
export function frontage87(b,i,bays,L,stripe){
  if(!enabled(b))return bays;
  stripe(0,L,0,2.93,red);
  stripe(0,L,0,.98,base);
  return bays.map(c=>{
    const x=(c.l+c.r)/2;
    if(c.cellar){
      const near=bays.find(q=>q.row===0&&Math.abs(q.l+q.r-2*x)<.01);
      const short=near?.balcony;
      const w=short?1.54:2.08;
      const inferred=i===3&&x>11&&x<18||i===4&&x>7&&x<22;
      return {...c,b:short?1.91:1.75,t:2.63,l:x-w/2,r:x+w/2,
        skol60:true,panes:short?2:3,inferred,source:inferred?'repeat':'survey'};
    }
    if(!c.balcony)return {...c,skol60:true,panes:3};
    return {...c,pier87:true,deck:3.34};
  });
}
function frame(b,i,u){
  const [a,t]=b.p[i],[r,s]=b.p[i+1],L=Math.hypot(r-a,s-t);
  const tx=(r-a)/L,tz=(s-t)/L;
  return (x,d)=>[a+tx*(u+x)-tz*d,t+tz*(u+x)+tx*d];
}
function solid(grid,at,l,r,d){
  grid.addPolygon([at(l,-.03),at(l,d),at(r,d),at(r,-.03)]);
}
export function loggia87(b,i,c,builder,yStreet,ground,grid,box,trim){
  if(!enabled(b)||!c.pier87)return false;
  const f=localFacade47(b,i,builder,yStreet);
  const x=(c.l+c.r)/2,y=c.b-.04,top=Math.min(y+b.series.pitch-.14,b.h-.10);
  const at=frame(b,i,x),w=c.deck,d=1.49,l=x-w/2,r=x+w/2;
  box(trim,x,y-.07,d/2,w,.14,d);
  if(c.row===5)box(trim,x,top+.068,d/2,w,.135,d);
  for(const a of [l,r-.139]){
    f.box(a,a+.139,y,top,-.012,d,plum);
    if(c.row===0){
      const bottom=Math.min(ground(...at(a-x,0)),ground(...at(a-x,d)))-.15;
      f.box(a,a+.139,bottom,y-.14,-.024,d,red);
      solid(grid,at,a-x,a+.139-x,d);
    }
  }
  f.face(l,r,y-.14,y,d+.001,plum);
  for(const a of [l+.139,x])f.box(a+.027,a+w/2-.166,y+.089,y+.944,d-.099,d-.041,leaf);
  for(const a of [l+.161,x,r-.161])f.box(a-.022,a+.022,y+.032,y+1.049,d-.112,d-.014,iron);
  for(const h of [y+.031,y+.97])f.box(l+.14,r-.14,h,h+.047,d-.103,d-.016,iron);
  return true;
}

export function approach87(b,i,u,ground,box,trim,framePool,grid){
  const at=frame(b,i,u),last=i===4&&u>10;
  // The 34 entrance is next to a near-collinear cadastral joint.
  // Keep the entire threshold on one local frame, as on 32 and 36.
  const ledge=last?2.16:i===3?2.49:2.37,run=last?.48:.55,foot=ledge+run;
  const half=1.52,level=ground(...at(0,foot))+.32;
  const bottom=Math.min(ground(...at(-half,foot)),ground(...at(half,foot)),
    ground(...at(0,0)),level-.32)-.13;
  for(const [a,d,h] of [[-.037,ledge,level],[ledge,foot,level-.16]]){
    box(trim,u,(bottom+h)/2,(a+d)/2,2*half,h-bottom,d-a);
    box(framePool,u,h-.027,d+.005,2*half,.028,.013);
  }
  solid(grid,at,-half,half,foot+.012);
  const joint=Math.hypot(...b.p[4].map((x,k)=>x-b.p[3][k]));
  const left=i===3?5.75:last?11.75:20.15-joint;
  const right=i===3?12.95:last?18.95:4.55;
  const width=right-left-3.34,centre=(left+right)/2;
  box(trim,centre,3.00,.734,width+.03,.137,1.51);
  box(framePool,centre,3.06,1.49,width,.082,.043);
  // The left entrance also has a pale narrower panel below the canopy.
  if(i===3)box(trim,u-.963,level+.648,.062,.61,1.14,.085);
  for(const x of [u-.554,u+.554])box(trim,x,level+1.1,.15,.062,2.17,.029);
  box(trim,u,level+.408,.108,1.042,.737,.027);
  for(const h of [.058,.781,2.14])box(trim,u,level+h,.146,1.12,.071,.036);
  return level;
}
