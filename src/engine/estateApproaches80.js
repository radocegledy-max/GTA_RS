import {localFacade47} from './retail47.js';

// P. Dobšinského 1527 and 1529. The two high flights are on edge 3.
// Both SRF1 colour elevations show a second pair of low doors under
// broad flat canopies on edge 1. Keep the high flights first.
const slab=b=>(b.i===2358||b.i===2361)&&b.p?.length===4&&b.c==='cinziak';
const low=1;
export function courtyardDoors80(b,street){
  if(!slab(b))return street;
  const start=b.i===2358?9.16:9.13;
  return [...street,...[start,start+18].map(x=>({edge:low,x,confirmed:true,court80:true}))];
}
export function courtyardSide80(b,i){
  return slab(b)&&i===low&&b.series?.entrances?.some(d=>d.court80);
}
const pink=[.809,.541,.463],ochre=[.755,.535,.26];
const cream=[.811,.793,.736],grey=[.556,.604,.642],pale=[.765,.743,.597];
const baseGrey=[.345,.382,.406],brick=[.592,.396,.303];
const steel=[.31,.29,.26],slate=[.258,.254,.26],sand=[.695,.546,.295];
const light=[.799,.794,.743],black=[.058,.064,.071];
export function dobsinskeho80(b,i,cells,L,H,stripe){
  if(!slab(b)||!courtyardSide80(b,1)||!cells.length||i!==1&&i!==3)return;
  const lightGrey=b.i===2358,back=i===1;
  const first=b.series.sill-.91,pitch=b.series.pitch;
  const focus=lightGrey?pink:ochre;
  const bays=[];
  // The ten module positions are already registered. Keep the upper
  // centres; the two stairs on 2358_3 and 2361_3 have four short
  // lights at the half landings, not full apartment windows.
  for(const c of cells){
    if(c.cellar)continue;
    const u=(c.l+c.r)/2,entry=c.axis%5===2;
    if(entry){
      if(c.row===1){
        if(!back&&lightGrey){
          stripe(u-1.8,u+1.8,first,H,cream);
        }else if(back){
          stripe(u-1.8,u+(lightGrey?5.4:1.8),first+pitch,first+4*pitch,focus);
        }
      }
      if(!back){
        if(!c.row)continue;
        const y=5.45+(c.row-1)*pitch;
        bays.push({...c,l:u-1.06,r:u+1.06,b:y,t:y+.80,skol60:true,panes:2,landing80:true});
        continue;
      }
    }else if(c.row===0){
      const offset=back?0:.03;
      for(let j=0;j<3;j++){
        const x=u+offset+.88*(j-1);
        const inferred=!back&&lightGrey&&c.axis===9;
        bays.push({axis:-(1+3*c.axis+j),row:-1,l:x-.229,r:x+.229,b:1.43,t:2.49,
          kind:'window',cellar:true,source:inferred?'repeat':'survey',inferred,
          skol60:true,panes:1,deck:0,balcony:false});
      }
    }
    const partial=back&&lightGrey&&((c.row===1&&c.axis===1)||(c.row===2&&(c.axis===2||c.axis===3)));
    const blind=back&&lightGrey&&c.row===2&&(c.axis===6||c.axis===7);
    if(c.balcony){
      bays.push({...c,deck:3.47,deck80:true});
    }else bays.push({...c,skol60:true,panes:3,...(partial||blind?{shutter80:blind?'dark':'white'}:{})});
  }
  if(!back){
    if(lightGrey){
      stripe(15.56,22.72,first+pitch,first+3*pitch,pink);
      stripe(1.11,4.71,first+pitch,first+3*pitch,pink);
      stripe(33.54,37.14,first+pitch,first+3*pitch,pink);
    }else for(const x of [1.14,11.94,29.94])stripe(x,x+(x===11.94?14.4:7.2),first+pitch,first+3*pitch,ochre);
  }
  stripe(0,L,0,first-.11,lightGrey?baseGrey:brick);
  if(back)for(const d of b.series.entrances.filter(d=>d.court80))
    stripe(d.x-1.88,d.x+1.88,0,first-.11,lightGrey?baseGrey:ochre);
  return {paint:lightGrey?grey:back?pale:cream,bays};
}

