import {localFacade47} from './retail47.js';

// The 2354_1 print and 2379_3 show two entrances on the loggia side.
// On 2380_2 both doorways, canopies and changes in grade are present
// in SRF1. Opposite them the long flights lead up to the stair core.
// The returns of the short vestibules stop below the landing windows.
const fronts={2354:1,2379:3,2380:2};
const entry=(edge,x,low85=false)=>({edge,x,confirmed:true,low85});
export function pair85(b,series){
  const front=fronts[b.i];
  if(front==null||b.p?.length!==(b.i===2354?5:4)||series.floors!==5)return;
  const high=b.i===2354?series.entrances.slice(0,2):
    b.i===2379?[entry(1,9.60),entry(1,27.60)]:[entry(0,10.28),entry(0,28.28)];
  const first=b.i===2354?9.13:b.i===2379?9.62:9.65;
  for(const d of high){
    const ref=series.edges[d.edge];
    ref.entryAxes=ref.windows.flatMap(([x],j)=>high.some(q=>q.edge===d.edge&&Math.abs(q.x-x)<.05)?[j]:[]);
  }
  series.entrances=[...high,entry(front,first,true),entry(front,first+18,true)];
  series.paired85=true;
}

export function profile85(b,e){
  if(!b.series?.paired85)return;
  const d=b.series.entrances.find(d=>d.edge===e.i);
  if(!d)return;
  if(d.low85)return b.i===2354?undefined:[.64,3.32,1.04,0,0,.32];
  if(b.i===2354)return [1.44,2.9,1.09,0,0,.31];
  // Front faces are about 1.38 and 1.16 m from the adjacent
  // plaster. On 1717 the second porch is partly hidden by trees.
  return b.i===2379?[1.76,3.32,1.05,0,1.38]:[1.61,3.37,1.27,0,1.16];
}

const orange=[.89,.32,.107],green=[.47,.74,.2],grey=[.548,.583,.618];
const cream=[.839,.799,.69],ochre=[.788,.694,.413],rail=[.243,.245,.224];
const sky=[.258,.291,.335];
export function openings85(b,i,source,L,stripe){
  const front=fronts[b.i]===i,first=b.i===2354;
  if(!b.series.entrances.some(d=>d.edge===i)){
    // Both gable photos of 2354 have a solid base.
    return first?source.filter(c=>!c.cellar):source;
  }
  const bays=[];
  for(const c of source){
    if(c.cellar||c.kind==='entrance')continue;
    const u=(c.l+c.r)/2;
    const d=b.series.entrances.find(q=>q.edge===i&&Math.abs(q.x-u)<.48);
    if(!front&&d){
      if(!c.row)continue;
      const y=b.series.sill+1.33+(c.row-1)*b.series.pitch;
      const inferred=b.i===2380||b.i===2379&&u>18;
      bays.push({...c,l:u-1.06,r:u+1.06,b:y,t:y+.80,skol60:true,panes:2,
        landing85:true,inferred,source:inferred?'repeat':'survey'});
      continue;
    }
    if(!d&&c.row===0){
      const pair=first&&front&&[4,5].includes(c.axis);
      const offsets=pair?[-.866,.866]:[-.866,0,.866];
      for(const [j,v] of offsets.entries()){
        const x=u+v;
        const inferred=b.i===2380||b.i===2379&&!front&&u>11||first&&front&&u<3;
        const y=b.i===2379?1.66:1.43;
        bays.push({axis:-(1+3*c.axis+j),row:-1,l:x-.229,r:x+.229,b:y,t:y+1.06,
          source:inferred?'repeat':'survey',inferred,kind:'window',cellar:true,skol60:true,
          panes:1,deck:0,balcony:false});
      }
    }
    if(c.balcony){
      const w=Math.min(3.47,2*u-.12,2*(L-u)-.12);
      bays.push({...c,deck:w,deck85:true});
    }else bays.push({...c,skol60:true,panes:3});
  }
  if(b.i===2379&&front){
    stripe(0,L,0,3.27,[.741,.516,.482]);
    for(const d of b.series.entrances.filter(q=>q.low85))stripe(d.x-1.86,d.x+1.86,0,3.27,ochre);
  }
  return bays;
}

export function deck85(b,i,c,builder,base,box,trim){
  if(!c.deck85||fronts[b.i]!==i)return false;
  const f=localFacade47(b,i,builder,base),x=(c.l+c.r)/2;
  const y=c.b-.04,w=c.deck,l=x-w/2,r=x+w/2;
  const d=b.i===2354?.94:b.i===2379?1.11:.91,t=y+b.series.pitch-.14;
  const color=b.i===2354?orange:b.i===2379?cream:green;
  const fill=b.i===2354?grey:b.i===2379?cream:sky;
  box(trim,x,y-.07,d/2,w,.14,d);
  if(c.row===4)box(trim,x,t+.07,d/2,w,.14,d);
  for(const a of [l+.06,r-.06])box(trim,a,(t+y)/2,d/2,.12,t-y,d);
  f.face(l,r,y-.14,y,d+.004,color);
  for(const a of [l+.12,x])f.box(a+.024,a+w/2-.143,y+.106,y+.956,d-.07,d-.033,fill);
  for(const a of [l+.12,x,r-.12])f.box(a-.022,a+.022,y+.056,y+1.056,d-.087,d-.006,rail);
  for(const h of [y+.065,y+.986])f.box(l+.096,r-.096,h,h+.052,d-.085,d,rail);
  return true;
}

export function vestibule85(b,i,u,s,builder,base){
  const f=localFacade47(b,i,builder,base);
  f.box(u-s.half,u+s.half,s.bottom,s.base+2.439,-.03,s.back,b.i===2379?cream:grey);
}

// Only the short entrances of 2354 have a single 16 cm change in
// the last metre. Use local terrain at the toe, even on a slope.
export function threshold85(b,u,ground,box,trim,frame,grid){
  const [x,z]=b.p[1],[a,t]=b.p[2],L=Math.hypot(a-x,t-z);
  const tx=(a-x)/L,tz=(t-z)/L,at=(s,d)=>[x+tx*(u+s)-tz*d,z+tz*(u+s)+tx*d];
  const depth=1.18,half=1.37,base=ground(...at(0,depth))+.16;
  const low=Math.min(base-.16,ground(...at(0,0)),ground(...at(-half,depth)),ground(...at(half,depth)))-.15;
  box(trim,u,(low+base)/2,(depth-.041)/2,2*half,base-low,depth+.041);
  box(trim,u,base+2.485,.671,4.13,.14,1.44);
  box(frame,u,base+2.58,.673,4.17,.055,1.484);
  box(trim,u,base+.436,.102,.909,.746,.019);
  grid.addPolygon([at(-half,-.01),at(-half,depth),at(half,depth),at(half,-.01)]);
  return base;
}
