import {localFacade47} from './retail47.js';

const hatvani=[9.67,27.81,45.80,63.95,81.97,100];
const ochre=[.805,.315,.095], sand=[.85,.674,.412], buff=[.9,.813,.606];
const slate=[.193,.229,.274], lime=[.205,.461,.068], silver=[.56,.618,.685];

// I. Hatvaniho 1602/1–11. The six stairwell centrelines in 2201_21
// agree with the roof rooms. SRF1 shows the individual treads clearly
// on the last three approaches. Reuse the same module on the partly
// occluded ones. The narrow lights below the balcony stacks of _5,
// _15 and _27 ventilate a basement. They are not another flat.
export function prepareEstateFacades56(models){
  for(const b of models){
    if(b.i!==2201||b.c!=='cinziak'||b.p?.length!==31||!b.series?.edges?.[5])continue;
    const edges={...b.series.edges};
    const windows=hatvani.flatMap(x=>[-2,-1,0,1,2].map(j=>[x+j*3.6,j?2.16:1.55]));
    edges[21]={windows,balconies:[],entryAxes:[2,7,12,17,22,27],
      cellar:windows.filter((_,k)=>k%5!==2).map(([x])=>x)};
    for(const i of [1,5,10,15,23,27]){
      const L=Math.hypot(...b.p[i].map((v,j)=>v-b.p[i+1][j]));
      const n=i===23?4:7;
      edges[i]={...edges[i],cellar:Array.from({length:n},(_,k)=>L/2+(k-(n-1)/2)*1.82)};
    }
    b.series={...b.series,edges,floors:5,pitch:2.83,sill:4.16,basement:ochre,
      entrances:hatvani.map(x=>({edge:21,x,confirmed:true}))};
  }
}

// Only replace measured stacks. A first-row sill is present even when
// the generic balcony rule suppresses its deck near the terrain.
const insetWalls={2356:[0],2363:[0],2542:[2,7,12,16],2381:[3,7,12,16,21],2384:[11,16,20,24,29]};
const openRails={3333:[0,5,9],2202:[0,2]};
const covered={4045:[1,5,13,18,22,26,36],4885:[2,7,11,15],2201:[1,5,10,15,23,27]};
export function shapeEstateFacades56(b,i,info,bays){
  if(!b.series||b.c!=='cinziak')return bays;
  // Malohontská 1545/1546, registered SRF1 strips 2381_3, _12, _16
  // and 2384_20, _29. The back is 1.35–1.55 m BEHIND the plaster.
  if(insetWalls[b.i]?.includes(i)||b.dobs88&&b.series.edges[i]?.start88!=null){
    const axes=new Set(bays.filter(c=>c.balcony).map(c=>c.axis));
    return bays.map(c=>{
      if(!axes.has(c.axis)||c.row<0)return c;
      const x=(c.l+c.r)/2,s=info.sill+info.pitch*c.row;
      return {...c,l:x-1.54,r:x+1.54,b:s-.85,t:s+1.86,balcony:true,deck:3.08,detail56:'inset'};
    });
  }
  // 4885_9 and _13 face the open, orange-backed recess over each gate.
  // Leave the door and stair geometry at ground level alone.
  if(b.i===4885&&(i===9||i===13))return bays.map(c=>{
    if(!c.balcony)return c;
    const x=(c.l+c.r)/2;
    return {...c,l:x-1.12,r:x+1.12,t:c.b+2.42,detail56:'core'};
  });
  const rail=openRails[b.i]?.includes(i),side=covered[b.i]?.includes(i);
  if(!rail&&!side&&b.i!==2201)return bays;
  return bays.map(c=>{
    if(b.i===2201){
      if(c.cellar)return {...c,b:1.68,t:2.45};
      if(i===21&&c.row>0&&c.axis%5===2)return {...c,b:c.b-1.4,t:c.t-1.4};
    }
    if(!c.balcony||!rail&&!side)return c;
    return {...c,deck56:rail?'rail':'sides',pitch56:info.pitch,top56:c.row===info.floors-1};
  });
}

export function paintEstateFacades56(b,i,bays,L,H,stripe,end){
  if(b.i!==2201||!b.series?.basement)return;
  if(i===20)end(0,.94,.411,.792,sand);
  if(i===22){
    end(0,.26,.41,.81,ochre);
    end(.26,.73,.41,.66,[.58,.613,.675]);
    end(.53,1,.6,1,ochre);
  }
  if(i===21)for(const x of hatvani)stripe(x-1.42,x+1.42,0,4.32,ochre);
  for(const c of bays)if(c.balcony&&c.row===0)stripe(c.l-.49,c.r+.49,2.98,H,sand);
  stripe(0,L,0,2.98,ochre);
  return {paint:buff,bays};
}

