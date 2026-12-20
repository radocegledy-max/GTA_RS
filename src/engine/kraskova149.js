import {localFacade47} from './retail47.js';

// Kraskova 619/10–12. The two rows on 4863_1, _3 and _5 are staggered
// around two red panels. Measured front corners are at 1.60 and 43.32
// along the p[1] → p[6] line in SRF1. Register both ends before applying
// the measured window and entrance stations to the cadastral footprint.
const street=[
  [[3.88,1.84],[6.26,.66],[9.46,1.78],[15.18,1.82],[18.2,.65],[20.37,1.84],
   [24.42,1.86],[26.64,.64],[29.92,1.82],[35.57,1.81],[38.63,.66],[40.97,1.84]],
  [[3.86,1.84],[6.58,1.50],[10.14,1.79],[14.21,1.82],[17.71,1.46],[20.45,1.84],
   [24.41,1.86],[27.10,1.52],[30.61,1.82],[34.72,1.84],[38.12,1.45],[40.97,1.84]]
];
const lower=[[3.89,1.79],[6.26,.59],[20.40,1.76],[24.46,1.78],[26.65,.63],[35.6,1.76],[38.63,.63],[40.99,1.78]];
const span=42.46057,fromScan=u=>(u-1.6)*span/41.72;
const starts=[0,0,9.73,11.78,30.60,32.66,span];
const entrances=[12.18,32.66].map((u,j)=>({edge:2+j*2,x:fromScan(u)-starts[2+j*2],confirmed:true}));
const court={7:[[4.03,1.92,true],[6.88,1.73]],11:[[2.64,1.78],[7.38,1.88,true],
  [11.89,1.92,true],[15.55,1.84]],15:[[3.12,1.84],[7.02,1.94,true]]};
const plaster=[.816,.61,.425],light=[.777,.741,.696],red=[.794,.054,.086],
  baseTint=[.37,.324,.298],trim=[.507,.431,.384],iron=[.25,.211,.173],step=[.467,.427,.39];

function station(b){
  const [x,z]=b.p[1],a=(b.p[6][0]-x)/span,c=(b.p[6][1]-z)/span;
  return (u,v)=>[x+a*u-c*v,z+c*u+a*v];
}
export function prepareKraskova149(b){
  if(b.c!=='cinziak'||b.p.length!==16||b.p[1][0]!==229||b.p[6][1]!==-390.2||
     b.h<8.81||b.h>12.3||b.ho?.length||b.airborneRoof)return;
  // Four pitched planes meet at about 13.94 m. At the eave the front
  // (9.37 − .826v) and rear (18.64 + .831v) descend to 8.86–9.02 m.
  const at=station(b);
  b.h=8.91;b.estimate={h:b.h,source:'scan'};
  b.surveyRidge=13.94;b.rise=5.03;
  const e=[at(-.43,-12.68),at(-.43,.34),...starts.slice(2,6).map(u=>at(u,.34)),at(span+.24,.34),
    ...[span+.24,33.23,33.09,30.79,30.65,12.05,11.91,9.61,9.47].map(u=>at(u,-12.68))];
  b.rf={m:'hip',hipInset:6.29,e};
  // Keep the public cadastral vertices and edge identifiers. The first
  // entrance is wider than its 1.06 m segment, so it spans the joint.
  const length=i=>Math.hypot(b.p[i+1][0]-b.p[i][0],b.p[i+1][1]-b.p[i][1]);
  const edges={2:{windows:[]},4:{windows:[]}};
  for(const [i,offset] of [[1,0],[3,11.24],[5,32.60]]){
    const windows=street[0].map(([u,w])=>[fromScan(u)-offset,w])
      .filter(([x,w])=>x>w/2&&x<length(i)-w/2);
    edges[i]={windows,balconies:[]};
  }
  b.series={...b.series,floors:2,raisedPlinth:1.88,sill:2.86,pitch:3.52,approach147:true,
    family:'Kraskova 619',kraskova149:true,entrances:[{edge:1,x:fromScan(12.18),span:length(1)+length(2),confirmed:true},
      {edge:4,x:fromScan(32.66)-30.22,confirmed:true}],edges};
}
export function kraskovaShell149(b){
  if(!b.series?.kraskova149||b.kraskova149)return b;
  const at=station(b),p=b.p.slice(),edges={};
  for(let i=2;i<=5;i++)p[i]=at(starts[i],0);
  // Court side returns on the two red landing bays are 0.4–0.5 m
  // BEHIND the adjoining wall in the point cloud.
  for(const [j,u] of [33.16,33.16,30.72,30.72,11.98,11.98,9.54,9.54].entries()){
    p[j+8]=at(u,j%4===0||j%4===3?-12.23:-11.80);
  }
  for(let i=0;i<16;i++){
    const L=Math.hypot(p[i][0]-p[(i+1)%16][0],p[i][1]-p[(i+1)%16][1]);
    const windows=rows(i,L).filter(c=>c.row===0).map(c=>[(c.l+c.r)/2,c.r-c.l]);
    edges[i]={windows,balconies:[]};
  }
  return {...b,p,series:{...b.series,entrances,edges},kraskova149:true};
}

