import {localFacade47} from './retail47.js';

// Rybárska 1630 and 1634. These are closed doors at grade on the
// opposite face to the raised staircases. Keep primary circulation,
// landings and unglazed lift cores separate. Coordinates from p[edge].
const elevations={
  '916_1':{x:2.66,n:14,step:3.58,decks:[0,4,5,9,13],doors:[2,7,11]},
  '916_3':{x:2.61,n:2,step:3.58,decks:[0],doors:[]},
  // The footprint bends slightly at edge 4. The first door sits just
  // past this join and its shelter extends over the end of edge 3.
  '916_4':{x:.68,n:7,step:3.51,decks:[2,6],doors:[0,4]},
  '920_1':{x:2.79,n:14,step:3.58,decks:[0,4,5,9,13],doors:[2,7,11]}
};
const frame=[.275,.231,.213],pale=[.741,.733,.701],zinc=[.33,.353,.352];
function cell(x,w,b,t,axis,row,extras){
  return {kind:'window',source:'survey',l:x-w*.5,r:x+w*.5,b,t,axis,row,
    balcony:false,deck:0,...extras};
}
function lights(bays,x,lo,hi,L,paired){
  const offsets=paired?[-.894,.894]:[-.79,0,.79];
  for(const a of offsets){
    const u=x+a;
    if(u<.34||u>L-.34)continue;
    bays.push(cell(u,.462,lo,hi,-bays.length-1,-1,{cellar:true}));
  }
}
// Blank ends of the five-storey blocks. Distances are local to the
// indicated ring edge. Keep these out of the window and entrance grids.
export function rybarskaEnds(b,i,L,H,stripe,builder,base){
  if(b.c!=='cinziak'||b.series?.floors!==5)return false;
  const {basement}=b.series;
  if(b.i===922&&i===25&&L>15&&L<16){
    // Coloured SRF1 returns, tile -22_-1. The dark red horizontal
    // stroke crosses the left upright and ends inside the pale field.
    const apricot=[.759,.386,.216],wine=[.435,.099,.063];
    stripe(0,L,0,3.23,basement);
    stripe(5.27,11.50,6.91,13.55,apricot);
    stripe(6.32,10.64,7.99,12.51,b.series.tint[i]);
    stripe(4.44,8.48,9.65,10.90,wine);
    return true;
  }
  if(b.i===920&&(i===0||i===2)&&L>11&&L<12){
    // Both 920_0 and 920_2 are mint at grade. Registered vertical
    // profiles show the two higher transitions on each end as well.
    stripe(0,L,0,2.95,basement);
    stripe(0,L,8.55,14.18,[.548,.635,.673]);
    stripe(0,L,14.18,H,basement);
    return true;
  }
  if(b.i===916&&(i===0||i===5)&&L>12&&L<13){
    // 916_0 and 916_5. The narrow lavender band is visible on _5
    // only. The low projecting covers are not full-height doors.
    stripe(0,L,0,2.81,basement);
    if(i===5)stripe(0,L,2.81,4.12,[.455,.421,.523]);
    const f=localFacade47(b,i,builder,base),x=i===5?2.36:8.08;
    f.box(x-.67,x+.67,.86,1.94,-.01,.31,[.162,.125,.129]);
    f.box(x-.78,x+.78,1.94,2.055,-.01,.48,[.495,.521,.559]);
    return true;
  }
  return false;
}