function steelRail(box,iron,x,y,z,w){
  box(iron,x,y+1.04,z,w,.05,.05);
  box(iron,x,y+.10,z,w,.035,.038);
  const n=Math.ceil(w/.145);
  for(let k=0;k<=n;k++)box(iron,x+(w-.04)*(k/n-.5),y+.57,z,.023,.94,.026);
}
function panelRail(f,box,iron,x,y,z,w,color){
  for(const a of [x-w/2,x])f.box(a+.035,a+w/2-.035,y+.09,y+.91,z-.018,z+.018,color);
  for(const s of [-1,0,1])box(iron,x+s*(w/2-.022),y+.52,z,.041,1.04,.042);
  box(iron,x,y+1.04,z,w,.047,.055);
}

export function renderEstateBay56(b,i,c,builder,base,box,trim,iron,glass){
  if(!c.detail56)return false;
  const f=localFacade47(b,i,builder,base);
  const {l,r,b:y,t}=c,x=(l+r)/2,w=r-l;
  const core=c.detail56==='core',d=core?-1.48:-1.38;
  const render=c.paint86??(b.series?.bartok78?[.693,.735,.435]:core&&c.row<(b.approach73?3:4)?ochre:buff);
  f.face(l,r,y,t,d,render);
  f.side(l,y,t,d,0,1,render);
  f.side(r,y,t,0,d,-1,render);
  f.slab(l,r,y,0,d,[0,1,0],slate);
  f.slab(l,r,t,d,0,[0,-1,0],buff);
  if(core){
    steelRail(box,iron,x,y,-.09,w-.06);
    return true;
  }
  // The pane split behind the railing is approximate. Keep the rear
  // plaster continuous so that an oblique view never sees through it.
  function pane(u,v,s,e,z){
    const W=v-u,H=e-s;
    box(glass,(u+v)/2,(s+e)/2,z,W,H,.023);
    for(const sign of [-1,1]){
      box(trim,(u+v+sign*(W-.05))/2,(s+e)/2,z+.025,.05,H,.056);
      box(trim,(u+v)/2,(s+e+sign*(H-.05))/2,z+.025,W-.1,.05,.056);
    }
  }
  pane(l+.22,l+1.06,y+.05,y+2.28,d+.041);
  pane(l+1.06,r-.22,y+.85,y+2.28,d+.041);
  if(b.series?.bartok78){
    const closed=i===12&&c.row===1;
    const red=i===2&&c.axis===1&&c.row===0;
    f.box(l+.014,r-.014,y+.01,y+.986,-.14,-.03,render);
    box(iron,x,y+1.013,-.089,w-.023,.046,.048);
    if(closed)for(let k=0;k<3;k++)pane(l+k*w/3,l+(k+1)*w/3,y+1.036,t,-.09);
    if(red)f.box(l+.03,r-.03,y+1.04,t-.03,-.12,-.081,[.448,.153,.143]);
    return true;
  }
  panelRail(f,box,iron,x,y,-.087,w-.045,c.panel86??(b.i===2381?silver:[.7,.703,.63]));
  // Enclosed loggias clearly legible on 2381_16 and 2384_29.
  if(c.enclosed86||b.i===2381&&i===16&&(c.axis===1&&c.row===2||c.axis===2&&c.row===0)
    ||b.i===2384&&i===29&&c.row===2){
    for(let k=0;k<3;k++)pane(l+k*w/3,l+(k+1)*w/3,y+1.063,t,-.09);
  }
  return true;
}

// The projected decks keep their original door cuts. Use instance pools
// for the vertical bars and side shutters. The steel rails on 3333_0,
// _5, _9 and 2202_0/_2 leave the lower glazing visible from the street.
export function renderEstateDeck56(b,i,c,builder,base,box,trim,iron){
  if(!c.deck56)return false;
  const x=(c.l+c.r)/2,y=c.b-.04,open=c.deck56==='rail';
  const w=c.deck+(open ? .24 : .12),d=open ? (b.i===2202 ? .72 : .89) : .96;
  box(trim,x,y-.075,d*.5,w,.15,d);
  if(open){
    steelRail(box,iron,x,y,d-.036,w-.08);
    for(const s of [-1,1]){
      const u=x+s*(w/2-.055);
      for(const h of [.10,1.04])box(iron,u,y+h,d/2,.045,.045,d-.03);
      for(let j=1;j<=5;j++)box(iron,u,y+.57,(d-.036)*j/6,.026,.94,.026);
    }
    return true;
  }
  const pitch=c.top56?Math.min(c.pitch56,b.h-y-.04):c.pitch56;
  for(const s of [-1,1])box(trim,x+s*(w/2-.064),y+(pitch-.15)/2,d/2,.128,pitch-.15,d);
  if(c.top56)box(trim,x,y+pitch-.075,d/2,w,.15,d);
  const f=localFacade47(b,i,builder,base);
  panelRail(f,box,iron,x,y,d-.048,w-.264,b.i===4045?lime:b.i===2201?sand:silver);
  return true;
}
