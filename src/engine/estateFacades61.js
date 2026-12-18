// Družstevná. Only the upper windows have cantilevered slabs. The
// three-storey wing and four-storey wing meet at a different datum.
// Measured from the first point of the original edge, even after the
// renderer separates a corner block into its two surveyWings.
const dark=[.199,.162,.151],olive=[.48,.455,.299],porcelain=[.722,.703,.657];
const palette={
  2481:[[.82,.555,.516],[.716,.278,.303],[.766,.426,.388]],
  2488:[[.78,.759,.47],[.677,.118,.15],[.715,.196,.181]],
  2483:[[.755,.762,.74],[.219,.505,.172],porcelain],
  2484:[[.842,.574,.426],[.719,.28,.132],porcelain],
  2486:[[.86,.735,.631],[.619,.245,.178],porcelain],
  2487:[[.78,.624,.437],[.476,.352,.187],olive]
};
// x coordinates of every axis, first sill, level of the lowest deck,
// axes of projecting balconies, height of basement lights if visible.
const sections={
  '2481_12':[[3.21,7.03,10.94,14.74],2.65,7.43,[0],.93],
  '2481_16':[[1.65,5.50,9.34,13.19],2.65,7.43,[3],.93],
  '2488_11':[[3.36,7.32,11.28,14.65],3.39,8.13,[0],null],
  '2488_15':[[1.71,5.51,9.32,13.24],3.39,8.13,[3],null],
  '2483_8':[[1.41,4.90,8.72,12.64,16.58,20.36,24.51,28.59],3.58,8.45,[0,3,4,7],1.71],
  '2483_6':[[2.04,6.20,9.98,13.77],2.09,6.93,[0,3],.84],
  '2484_3':[[2.10,5.93,9.82,13.74,17.81,21.80,25.64,29.67],2.79,7.53,[0,3,4,7],1.12],
  '2484_1':[[3.03,6.98,11.14,14.90],1.52,6.17,[0,3],null],
  '2486_11':[[2.01,5.95,9.82,13.55,17.44,21.41,25.24,29.10],3.61,8.42,[0,3,4,7],1.74],
  '2486_13':[[2.01,5.93,9.73,13.58],2.26,6.99,[0,3],.76],
  '2487_7':[[1.75,5.75,9.72,13.63,17.57,21.54,25.53,29.43],3.15,7.67,[0,3,4,7],1.44],
  '2487_9':[[1.84,5.92,9.89,13.67],4.52,6.34,[0,3],2.51]
};
function pane(x,width,b,t,axis,row,extras){
  return {l:x-width/2,r:x+width/2,b,t,axis,row,kind:'window',source:'survey',
    balcony:false,deck:0,druz61:true,panes:2,...extras};
}

export function druzstevna61(b,i,source,L,H,stripe){
  if(b.c!=='cinziak'||!palette[b.i]||!source.length||!b.series)return;
  const separate=b.i===2481||b.i===2488;
  if(!separate&&!b.originalEdges)return;
  const key=b.i+'_'+(b.originalEdges?.[i]??i),p=sections[key];
  if(!p)return;
  const [xs,sill,firstDeck,outer,light]=p;
  const [paint,band,panel]=palette[b.i];
  const rows=b.series.floors,high=!separate&&L<18;
  const firstBalcony=rows-(high?2:1);
  // 2487_9 has a service floor beneath three main rows, not a fourth
  // wall of full-height windows. Its two slabs match the other corners.
  const service=key==='2487_9';
  const low=service?3.48:high?.92:sill-1.11;
  stripe(0,L,0,low,dark);
  stripe(0,L,low,low+.42,band);
  const accented=separate&&b.i===2488?[0,3]:outer;
  for(const j of accented)stripe(xs[j]-1.78,xs[j]+1.78,low,H-.46,band);
  const bays=[];
  for(const [j,x] of xs.entries()){
    const wide=[0,xs.length-1].includes(j)||outer.includes(j);
    const width=wide?2.12:1.37;
    const panes=wide?3:2;
    for(let row=0;row<rows;row++){
      const y=sill+2.94*row;
      if(row<firstBalcony||!outer.includes(j)){
        bays.push(pane(x,width,y,y+1.49,j,row,{panes}));
        continue;
      }
      const floor=firstDeck+2.94*(row-firstBalcony);
      const deck=Math.min(2.84,2*x-.08,2*(L-x)-.08);
      bays.push(pane(x,width,floor,y+1.49,j,row,{balcony:true,deck,reach:.94,
        panel,panes,slabPaint:band,hood:row===rows-1}));
    }
    if(light!==null){
      const h=service?.76:.43;
      bays.push(pane(x,service?1.96:1.01,light-h/2,light+h/2,-1-j,-1,
        {panes:service?2:1,cellar:true}));
    }
  }
  return {paint,bays};
}
