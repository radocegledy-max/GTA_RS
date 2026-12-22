import {measuredSvobodu154} from './svobodu154.js';

// L. Svobodu 1751. Opening coordinates are measured from p[i].
// Rectified 930_6, _14, _18, _73 and _75 distinguish the wide
// centres over the canopies from the narrower flanking windows.
const north={
  2:[[2.14,5.75,9.37,12.85],[1,2]],6:[[2.11,5.74,9.38],[1]],
  10:[[1.98,5.52,9.08,12.22],[1,2]],14:[[1.94,5.45,8.98],[1]],
  18:[[2.16,5.76,9.39,12.72],[1,2]],22:[[2.95,6.51,9.44],[1]],
  26:[[3.48,6.94],[1]],67:[[3.22,6.63],[0]],71:[[2.11]],73:[[2.37],[0]],75:[[2.35]]
};
// The stair windows have two horizontal mullions. The independent
// SRF1 traces for all eight strips are checked against the unglazed
// returns. No openings are put in the lift shafts.
const landings={0:2.05,4:2.05,8:1.75,12:2.76,16:1.95,20:2.74,24:2.95,69:1.95};
const atlas=[0,2,4,6,8,10,12,14,16,18,24,63,67,69,71,73,75];
// On the south, the red bands alternate between eight projections
// and six flush stacks. Measure the axis on each section separately:
// cadastral corners are offset by up to a metre from the scans.
const south={
  28:[[1.76,5.39],[]],30:[[1.45,4.27],[0]],32:[[2.21,5.88],[],[0]],
  34:[[1.69],[0]],37:[[1.38,4.98,8.61,12.22],[2],[1]],
  39:[[1.59],[0]],42:[[1.67,5.33,8.96],[],[1]],44:[[1.64],[0]],
  47:[[1.62,5.23,8.89,12.52],[1,2]],49:[[1.89],[0]],
  51:[[1.02,4.60,8.19],[],[1]],53:[[2.24],[0]],
  56:[[1.87,5.47,9.07,12.67],[1,2]],58:[[1.73],[0]],
  61:[[1.18,4.79,8.39],[],[1]],63:[[1.55],[0]],65:[[1.22,4.81],[1]]
};
const split=[34,39,44,53,58],projected=[30,34,39,44,49,53,58,63];
const sand=[.804,.583,.398],red=[.546,.103,.119],base=[.395,.054,.078];
const shade=[.317,.086,.093],panel=[.731,.157,.179];
const isSlab=b=>b.i===930&&b.c==='cinziak'&&b.p?.length===77&&b.series?.floors===8;
function southGrid(i){
  const [xs,balconies,wide]=south[i];
  const windows=xs.map((x,j)=>[x,balconies.includes(j)?2.10:wide?.includes(j)?2.04:1.46]);
  return {windows,balconies};
}
export function prepareSvobodu72(models){
  for(const b of models){
    if(!isSlab(b))continue;
    const edges={...b.series.edges};
    for(const [key,[xs,wide]] of Object.entries(north)){
      const windows=xs.map((x,j)=>[x,wide?.includes(j)?2.04:1.47]);
      edges[key]={windows,balconies:[]};
    }
    for(const [key,x] of Object.entries(landings)){
      edges[key]={windows:[[x,1.30]],cellar:[],balconies:[],landing:true};
    }
    for(const key of Object.keys(south)){
      if(!split.includes(+key))edges[key]=southGrid(key);
    }
    for(const i of atlas)edges[i].surveyKey='930_'+i;
    // Keep the four checked portals and canopy geometry from 57.
    // Scan coordinates put the low windows at heights 2.2–3.1,
    // with an approach at about 1.2 and a sloping DEM.
    b.series={...b.series,edges,sill:3.78,basement:base,serviceBand:[1.24,2.15]};
  }
}

export function svoboduShell72(b){
  if(!isSlab(b)||b.split72)return b;
  return measuredSvobodu154(b)??svoboduAtlas72(b);
}

// Source facade IDs in the survey and atlas are in the cadastral frame.
// Retain it for projecting evidence and for incomplete models.
export function svoboduAtlas72(b){
  if(!isSlab(b)||b.split72)return b;
  const p=b.p.slice(),edges={...b.series.edges};
  for(const i of split){
    const [x,z]=p[i],[u,v]=p[i+1],[a,d]=p[i+2];
    const len=Math.hypot(a-x,d-z),tx=(a-x)/len,tz=(d-z)/len;
    if(len<3.26||len>4.56||Math.abs((u-x)*tz-(v-z)*tx)>.095)return b;
    p[i+1]=[a-.09*tx,d-.09*tz];
    edges[i]=southGrid(i);
    edges[i+1]={windows:[],cellar:[],balconies:[]};
  }
  return {...b,p,series:{...b.series,edges},split72:true};
}

export function svobodu72(b,i,source,L,H,stripe){
  if(!isSlab(b))return;
  if(landings[i]){
    const bays=source.map(c=>{
      const y=1.65+c.row*2.8;
      return {...c,b:y,t:y+2.10,skol60:true,panes:1,transom:true,transomHeight:.70,upperTransom:1.40};
    });
    return {paint:base,bays,cladding71:true};
  }
  if(!north[i]&&!south[i])return;
  if(split.includes(i)&&!b.split72)return;
  stripe(0,L,0,2.35,base);
  const ref=b.svobodu154&&south[i]?b.series.edges[i]:null;
  const [xs,decks]=ref?[ref.windows.map(q=>q[0]),ref.balconies]:south[i]??[[],[]];
  for(const j of decks)stripe(xs[j]-1.77,xs[j]+1.77,0,H,red);
  const bays=[];
  for(const c of source){
    const x=(c.l+c.r)/2,w=Math.min(3.20,2*Math.min(x,L-x)-.17);
    if(c.cellar){
      if(decks.some(j=>Math.abs(xs[j]-x)<.25)){
        if(projected.includes(i))continue; // photo-verified recessed SW entrance door sits here (bld_930.jpg)
        const width=Math.min(2.04,Math.min(x,L-x)*2-.34);
        bays.push({...c,l:x-width/2,r:x+width/2,skol60:true,panes:3});
      }else{
        const ref=b.series.edges[i].windows.find(([a])=>Math.abs(a-x)<.25);
        const width=Math.min(ref?.[1]??1.47,Math.min(x,L-x)*2-.34);
        bays.push({...c,l:x-width/2,r:x+width/2,skol60:true,panes:width>1.8?3:2});
      }
    }else if(c.balcony){
      const offset=projected.includes(i),y=2.70+2.8*c.row;
      bays.push({...c,l:x-w/2,r:x+w/2,b:y,t:y+2.60,deck:w+.055,reach:offset?.13:.27,
        recess:offset?1.50:1.19,panes:3,west64:true,skol60:true,paint:shade,
        panel,slabPaint:red,hood:c.row===7});
    }else bays.push({...c,skol60:true,panes:2});
  }
  return {paint:sand,bays,cladding71:true};
}