export function rybarska62(b,i,source,L,H,stripe){
  if((b.i!==916&&b.i!==920)||b.c!=='cinziak'||b.series?.floors!==5||!source.length)return;
  const profile=elevations[b.i+'_'+i],stairs=b.i===920&&i===3;
  if(!profile&&!stairs)return;
  const {sill,pitch,basement}=b.series,cut=sill-1.42;
  const paint=b.series.tint[i],bays=[];
  stripe(0,L,0,cut,basement);
  if(stairs){
    // 920_3. The light shafts over the three stair flights have no
    // ground-level vents. All visible groups consist of three lights.
    for(const c of source){
      if(c.cellar)continue;
      const x=(c.l+c.r)/2,landing=b.series.entrances.some(d=>Math.abs(x-d.x)<.3);
      bays.push({...c,triple59:!landing&&c.r-c.l>2.0});
      if(!landing&&c.row===0)lights(bays,x,1.35,2.52,L,false);
    }
    return {paint,bays};
  }
  const taupe=b.i===916;
  for(let j=0;j<profile.n;j++){
    const x=profile.x+j*profile.step;
    const balcony=profile.decks.includes(j),door=profile.doors.includes(j);
    const w=door?(j===0?1.15:1.39):balcony?2.16:2.07;
    if(door){
      const size=j===0?1.08:taupe?1.37:1.19;
      bays.push(cell(x,size,.36,2.48,-1-j,-1,{kind:'serviceDoor',door62:true}));
    }else lights(bays,x,taupe?1.37:1.33,taupe?2.59:2.57,L,taupe);
    for(let row=0;row<5;row++){
      const y=sill+pitch*row;
      if(balcony){
        const width=Math.min(3.43,2*Math.min(x,L-x)-.12);
        bays.push(cell(x,w,y-.83,y+1.47,j,row,{balcony:true,deck:width-.12,
          deck56:'sides',top56:row===4,pitch56:pitch}));
      }else bays.push(cell(x,w,y,y+1.47,j,row,{triple59:!door}));
    }
  }
  return {paint,bays};
}

export function serviceDoor62(b,i,c,builder,base,groundAt,box,trim,glass,iron){
  if(!c.door62)return false;
  const x=(c.l+c.r)/2,w=c.r-c.l,taupe=b.i===916;
  const f=localFacade47(b,i,builder,base);
  const low=groundAt(x)-.025,high=c.t,h=high-low;
  // Closed rear door. The opaque lower panel continues down in front
  // of the plinth. The dark gap above the lintel is the transom.
  f.box(c.l,c.r,low,high,-.14,.033,taupe?frame:pale);
  const panel=taupe?.61:.51;
  const gateWidth=taupe?w*.53:w*.66;
  const centre=taupe?x-(w-gateWidth)*.37:x;
  box(glass,centre,low+panel+(h-panel-.24)/2,.05,gateWidth-.08,h-panel-.24,.026);
  for(const side of [-1,1]){
    box(trim,centre+side*(gateWidth-.041)/2,(low+high)/2,.077,.043,h,.045);
    box(trim,centre,low+panel+(h-panel-.22)*(side+1)/2,.077,gateWidth,.047,.045);
    box(iron,x+side*(w-.056)/2,(low+high)/2,.077,.056,h,.071);
  }
  box(iron,x,high-.04,.075,w,.08,.096);
  box(iron,centre+gateWidth*.5-.087,low+1.08,.136,.03,.24,.051);
  box(trim,x,low+.046,.11,w+.15,.092,.31);
  // 916_1 and 916_4 have much deeper roof projections than 920_1.
  // Some outside corners are obscured by trees. Use the same span
  // as the readable porch on this building.
  const extent=taupe?1.65:1.33,d=taupe?2.83:1.09;
  const y=taupe?2.57:2.80,top=taupe?3.72:2.94;
  const left=x-extent,right=x+extent;
  f.box(left,right,y-.067,y+.047,.002,d,taupe?frame:pale);
  if(taupe){
    const n=f.n,rise=top-y,length=Math.hypot(d,rise);
    const normal=[n[0]*rise/length,d/length,n[2]*rise/length];
    builder.addQuad('roofBitumen',f.p(left,y,d),f.p(right,y,d),f.p(right,top,0),f.p(left,top,0),
      [0,0],[1,0],[1,1],[0,1],normal);
    for(const side of [-1,1]){
      const u=x+side*extent;
      const a=f.p(u,y,0),v=f.p(u,y,d),w=f.p(u,top,0);
      builder.addTri('plasterClean',a,side<0?v:w,side<0?w:v,[0,0],[1,0],[0,1],
        [side*f.a,0,side*f.c],frame);
    }
  }
  f.box(left-.042,right+.042,y-.081,y+.073,d-.035,d+.044,zinc);
  return true;
}
