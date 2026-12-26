import {localFacade47} from './retail47.js';

// Two different finishes beside L. Svobodu 1670. Measurements are from
// registered colour points in SRF1, local h = Y - b.yg - .14. Nominal
// colours and partly obscured repeats are reconstructions from the scan.
const lime=[.521,.724,.139],slate=[.414,.470,.566],silver=[.665,.699,.764];
const plinth=[.268,.294,.343],darkLime=[.302,.442,.096],steel=[.441,.507,.594];
const cream=[.865,.704,.403],salmon=[.852,.403,.266],mint=[.368,.664,.466];
const cool=[.561,.634,.795],white79=[.79,.80,.83],amber=[.717,.498,.164],jade=[.235,.506,.349];

export function prepareSvobodu91(b){
  if(b.series?.floors!==8)return;
  // A common 2.80 m pitch, but each building has its own vertical datum.
  // Never move the terrain or the six aerial/plant housings to fit the grid.
  if(b.i===5724&&b.p?.length===4&&b.series.entrances?.length===4)
    Object.assign(b.series,{svobodu91:true,sill:3.92,serviceBand:[1.05,2.22],basement:plinth});
  if(b.i===5783&&b.p?.length===12&&b.series.entrances?.length===6)
    Object.assign(b.series,{svobodu91:true,sill:4.68,serviceBand:[1.91,2.98],basement:plinth});
}

function limeBlock(i,L,H,stripe){
  stripe(0,L,0,2.92,plinth);
  if(i===1||i===3){
    // Both ends read left-high/right-low in the *oriented* wall frames.
    // Lower right on edge 1 has a void below 4.6 m. Use its opposite end.
    stripe(2.72,5.55,11.02,H,lime);
    stripe(5.55,8.39,3.01,18.55,lime);
    return i===1?silver:slate;
  }
  const w=L/18;
  if(i===2){
    // Alternating lime blocks between paired lights, never extra glazing
    // over a door. The accent is paint, not a projecting riser.
    for(let n=0;n<8;n++){
      const y=3.92+2.8*n;
      for(const j of n%2?[1,4,9,14,17]:[5,8,10,13])
        stripe(j*w-.78,j*w+.78,y-.03,y+1.49,lime);
    }
    return slate;
  }
  for(const j of [2,6,11,15]){
    const x=(j+.5)*w,y=(j===6||j===11)?11.38:8.58;
    for(const dir of [-1,1]){
      const mid=x+dir*1.78;
      stripe(mid-.55,mid+.55,y-4.49,y-3.05,lime);
      stripe(mid-.55,mid+.55,y-.22,y+12.36,lime);
      if(j===2||j===15)stripe(mid-.55,mid+.55,23.72,25.13,lime);
    }
    for(const dy of [0,5.6,11.2])stripe(x-2.31,x+2.31,y+dy,y+dy+.95,lime);
  }
  return slate;
}

function tricolour(i,L,H,stripe){
  stripe(0,L,0,3.42,plinth);
  if(i===0||i===6){
    // Separate fits for the near and far end. The motif has an orange
    // vertical below a green vertical and a blue overlap, not a window.
    const [a,b,c,d,low,mid,high,top]=i===0?
      [4.32,6.45,8.34,10.18,6.56,12.46,19.90,23.05]:
      [1.28,3.08,5.13,7.24,5.87,11.22,19.42,22.94];
    stripe(0,L,top,H,salmon);
    stripe(i===0?a:b,i===0?c:d,low,high,salmon);
    stripe(i===0?b:a,i===0?d:c,mid,top,mint);
    stripe(b,c,mid,high,cool);
    return cream;
  }
  if(L<30)return cream;
  const w=L/10;
  if(i<=5){
    stripe(0,L,23.28,H,salmon);
    stripe(4*w,6*w,12.02,23.28,salmon);
    for(const j of [1,8])stripe((j+.2)*w,(j+.8)*w,8.97,20.47,mint);
    for(const j of [2,7])stripe((j+.1)*w,(j+.9)*w,4.52,H,cool);
  }else{
    for(const j of [2,7]){
      stripe(j*w,(j+1)*w,0,3.82,salmon);
      stripe(j*w,(j+1)*w,11.82,H,salmon);
    }
    // v79: on the street photo of this side the whole top floor is orange.
    stripe(0,L,24.49,H,salmon);
  }
  return cream;
}

export function svobodu91(b,i,bays,L,H,stripe){
  if(!b.series?.svobodu91||H<25.5)return;
  const green=b.i===5724;
  const paint=(green?limeBlock:tricolour)(i,L,H,stripe);
  // The six red recesses occupy the *whole* service course in
  // columns 2 and 7. A cellar window must not protrude through a door.
  const source=green&&i===0
    ? bays.filter(c=>!c.cellar||![2,6,11,15].includes(Math.floor(18*(c.l+c.r)*.5/L)))
    : !green&&[7,9,11].includes(i)
      ? bays.filter(c=>!c.cellar||![2,7].includes(Math.floor(5*(c.l+c.r)/L)))
      : bays;
  const cells=source.map(c=>{
    if(!c.balcony)return {...c,skol60:true,panes:c.cellar?2:3};
    const x=(c.l+c.r)/2,deck=Math.min(3.46,2*x-.08,2*(L-x)-.08);
    // SRF1 shows offsets of 1.10 and 1.03 m beyond the plaster line.
    // On the three linked slabs, rails on adjacent stacks are out of
    // phase. Extend the visible repeat where individual panels are hidden.
    const alternate=(c.axis===0||c.axis===5)===(c.row%2===1);
    // v79: the same photo shows white rails on edges 7, 9 and 11.
    const panel=green?steel:b.halls79&&i>6?white79:alternate?jade:amber;
    return {...c,skol60:true,panes:3,deck,reach:green?1.13:1.07,
      slabPaint:green?darkLime:silver,panel,hood:c.row===7,transom:true,transomHeight:.80};
  });
  return {paint,bays:cells};
}

// Registered SRF1 returns in the merged BU ring, *not* atlas edge IDs.
// High-density returns on the two red cheeks bound a 3.6 m recess.
// The darker portion is consistently to the left of the centre.
// There are two overlapping ground returns. Use the local surface for
// the threshold until photographs resolve individual steps and fittings.
const rearPanel156=[.267,.118,.123];
export function rearSvobodu156(b,builder,dem,grid){
  const base=b.yg+.14;
  for(const i of [7,9,11]){
    const f=localFacade47(b,i,builder,base);
    for(const ratio of [.25,.75]){
      const x=ratio*f.L,reach=1.23;
      const ground=dem.surfaceAt(...f.at(x,reach))-base;
      for(const [l,r] of [[x-1.80,x-1.59],[x+1.59,x+1.80]]){
        f.box(l,r,ground-.27,3.34,-.03,reach,salmon);
        grid?.addPolygon([f.at(l,0),f.at(l,reach),f.at(r,reach),f.at(r,0)]);
      }
      f.box(x-1.80,x+1.80,3.34,3.57,-.03,reach,salmon);
      f.face(x-1.59,x+1.59,ground-.27,3.34,.012,salmon);
      f.face(x-1.09,x-.05,ground,ground+2.17,.029,rearPanel156);
    }
  }
}
