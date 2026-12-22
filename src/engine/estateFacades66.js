import {localFacade47} from './retail47.js';

// L. Svobodu 1741, dimensions in metres from p[edge]. Atlas sections
// on the long south front are coloured scans. Compare upper SRF1
// returns rather than estimating a uniform bay count from wall length.
// The first two and last two corners have local registration offsets.
const south={
  1:[[2.42,6.03,8.68],[2]],
  2:[[2.76,6.39,9.98],[1],[0]],
  4:[[1.86],[0]],
  6:[[1.37,4.96,8.56],[],[1]],
  8:[[1.75],[0]],
  10:[[1.20,4.80,8.41,12.01],[1],[3]],
  11:[Array.from({length:15},(_,j)=>1.68+3.60*j),[0,2,4,8,10,12],[6,11]]
};
// Photographs of the north side distinguish three types of opening.
// A landing starts between the plinth and the first residential sill.
// Only the confirmed stair faces in the building's blind mask are used.
const north={
  13:[[2.73,6.16]],19:[[2.02,5.60,9.11],[1]],23:[[1.79]],
  27:[[1.23]],31:[[.83,4.35,7.87],[1]],35:[[1.80]],
  37:[[1.73],[0]],39:[[1.93,5.66],[0]],43:[[1.94]],
  45:[[1.96],[0]],47:[[1.55]],51:[[.88,4.62,8.35],[1]],
  55:[[1.05,4.73],[1]]
};
const landing={21:1.88,33:1.41,41:1.75,49:1.12,53:1.2};
// The doors are visible in 25, 37 and 55. On 45 the canopy is
// clear but foliage covers most of the opening. Use its centre.
const porch={25:2.52,37:1.61,45:1.87,55:4.54};

