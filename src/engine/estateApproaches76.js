// Malohontská 1546/2–8 and 1545/10–16. Coordinates run from p[i].
// Registered wall strips show separate service lights below the
// ground-floor windows AND beneath the recessed balcony slabs.
// 2381_16 is a photograph. Most strips are colour scans. Do not copy
// openings to the blank ends or complete 2384_31 beyond its three
// observed vents. The first light is clipped on several balcony walls.
const vents={
  2381:{
    1:[1.50,3.16,5.06,6.83],3:[1.26,3.03,4.92,6.66],
    7:[.30,1.98,3.80,5.60,7.53,9.30,11.10,12.79],
    12:[.31,2,3.89,5.60,7.60,9.40,11.30,13.07],
    16:[.29,2.01,3.72,5.53,7.35,9.15,10.94,12.76],
    21:[.30,1.98,3.81,5.60],23:[2.20,3.92,5.95,7.53],
    25:[1.53,3.21,5.20,6.83,8.75,10.40,12.45,14.01],
    29:[1.49,3.15,5.07,6.72,8.79,10.58,12.43,14.10],
    32:[1.43,3.11,5.06,6.73,8.74,10.38,12.32,13.97]
  },
  2384:{
    3:[1.31,2.95,4.87,6.60,8.66,10.32,12.26,13.95],
    5:[4.93,6.62,8.57,10.24,12.25,13.84,15.78,17.42],
    9:[1.40,3.08,4.97,6.66],11:[1.28,2.89,4.92,6.57],
    16:[.26,1.81,3.70,5.45,7.33,9.14,10.98,12.76],
    20:[.28,1.98,3.90,5.62,7.78,9.43,11.30,13],
    24:[.25,1.94,3.89,5.58,7.45,9.11,11.03,12.70],
    29:[.31,1.97,3.94,5.72],31:[3.78,5.71,7.38],
    35:[1.22,2.89,4.85,6.64,8.54,10.26,12.22,13.86]
  }
};
// The modules hidden by foliage or a utility box repeat the adjacent
// bay, not an independently observed opening.
const repeated={2381:{7:[4,5],16:[1],29:[4],32:[0]},2384:{35:[2,3]}};
const rises={
  2381:{23:.33,27:.33,30:.22,32:.33},
  2384:{1:.44,5:.33,7:.22,33:.44}
};
const red=[.72,.218,.193],pink=[.85,.56,.48],cream=[.839,.799,.69];
const orange=[.89,.32,.107],blue=[.277,.322,.426],grey=[.42,.433,.464];
const isRow=b=>b.c==='cinziak'&&b.series?.entrances?.length===4&&
  (b.i===2381&&b.p?.length===33||b.i===2384&&b.p?.length===36);

export function malohontska76(b,i,source,L,H,stripe){
  if(!isRow(b)||!source.length||H<11.75)return;
  const axes=vents[b.i][i]??[],door=b.series.entrances.find(d=>d.edge===i);
  if(!axes.length&&!door)return;
  const rose=b.i===2381;
  const bays=source.map(c=>{
    if(c.balcony||c.cellar)return c;
    const u=(c.l+c.r)/2;
    if(door&&Math.abs(u-door.x)<.43&&c.row>=1){
      // Three lights above each door, offset from the flats. Both
      // coloured profiles peak near 4.65, 7.45 and 10.25 metres.
      const sill=3.97+2.8*(c.row-1);
      const half=rose?.72:.58;
      return {...c,l:u-half,r:u+half,b:sill,t:sill+1.35,
        landing76:true,skol60:true,panes:2};
    }
    return {...c,skol60:true,panes:3};
  });
  for(const [k,u] of axes.entries()){
    if(u<.19||u>L-.19)continue;
    const half=Math.min(.277,u-.045,L-u-.045);
    const inferred=repeated[b.i]?.[i]?.includes(k)??false;
    bays.push({axis:-k-1,row:-1,l:u-half,r:u+half,b:.48,t:.82,
      kind:'window',source:inferred?'repeat':'survey',inferred,
      cellar:true,skol60:true,panes:1,deck:0,balcony:false});
  }
  if(rose){
    if(i===1)stripe(0,.52*L,0,H,red);
    else if(i===3)stripe(.492*L,L,0,H,red);
    else if([7,12,16].includes(i))stripe(.742*L,L,0,H,red);
    else if([25,29,32].includes(i))stripe(0,4.07,0,H,red);
    if(door){
      stripe(Math.max(0,door.x-1.55),Math.min(L,door.x+1.75),0,H,red);
      stripe(door.x-.72,door.x+.72,2.78,11.03,pink);
    }
    stripe(0,L,0,.91,[3,7,12,16,21].includes(i)?blue:grey);
  }else{
    if(door)stripe(door.x-.62,door.x+.62,2.78,H,orange);
    stripe(0,L,H-.55,H,orange);
    stripe(0,L,0,.91,grey);
  }
  return {paint:rose?pink:cream,bays};
}

// In SRF1 the last 40 cm before each threshold sit 22–44 cm above
// the local path. Keep the existing horizontal canopies. Their short
// side approaches differ from full-height, railed flights elsewhere.
export function walkup76(b,i,u,ground,box,trim,edgeTrim,grid){
  const narrow=b.i===2202&&b.c==='cinziak'&&b.series?.floors===3&&b.p?.length===9;
  if(!narrow&&!isRow(b))return;
  const rise=narrow?({0:.44,6:.33})[i]:rises[b.i][i];
  const entry=b.series.entrances?.find(d=>d.edge===i&&Math.abs(d.x-u)<.01);
  if(!rise||!entry)return;
  const [x,z]=b.p[i],[a,t]=b.p[(i+1)%b.p.length],L=Math.hypot(a-x,t-z);
  const tx=(a-x)/L,tz=(t-z)/L,at=(s,d)=>[x+tx*(u+s)-tz*d,z+tz*(u+s)+tx*d];
  // The mapped west door on Jánošíkova spans a redundant vertex.
  const half=Math.min(narrow?1.06:1.43,u-.09,(entry.span??L)-u-.09);
  if(half<.82)return;
  const count=rise>.36?3:2;
  const run=.32,lip=.64,foot=lip+(count-1)*run;
  const floor=ground(...at(0,foot)),base=floor+rise;
  const bottom=Math.min(floor,ground(...at(-half,foot)),ground(...at(half,foot)),ground(...at(0,0)))-.15;
  for(let j=0;j<count;j++){
    const start=j?lip+run*(j-1):-.035,end=lip+run*j;
    const top=base-rise*j/count;
    box(trim,u,(bottom+top)/2,(start+end)/2,2*half,top-bottom,end-start);
    box(edgeTrim,u,top-.021,end+.004,2*half+.008,.026,.015);
  }
  const side=half+.004,edge=foot+.012;
  grid.addPolygon([at(-side,-.02),at(-side,edge),at(side,edge),at(side,-.02)]);
  // White lower infill and frame visible on 2384_1 and 2384_33.
  if(b.i===2384||narrow&&i===0){
    if(narrow)box(trim,u,base+1.10,.14,.074,2.16,.024);
    box(trim,u,base+.341,.097,.94,.56,.024);
    for(const dir of [-1,1])box(trim,u+dir*.484,base+1.10,.14,.074,2.16,.024);
    for(const y of [.059,2.14])box(trim,u,base+y,.14,.90,.075,.024);
  }
  return base;
}
