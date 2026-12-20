// Športová 1539/2–8. The 70.18 m elevation is split across edges
// 20–23. Four stair axes align with the centres of the opposite blank
// projections, not equal divisions of either individual wall.
// The scan resolves the first stair, the eight residential rows and
// 3.60 m bay spacing. Continue the module behind the trees without
// treating those repeats as separately observed doorways.
export function prepareSportova157(models){
  for(const b of models){
    if(b.i!==602||b.c!=='cinziak'||!b.blockRoof||b.p.length!==24)continue;
    const edges={},entrances=[];
    let start=0;
    for(const i of [20,21,22,23]){
      const [x,z]=b.p[i],[u,v]=b.p[(i+1)%24],L=Math.hypot(u-x,v-z);
      const windows=[],entryAxes=[];
      for(let j=0;j<19;j++){
        const axis=2.64+j*3.60-start;
        if(axis<0||axis>=L)continue;
        if([2,6,11,16].includes(j)){
          entrances.push({edge:i,x:axis,confirmed:j===2,inferred:j!==2});
          entryAxes.push(windows.length);
        }
        windows.push([axis,2.12]);
      }
      edges[i]={windows,entryAxes,balconies:[]};
      start+=L;
    }
    b.series={sportova157:true,edges,entrances,sill:2.99,pitch:2.85,floors:8};
  }
}

const cream=[.793,.723,.647],rose=[.458,.212,.187];
export function sportova157(b,i,bays,L,stripe,tint){
  if(i<19)return {paint:tint,bays};
  stripe(0,L,0,1.87,rose);
  const stair=b.series.edges[i]?.entryAxes??[];
  const cells=[];
  for(const c of bays){
    if(!stair.includes(c.axis)){
      cells.push({...c,skol60:true,panes:3});
    }else if(c.row>0){
      const y=4.49+(c.row-1)*2.85;
      cells.push({...c,b:y,t:y+.91,landing:true,skol60:true,panes:2});
    }
  }
  // Beyond the first two groups vegetation obscures the service row.
  if(i===20)for(const x of [1.76,2.64,3.52,5.36,6.24,7.12]){
    cells.push({axis:-cells.length,row:-1,l:x-.23,r:x+.23,b:.69,t:1.55,
      cellar:true,kind:'window',source:'survey',skol60:true,panes:1});
  }
  return {paint:cream,bays:cells};
}
