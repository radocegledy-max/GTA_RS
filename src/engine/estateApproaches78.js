// B. Bartóka 1057/5, 7, 9. Two registered photos (2542_2, 2542_12)
// and SRF1. All offsets are in metres from p[edge]. Three lights below
// each bay, including the ones below the recessed loggias. Do not copy
// the loggias or the service lights to the unobserved rear elevation.
const front={
  2:[[1.68,5.25,8.85,12.41],[1,2]],
  7:[[1.63,5.19,8.81,12.38],[1,2]],
  12:[[1.72,5.32],[1]],
  16:[[2.61,6.17],[0]]
};
const blush=[.648,.399,.364],ivory=[.849,.828,.785],lime=[.693,.735,.435];
const isBartok=b=>b.i===2542&&b.c==='cinziak'&&b.p?.length===18;
export function prepareBartok78(models){
  for(const b of models){
    if(!isBartok(b)||!b.series?.edges?.[2]||b.h<17.5)continue;
    const edges={...b.series.edges};
    for(const [i,[xs,balconies]] of Object.entries(front)){
      const windows=xs.map((x,j)=>[x,balconies.includes(j)?2.23:2.13]);
      const cellar=xs.flatMap(x=>[x-.9,x,Math.min(x+.9,i==='16'?6.98:Infinity)]);
      edges[i]={...edges[i],windows,balconies,cellar};
    }
    const length=i=>Math.hypot(...b.p[i].map((p,j)=>p-b.p[i+1][j]));
    const split=(edge,x)=>({edge,x,span:length(edge)+length(edge+1),confirmed:true});
    const entrances=[{edge:0,x:2.48,confirmed:true},split(4,2.38),split(9,2.36)];
    const tint={...b.series.tint};
    for(const i of [0,4,5,9,10])tint[i]=ivory;
    b.series={...b.series,edges,entrances,tint,floors:5,pitch:2.81,sill:4.03,
      basement:blush,serviceBand:[1.38,2.40],bartok78:true};
  }
}

export function paintBartok78(b,i,source,L,H,stripe){
  if(!isBartok(b)||!b.series?.bartok78||!front[i])return;
  for(const c of source)if(c.row===0&&c.balcony)stripe(c.l-.26,c.r+.26,2.97,H,lime);
  stripe(0,L,0,2.97,blush);
  const bays=source.map(c=>{
    if(c.balcony)return c;
    // The tree on 2542_2 leaves just one and two recessed points
    // respectively. Retain the repeating module, mark the inference.
    const inferred=c.cellar&&i===2&&(c.axis===-8||c.axis===-10);
    if(inferred)return {...c,source:'repeat',inferred:true,skol60:true,panes:1};
    return {...c,skol60:true,panes:c.cellar?1:3};
  });
  return {paint:ivory,bays};
}

// The light door leaf is recessed ~1.2 m from the leading edge of each
// blank projection. The scan records only 22 cm of rise, in two 11 cm
// increments. The lower tread projects outside the cadastral footprint.
export function bartokThreshold78(b,e,u,cells,terrain,length){
  if(!isBartok(b)||!b.series?.bartok78||cells.length||e.party||
      !b.series.entrances.some(d=>d.edge===e.i&&Math.abs(d.x-u)<.01))return;
  const [x,z]=b.p[e.i],{tx,tz}=e;
  const at=(du,v)=>terrain(x+tx*(u+du)-tz*v,z+tz*(u+du)+tx*v);
  const half=Math.min(1.38,u-.16,length-u-.16);
  if(half<.85)return;
  const back=-1.24,lip=.08,run=.37,foot=lip+run;
  const ground=at(0,foot),base=ground+.22;
  const bottom=Math.min(ground,at(0,0),at(-half,foot),at(half,foot),at(-half,lip),at(half,lip))-.18;
  return {base,ground,count:2,step:.11,run,half,back,lip,foot,bottom,
    split:length>e.len,opening:[u-half-.06,u+half+.06,base+2.58],low78:true};
}