export function dobsinskehoDeck80(b,i,c,builder,base,box,trim){
  if(!c.deck80||!slab(b))return false;
  const f=localFacade47(b,i,builder,base),x=(c.l+c.r)/2;
  const y=c.b-.04,w=c.deck,l=x-w/2,r=x+w/2;
  const deep=b.i===2361;
  const d=deep?1.68:.93,t=y+b.series.pitch-.14;
  const fill=deep?light:grey;
  box(trim,x,y-.07,d/2,w,.14,d);
  if(c.row===4)box(trim,x,t+.07,d/2,w,.14,d);
  for(const a of [l+.06,r-.06])box(trim,a,(t+y)/2,d/2,.12,t-y,d);
  f.face(l,r,y-.14,y,d+.004,deep?ochre:sand);
  for(const a of [l+.12,x])f.box(a+.024,a+w/2-.143,y+.106,y+.956,d-.07,d-.033,fill);
  for(const a of [l+.12,x,r-.12])f.box(a-.022,a+.022,y+.056,y+1.056,d-.087,d-.006,steel);
  for(const h of [y+.065,y+.986])f.box(l+.096,r-.096,h,h+.052,d-.085,d,slate);
  return true;
}
export function dobsinskehoBlind80(b,i,c,builder,base){
  if(!slab(b)||!c.shutter80)return;
  const f=localFacade47(b,i,builder,base),dark=c.shutter80==='dark';
  const low=c.b+(c.axis===1||dark?.073:.24);
  f.box(c.l-.019,c.r+.019,low,c.t-.01,.015,.065,dark?black:light);
  for(let y=low+.106;y<c.t-.02;y+=.107)
    f.face(c.l,c.r,y,y+.009,.069,dark?slate:grey);
}

// Only 2358 has an abrupt step (70 cm to 54 cm in the local section).
// On 2361 use the pavement datum. In both sets the return to the left
// of each door is deeper than the right. Render it as a short handrail.
export function dobsinskehoEntry80(b,i,u,ground,box,trim,frame,iron,grid){
  if(!courtyardSide80(b,i)||!b.series.entrances.some(d=>d.edge===i&&Math.abs(d.x-u)<.01))return;
  const wide=b.i===2358,L=Math.hypot(...b.p[1].map((p,j)=>p-b.p[2][j]));
  const [x,z]=b.p[i],tx=(b.p[2][0]-x)/L,tz=(b.p[2][1]-z)/L;
  const at=(s,d)=>[x+tx*(u+s)-tz*d,z+tz*(u+s)+tx*d];
  const depth=wide?1.47:u<18?.93:1.34;
  const base=wide?ground(...at(0,depth))+.16:ground(...at(0,0));
  const bottom=Math.min(ground(...at(-1.26,depth)),ground(...at(-1.26,0)),
    ground(...at(1.26,depth)),ground(...at(1.26,0)),base)-.14;
  if(wide)box(trim,u,(bottom+base)/2,(depth-.025)/2,2.52,base-bottom,depth+.025);
  const ledge=wide?1.43:1.39;
  box(trim,u,base+2.42,ledge/2,4.12,.15,ledge);
  box(frame,u,base+2.516,ledge/2,4.18,.053,ledge+.078);
  box(iron,u,base+2.433,ledge+.018,4.17,.094,.035);
  const half=wide?.826:.539;
  for(const dir of [-1,1])box(trim,u+dir*half,base+1.10,.145,.072,2.18,.029);
  if(wide)box(trim,u,base+1.10,.145,.07,2.18,.029);
  box(trim,u,base+.425,.102,2*half-.03,.769,.022);
  for(const y of [.054,.832,2.15])box(trim,u,base+y,.145,2*half,.064,.029);
  for(const d of [.23,depth-.08])
    box(iron,u-1.177,(base+1.05+bottom)/2,d,.066,base+1.05-bottom,.066);
  box(iron,u-1.177,base+1.068,depth/2,.066,.059,depth);
  const left=wide?-1.26:-1.22,right=wide?1.26:-1.135;
  grid.addPolygon([at(left,-.01),at(left,depth),at(right,depth),at(right,-.01)]);
  return {base,width:2*half};
}
