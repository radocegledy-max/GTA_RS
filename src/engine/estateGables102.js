// Západ. Distances from p[i], vertical positions relative to the local
// street datum. The three recessed strips belong to the gables, away
// from the projecting lift cores on the long sides.
const lights={
  856:{26:[7.72,1.37,4.10]},
  927:{44:[5.08,1.46,3.83],54:[8.29,1.46,3.83]}
};
export function prepareGables102(models){
  for(const b of models){
    const axes=lights[b.i];
    if(!axes||b.c!=='cinziak'||b.series?.floors!==8)continue;
    if(b.p.length!==(b.i===927?56:64))continue;
    const edges={...b.series.edges};
    for(const [i,[x,w,sill]] of Object.entries(axes)){
      edges[i]={windows:[[x,w]],balconies:[],cellar:[],gableSill:sill};
    }
    b.series={...b.series,edges};
  }
}
const ivory=[.815,.775,.742],red=[.655,.208,.126],orange=[.887,.427,.141];
export function gable102(b,i,source,L,H,stripe){
  if(b.c!=='cinziak')return;
  if(b.i===857&&i===11&&b.series?.floors===6&&L>14&&L<14.5&&!source.length){
    // Colour changes only, no recess at the pale fields. The lowest
    // stripe is on the service level below six dwelling floors.
    stripe(0,L,0,2.77,b.series.basement);
    for(let j=0;j<7;j++){
      const y=1.68+2.80*j;
      stripe(4.93,7.83,y,y+1.08,[.747,.677,.636]);
    }
    return {paint:b.series.tint[i],bays:source};
  }
  const sill=b.series?.edges?.[i]?.gableSill;
  if(!sill||!source.length)return;
  // 927_44 has eight distinct depth troughs. On 927_54 the window
  // axis and floor rhythm are readable but the returns overlap in
  // height, so transfer only the sill and opening height from _44.
  const bays=source.map(c=>{
    const y=sill+2.8*c.row;
    return {...c,b:y,t:y+1.43,skol60:true,panes:2};
  });
  if(b.i===856){
    stripe(0,L,0,2.51,[.425,.383,.371]);
    stripe(0,L,2.51,17.04,[.79,.477,.27]);
    return {paint:[.82,.732,.678],bays};
  }
  stripe(0,L,0,3.53,b.series.basement);
  const mark=(a,c,y,h,rgb)=>i===44?stripe(a,c,y,h,rgb):stripe(L-c,L-a,y,h,rgb);
  mark(0,L,5.92,6.54,orange);
  mark(0,7.75,11.86,12.88,orange);
  mark(0,6.28,15.77,18.19,orange);
  mark(0,3.76,18.19,H-.82,orange);
  mark(8.38,L,15.77,18.19,red);
  mark(7.91,L,20.04,H-.82,red);
  stripe(0,L,H-.82,H,[.36,.083,.061]);
  return {paint:ivory,bays};
}
