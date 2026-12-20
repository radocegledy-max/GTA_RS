// Sídlisko Rimava 1063. Distances are local to the cadastral wall segment.
// The front landing strips cross two joints of 1276. Keep the rear lift
// returns blind, including the split at 1277_11.
const front1276={
  0:[2.27,5.86,9.46,13.05],1:[3.58,7.17,10.76],2:[],3:[2.16,5.75],21:[2,5.6],22:[]
};
const front1277={15:[2.73,6.34,13.57,17.18,20.79,28.01,31.62,35.23,38.85,46.07]};
// Each row contains the window centres and the indexes on balcony stacks.
// Compare the paired projection of 1276_13 with two separated stacks on
// 1276_5 and 1276_9. No projecting slab crosses a recess in the footprint.
const back1276={
  5:[[2.34,5.92],[0]],9:[[1.46,5.04,8.64],[1]],
  13:[[1.58,5.15,8.75,12.35],[1,2]],17:[[1.63],[]]
};
const back1277={
  0:[[1.8,5.4],[0]],4:[[1.36,4.95,8.55,12.15],[1,2]],
  8:[[1.34,4.96,8.58],[1]],13:[[1.37,4.97],[1]]
};
const chalk=[.81,.82,.79],orange=[.87,.35,.095],red=[.64,.075,.075],teal=[.11,.48,.52];
const grey=[.56,.60,.59],band=[.74,.65,.56];
const frame=(xs,balconies=[])=>({windows:xs.map(x=>[x,2.2]),balconies});
export function prepareSidlisko97(models){
  for(const b of models){
    const first=b.i===1276;
    if((!first&&b.i!==1277)||b.c!=='cinziak'||b.p.length!==(first?23:19))continue;
    const edges={...b.series?.edges};
    for(const [key,xs] of Object.entries(first?front1276:front1277))edges[key]=frame(xs);
    for(const [key,[xs,balconies]] of Object.entries(first?back1276:back1277))edges[key]=frame(xs,balconies);
    b.series={...b.series,edges,sidlisko97:true,floors:8,pitch:2.81,sill:first?3.23:3.47};
  }
}

// Continuous, dark stair glazing, with a white horizontal at each landing.
// Draw each piece only on its own segment including the split by a corner.
function landing(x,L,H,y,quad){
  const part=(a,c,b,t,d,key)=>{
    const l=Math.max(0,x+a),r=Math.min(L,x+c);
    if(r-l>.002&&t>b)quad(l,r,b,t,d,undefined,key);
  };
  const top=H-.52;
  part(-1.39,1.39,y,top,.013,'winGlassModern');
  for(const a of [-1.4,-.47,.47,1.4])part(a-.034,a+.034,y,top,.028,'trimWhite');
  for(let h=y;h<top;h+=1.405)part(-1.43,1.43,h,Math.min(top,h+.067),.034,'trimWhite');
  part(-1.43,1.43,top-.076,top,.039,'trimWhite');
}

export function paintSidlisko97(b,i,bays,L,H,stripe,quad){
  const first=b.i===1276;
  const front=i in (first?front1276:front1277);
  const back=i in (first?back1276:back1277);
  const {sill,pitch,edges}=b.series;
  const body=sill-.92;
  stripe(0,L,0,body,grey);
  if(first&&i===4){
    // 1276_4 confirms both colours. SRF1 supplies the upper limits.
    stripe(4.44,8.53,11.43,25.62,red);
    stripe(7.05,11.03,9.03,22.64,orange);
    return {paint:chalk,bays:[]};
  }
  if(!front&&!back){
    if((first?[7,11,15]:[2,6,10,11]).includes(i))stripe(0,L,body,H-.45,teal);
    return {paint:chalk,bays};
  }
  if(front){
    const starts=first?({0:[L-.37],1:[-.37],2:[L/2],21:[L],22:[0]})[i]??[]:[9.95,24.40,42.46];
    for(const x of starts)landing(x,L,H,sill+.16,quad);
    // The patches span only selected axes of the last three rows.
    const bottom=sill+5*pitch-.53;
    if(first){
      if(i===0)stripe(3.83,11.08,bottom,H-.44,orange);
      if(i===1)stripe(4.76,8.43,bottom,H-.44,red);
      if(i===21)stripe(0,3.54,bottom,H-.44,red);
    }else{
      stripe(14.92,18.55,bottom,H-.44,red);
      stripe(29.58,36.73,bottom,H-.44,orange);
    }
    const cells=bays.map(c=>({...c,skol60:true,panes:3}));
    // Service lights below the street-facing windows. Do not copy them
    // around to the obscured courtyard or across the landing strips.
    for(const [j,[x]] of edges[i].windows.entries()){
      if(first&&i===3)continue;
      cells.push({l:x-1,r:x+1,b:sill-1.91,t:sill-1.39,kind:'window',
        cellar:true,axis:-j-1,row:-1,balcony:false,deck:0,skol60:true,panes:3});
    }
    return {paint:chalk,bays:cells};
  }
  const cells=bays.map(c=>{
    if(!c.balcony)return {...c,skol60:true,panes:3};
    const x=(c.l+c.r)/2;
    const panel=(first?i===5||i===13&&c.axis===2:i===4&&c.axis===1||i===13)?orange:red;
    return {...c,b:c.b+.45,deck:Math.min(3.42,2*Math.min(x,L-x)-.12),skol60:true,
      panes:3,reach:1.19,slabPaint:band,panel,hood:c.row===7};
  });
  return {paint:chalk,bays:cells};
}
