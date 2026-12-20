import {localFacade47} from './retail47.js';

// T. Vansovej 1750. SRF1 returns in the coordinate system of p[i].
// On the two shallow plan projections the front of the balustrade
// already follows the outside contour. Do not extend it again.
const south={
  45:[[2.19,5.81,9.43,13.04,16.66,20.28],[2,4]],
  47:[[2.17],[0]],
  49:[[1.18,4.57,8.07],[]],
  51:[[2.03],[0]],
  53:[Array.from({length:19},(_,j)=>1.38+3.606*j),[1,4,6,8,12,14,16]]
};
// The first residential row is the same across each stack. Above
// the small cellar lights the three-axis wings have wider centres.
const north={
  3:[[1.96,5.55,9.07],[1]],7:[[1.49]],11:[[3.10]],15:[[1.75,5.37,8.97],[1]],
  19:[[1.64]],24:[[2.14,5.78],[0]],29:[[1.91]],33:[[1.91]],
  37:[[1.62,5.26,8.85],[1]],43:[[.90,4.41]],55:[[3.53,7.11]]
};
// In each of these six surveyed sections only a narrow offset strip
// backs onto the staircase. The adjoining lift and all returns are solid.
// Colour sections 927_1 and 927_5 show low door panels under the
// stair glazing, aligned with the two MV SR street address points.
// The short canopy at the left of 927_11 is a separate ground opening.
const stairs={1:.81,5:1.22,13:1.44,17:1.06,26:.86,35:.92};
const doors={1:.81,5:1.22,11:.86};
const cream=[.815,.775,.742],shaft=[.655,.208,.126],band=[.887,.427,.141];
const lower=[.396,.247,.277],shade=[.455,.341,.284],deck=[.904,.461,.125];

export function prepareVansovej70(models){
  for(const b of models){
    if(b.i!==927||b.c!=='cinziak'||b.p.length!==56||b.series?.floors!==8)continue;
    const edges={...b.series.edges};
    for(const [key,[xs,balconies]] of Object.entries(south)){
      const windows=xs.map((x,j)=>[x,balconies.includes(j)?2.11:1.48]);
      edges[key]={windows,balconies};
      if(key!=='47'&&key!=='51')edges[key].surveyKey='927_'+key;
    }
    for(const [key,[xs,wide]] of Object.entries(north)){
      const windows=xs.map((x,j)=>[x,wide?.includes(j)?1.96:1.43]);
      edges[key]={windows,balconies:[],surveyKey:'927_'+key};
    }
    for(const [key,x] of Object.entries(stairs)){
      edges[key]={windows:[[x,1.08]],balconies:[],cellar:[]};
      if(doors[key])edges[key].surveyKey='927_'+key;
    }
    const entrances=Object.entries({...doors,...stairs}).map(([edge,x])=>({edge:Number(edge),x,confirmed:true}));
    // SRF1 shows raised landings at ~1.5 m, with exterior flights
    // descending to street level. Keep the narrow lights above the canopies.
    b.series={...b.series,edges,entrances,sill:4.27,basement:lower};
  }
}

function loggiaFront(i,source,L,stripe){
  const [xs,decks]=south[i],offset=i===47||i===51;
  const bays=[];
  for(const c of source){
    const x=(c.l+c.r)/2, w=Math.min(3.21,2*Math.min(x,L-x)-.16);
    if(c.cellar&&decks.some(j=>Math.abs(xs[j]-x)<.35)){
      bays.push({...c,l:x-w/2,r:x+w/2,b:.36,t:3.01,west64:true,niche64:true});
    }else if(c.cellar){
      bays.push({...c,l:x-.35,r:x+.35,b:2.08,t:2.80,skol60:true,panes:1});
    }else if(c.balcony){
      const y=3.19+2.8*c.row;
      bays.push({...c,l:x-w/2,r:x+w/2,b:y,t:y+2.60,deck:w+.05,recess:offset?1.49:1.21,
        west64:true,skol60:true,reach:offset?.12:.275,paint:shade,slabPaint:cream,panes:3,
        hood:c.row===7,panel:deck});
    }else bays.push({...c,skol60:true,panes:2});
  }
  stripe(0,L,5.20,5.72,band);
  return bays;
}

export function vansovej70(b,i,source,L,H,stripe){
  if(b.i!==927||b.c!=='cinziak'||b.p.length!==56||b.series?.floors!==8||!source.length)return;
  if(!north[i]&&!south[i]&&!stairs[i])return;
  stripe(0,L,0,3.02,lower);
  if(stairs[i]){
    const x=stairs[i];
    stripe(x-.62,x+.62,2.77,H-.50,[.477,.229,.181]);
    const bays=source.filter(c=>!c.cellar).map(c=>{
      const y=b.series.sill+2.80*c.row;
      return {...c,b:y,t:y+2.46,skol60:true,panes:1,transom:true,transomHeight:1.23};
    });
    return {paint:shaft,bays};
  }
  stripe(0,L,11.67,12.64,band);
  stripe(0,L,15.77,18.19,band);
  if([3,7,37,43,45,55].includes(i))stripe(0,L,20.04,H-.69,band);
  if(i===53)stripe(37.72,L,20.04,H-.69,band);
  if(south[i])return {paint:cream,bays:loggiaFront(i,source,L,stripe)};
  const bays=source.map(c=>{
    if(!c.cellar)return {...c,skol60:true,panes:2};
    const x=(c.l+c.r)/2;
    return {...c,l:x-.37,r:x+.37,b:2.04,t:2.79,skol60:true,panes:1};
  });
  return {paint:cream,bays};
}

export function renderVansovejDoor70(b,i,x,ground,builder){
  if(b.i!==927||b.c!=='cinziak'||Math.abs(x-(doors[i]??-10))>.01)return false;
  const f=localFacade47(b,i,builder,ground),white=[.844,.846,.836];
  if(i===11){
    f.box(x-.82,x+.82,2.50,2.72,.003,1.30,lower);
    f.box(x-.82,x+.82,2.40,2.59,1.29,1.35,[.355,.105,.093]);
  }
  for(const s of [-1,1])f.box(x+s*.50-.042,x+s*.50+.042,.005,2.18,.082,.141,white);
  f.box(x-.52,x+.52,2.10,2.18,.082,.141,white);
  f.box(x-.46,x+.46,.056,.80,.088,.117,white);
  return true;
}