function rows(i,L){
  const bays=[];
  function add(row,x,w,balcony=false){
    const l=x-w/2,r=x+w/2;
    if(l<.012||r>L-.012)return;
    const b=row<0?.65:balcony?5.33:2.86+3.52*row;
    const t=row<0?1.39:4.34+3.52*row;
    bays.push({axis:bays.length,row,kind:'window',source:'survey',cellar:row<0,
      l,r,b,t,skol60:true,panes:w<.8?1:w<1.78?2:3,balcony,deck:balcony?2.80:0,
      reach:1.05,slabPaint:light});
  }
  if(i===1||i===3||i===5){
    for(const [j,level] of [lower,...street].entries()){
      for(const [u,w] of level)add(j-1,fromScan(u)-starts[i],w);
    }
  }
  for(const [x,w,deck] of court[i]??[]){
    add(0,x,w);add(1,x,w,!!deck);
  }
  return bays;
}
export function paintKraskova149(i,L,H,stripe){
  stripe(0,L,0,1.88,baseTint);
  stripe(0,L,H-.16,H,trim);
  if(i===2||i===4)stripe(.033,L-.033,4.52,7.94,red);
  if(i===9||i===13)stripe(0,L,2.88,7.91,red);
  if(i===1)stripe(0,6.25,1.88,H-.16,light);
  if(i===5)stripe(L-5.22,L,1.88,H-.16,light);
  if(i===3)for(const x of [20.4,24.45]){
    const u=fromScan(x)-starts[i];stripe(u-.94,u+.94,4.34,6.38,light);
  }
  return {paint:i===0||i===6||i===7||i===15?light:plaster,bays:rows(i,L)};
}

export function entry149(b,i,x,builder,base,dem,grid,addDoor){
  if(i!==2&&i!==4)return false;
  const f=localFacade47(b,i,builder,base),n=i===2?4:6;
  // In the same SRF1 section the threshold is at .86 on both sides,
  // but pavement is at .22 and −.10. Preserve the difference on DEM.
  const d=n===4?1.29:1.59,ground=dem.surfaceAt(...f.at(x,d+.53))-base;
  const top=ground+n*.16;
  for(let j=0;j<n;j++)f.box(x-.93,x+.93,ground-.29,top-j*.16,-.02,d*(n-j)/n,step);
  grid.addPolygon([f.at(x-.93,0),f.at(x-.93,d),f.at(x+.93,d),f.at(x+.93,0)]);
  const [X,Z]=f.at(x,0);
  addDoor(X,base+top,Z,f.n[0],f.n[2],f.a,f.c,Math.atan2(-f.c,f.a),1.54,2.77);
  f.box(x-.032,x+.032,top+.05,top+2.77,.086,.128,iron);
  f.box(x-1.11,x+1.11,top+2.83,top+2.98,-.02,.52,trim);
  f.box(x-1.14,x+1.14,top+2.98,top+3.017,-.02,.58,iron);
  return true;
}
