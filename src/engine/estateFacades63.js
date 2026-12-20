import {localFacade47} from './retail47.js';

// Long elevations opposite the staircase cores. The upper windows
// repeat even above the closed ground-floor service doors. The
// coloured, shallow offsets on this side are not the lift shafts.
// Each item gives the first centre in metres, spacing and the
// observed sequence of windows (w), loggias (l) and service bays (d).
const faces={
  918:{
    4:[1.93,3.54,'lw'],6:[1.56,0,'d'],8:[1.38,3.61,'wllw'],
    10:[1.54,0,'d'],12:[1.38,3.59,'wlw'],14:[1.59,0,'d'],
    16:[1.38,3.61,'wl'],18:[1.51,3.54,'lw'],20:[1.55,0,'d'],
    22:[1.37,3.61,'wlw'],24:[1.49,0,'d'],26:[1.36,3.57,'wl']
  },
  922:{
    26:[2.37,3.58,'lw'],31:[1.18,3.57,'wllw'],33:[2.01,0,'d'],
    35:[1.17,3.57,'wllw'],37:[1.49,0,'d'],39:[1.2,3.25,'wl'],
    41:[1.71,3.35,'lwdw'],43:[2.98,0,'l'],45:[1.72,3.07,'lwd'],
    // 922_48 shows a single triple window and a single stack of
    // loggias. The far right of the frame is beyond the gable.
    48:[1.99,3.60,'wl']
  }
};
const pearl=[.807,.789,.769],clay=[.56,.256,.172];
function bay(x,w,b,t,axis,row,extras){
  return {kind:'window',source:'survey',l:x-w/2,r:x+w/2,b,t,axis,row,
    balcony:false,deck:0,...extras};
}
export function rear63(b,i,source,L,stripe){
  const profile=faces[b.i]?.[i];
  if(!profile||b.c!=='cinziak'||!source.length||b.series?.floors!==(b.i===918?8:5))return;
  const [offset,step,seq]=profile;
  const {floors,pitch,sill,basement}=b.series,low=floors===5;
  const cut=sill-1.42,bays=[],paint=b.series.tint[i];
  stripe(0,L,0,cut,basement);
  for(let j=0;j<seq.length;j++){
    const x=offset+step*j,type=seq[j],door=type==='d',loggia=type==='l';
    if(door){
      // 922_45 has a short continuation on edge 46. Keep the final
      // window and door entirely on 45. Only the canopy overhangs.
      bays.push(bay(x,low?1.32:1.16,.36,2.52,-j-1,-1,{kind:'serviceDoor',door63:true}));
      if(low){
        const l=Math.max(0,x-1.72),r=Math.min(L,x+1.72);
        stripe(l,r,sill+pitch*1.63,sill+pitch*3.07,clay);
      }
    }else{
      for(const a of [-.79,0,.79])
        bays.push(bay(x+a,.46,low?1.32:1.37,low?2.54:2.55,-bays.length-1,-1,{cellar:true}));
    }
    for(let row=0;row<floors;row++){
      const y=sill+pitch*row;
      if(loggia){
        const span=Math.min(3.43,2*Math.min(x,L-x)-.12);
        bays.push(bay(x,2.16,y-.83,y+1.47,j,row,{balcony:true,deck:span-.12,
          deck56:'sides',top56:row===floors-1,pitch56:pitch}));
      }else{
        const width=Math.min(door&&i===45?1.78:2.07,2*Math.min(x,L-x)-.15);
        bays.push(bay(x,width,y,y+1.47,j,row,{triple59:width>=1.94}));
      }
    }
  }
  return {paint,bays};
}

const chestnut=[.319,.202,.169],red=[.428,.122,.092],edge=[.255,.233,.22];
export function serviceDoor63(b,i,c,builder,base,groundAt,box,trim,glass,iron){
  if(!c.door63)return false;
  const x=(c.l+c.r)/2,low=groundAt(x)-.025,high=c.t,w=c.r-c.l;
  const f=localFacade47(b,i,builder,base),brown=b.i===918;
  const color=brown?chestnut:red;
  f.box(c.l,c.r,low,high,-.14,.043,color);
  const post=brown?.49:.38;
  const centre=x-post*.5,y0=low+.54,y1=high-.19;
  box(glass,centre,(y0+y1)/2,.068,w-post-.075,y1-y0,.023);
  for(const s of [-1,1]){
    box(iron,x+s*(w-.045)/2,(low+high)*.5,.072,.045,high-low,.058);
    box(trim,centre+s*(w-post-.054)/2,(y0+y1)*.5,.09,.04,y1-y0,.042);
    box(trim,centre,s<0?y0:y1,.09,w-post,.045,.042);
  }
  box(iron,x,high-.036,.068,w,.072,.07);
  box(iron,c.r-post-.087,low+1.12,.132,.032,.24,.048);
  box(trim,x,low+.046,.11,w+.15,.092,.31);
  // Only the plain panel and louvres are resolved. Omit labels.
  if(brown){
    const u=c.r-post*.49;
    f.box(u-.203,u+.203,low+.83,low+1.923,.055,.091,pearl);
    for(let j=0;j<8;j++)box(iron,u,low+1.08+j*.09,.109,.297,.034,.02);
  }
  const span=brown?1.54:1.69,d=brown?1.2:i===33?1.75:1.3;
  const y=brown?3.14:3.03,l=x-span,r=x+span;
  f.box(l,r,y-.11,y+.02,.001,d,brown?edge:pearl);
  f.box(l-.03,r+.03,y-.12,y+.065,d-.03,d+.044,edge);
  return true;
}