export function prepareSvobodu66(models){
  for(const b of models){
    if(b.i!==929||b.c!=='cinziak'||b.p.length!==56||b.series?.floors!==8)continue;
    const edges={...b.series.edges};
    for(const [key,[xs,balconies,wide]] of Object.entries(south)){
      const windows=xs.map((x,j)=>[x,balconies.includes(j)?2.11:wide?.includes(j)?2.03:1.47]);
      edges[key]={windows,balconies};
      // Wall 4 has an SRF1 section but no corresponding atlas rectangle.
      if(key!=='4')edges[key].surveyKey='929_'+key;
    }
    for(const [key,[xs,wide]] of Object.entries(north)){
      const windows=xs.map((x,j)=>[x,wide?.includes(j)?2.05:1.46]);
      edges[key]={windows,balconies:[],surveyKey:'929_'+key};
    }
    for(const [key,x] of Object.entries(landing)){
      edges[key]={windows:[[x,1.08]],balconies:[],cellar:[],landing:true,surveyKey:'929_'+key};
    }
    const entrances=Object.entries(porch).map(([key,x])=>({
      edge:Number(key),x,confirmed:key!=='45'
    }));
    b.series={...b.series,sill:4.16,edges,entrances};
  }
}
const cream=[.736,.669,.57],rose=[.733,.455,.392],rust=[.552,.264,.226];
const shade=[.523,.305,.248],shell=[.794,.609,.543],pink=[.659,.346,.321];
function southFront(i,source,L,H,stripe){
  const [xs,decks,wide]=south[i],bays=[];
  const span=x=>Math.min(3.21,2*Math.min(x,L-x)-.15);
  for(const [j,x] of xs.entries()){
    if(decks.includes(j))stripe(x-1.79,x+1.79,3.06,H,rose);
    else if(wide?.includes(j))stripe(x-1.79,x+1.79,3.06,H,pink);
  }
  for(const c of source){
    const x=(c.l+c.r)/2,w=span(x);
    if(c.cellar){
      if(decks.some(j=>Math.abs(xs[j]-x)<.35)){
        const sw929={1:[8.68],4:[1.86],8:[1.75],11:[1.68,16.08,30.48,44.88]};
        if((sw929[i]||[]).some(u=>Math.abs(u-x)<.5))continue; // photo-verified recessed SW entrance door (929_11)
        bays.push({...c,l:x-w/2,r:x+w/2,b:.36,t:3.05,west64:true,niche64:true});
      }else{
        const width=Math.min(1.95,2*Math.min(x,L-x)-.28);
        bays.push({...c,l:x-width/2,r:x+width/2,b:1.37,t:2.41,skol60:true,panes:3});
      }
    }else if(c.balcony){
      // 4 and 8 already project ~1.8 m in plan. Keep their guard
      // close to that front instead of adding a second projection.
      const offset=i===4||i===8,y=3.22+2.8*c.row;
      bays.push({...c,l:x-w/2,r:x+w/2,b:y,t:y+2.61,deck:w+.05,recess:offset?1.48:1.09,
        west64:true,skol60:true,reach:offset?.12:.29,paint:shade,slabPaint:shell,panes:3,
        hood:c.row===7,panel:pink});
    }else bays.push({...c,skol60:true,panes:2});
  }
  return {paint:cream,bays};
}
function northFront(i,source,L,H,stripe,measured){
  const stair=measured?.landing??landing[i];
  if(stair){
    const bays=source.filter(c=>!c.cellar&&!(i===15&&c.row===0)).map(c=>{
      const y=1.96+2.8*c.row;
      return {...c,b:y,t:y+2.06,skol60:true,panes:1,transom:true,transomHeight:1.03};
    });
    return {paint:rose,bays};
  }
  const [xs,wide]=measured?[measured.windows.map(q=>q[0]),
    measured.windows.flatMap((q,j)=>q[1]>1.8?[j]:[])]:north[i];
  for(const j of wide??[])stripe(xs[j]-1.79,xs[j]+1.79,3.06,H,rose);
  const bays=source.map(c=>{
    if(!c.cellar)return {...c,skol60:true,panes:2};
    const x=(c.l+c.r)/2;
    const w=Math.min(wide?.some(j=>Math.abs(xs[j]-x)<.45)?2.05:1.5,2*Math.min(x,L-x)-.24);
    return {...c,l:x-w/2,r:x+w/2,b:1.88,t:2.81,skol60:true,panes:w>1.8?3:2};
  });
  return {paint:cream,bays};
}
export function svobodu66(b,i,source,L,H,stripe){
  if(b.i!==929||b.c!=='cinziak'||b.p.length!==56||b.series?.floors!==8||!source.length)return;
  const measured=b.svobodu153&&i>=13?b.series.edges[i]:null;
  if(!south[i]&&!north[i]&&!landing[i]&&!measured?.landing)return;
  stripe(0,L,0,3.06,rust);
  return south[i]?southFront(i,source,L,H,stripe):northFront(i,source,L,H,stripe,measured);
}

// The scanner places the front edge 1.5–1.7 m ahead of the plaster
// above each door. Keep the underlying door in the normal entry pool.
export function renderSvoboduCanopy66(b,i,x,ground,builder){
  if(b.i!==929||b.c!=='cinziak'||!porch[i]||(!b.svobodu153&&Math.abs(x-porch[i])>.01))return false;
  const f=localFacade47(b,i,builder,ground),half=i===25?1.77:1.54;
  const trim=[.812,.79,.751],edge=[.432,.395,.388];
  f.box(x-half,x+half,2.50,2.64,.002,1.59,rose);
  f.box(x-half-.025,x+half+.025,2.48,2.66,1.57,1.64,edge);
  for(const s of [-1,1]){
    const u=x+s*(half-.08);
    f.box(u-.065,u+.065,.005,2.51,.002,.22,pink);
    f.box(x+s*.49-.043,x+s*.49+.043,.016,2.19,.102,.151,trim);
  }
  f.box(x-.53,x+.53,2.12,2.19,.102,.151,trim);
  f.box(x-.45,x+.45,.062,1.02,.087,.116,trim);
  return true;
}
