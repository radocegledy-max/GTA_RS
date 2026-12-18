// L. Novomeského 247/13–21. In the colour scans the upper wine
// facade sits behind the forward outline: the first leg of each
// stepped projection on the map includes the stairs. The door is
// centred under the narrow glazed staircase, not in the solid lift.
// x is measured from the first vertex, back from its tangent plane.
const approaches=[
  [16,1.56,1.89],[22,1.14,2.25],[29,1.66,2.22],
  [35,1.49,2.16],[41,1.92,2.80]
];
const matches=b=>b.i===854&&b.c==='cinziak'&&b.series?.floors===8&&b.p?.length===47;
const len=([x,z],[a,d])=>Math.hypot(x-a,z-d);
export function westDoors75(b){
  if(!matches(b))return;
  const doors=[];
  for(const [edge,x,setback75] of approaches){
    const w=len(b.p[edge],b.p[edge+1]);
    const d={edge,x,setback75,confirmed:true};
    if(edge===22)d.span=w+len(b.p[23],b.p[24]);
    if((d.span??w)<2.24||(d.span??w)>3.06||x>(d.span??w)-.72)return;
    doors.push(d);
  }
  return doors;
}
export function westProfile75(b,e){
  if(!matches(b))return;
  const door=b.series.entrances?.find(d=>d.edge===e.i);
  if(!door?.setback75)return;
  // Survey bins at +.19 m (pavement) and +1.73 m (upper landing).
  // Nine standard risers fit that difference. Exact nosings cannot
  // be resolved at 22 cm vertical quantisation.
  return [1.54,2.32,1.42,b.westStairs75?0:door.setback75,0,.29];
}

// Only the render ring and its collider change. The original surveyed
// vertices and local references remain intact on the editable model.
export function westShell75(b){
  if(!matches(b)||b.westStairs75||b.series.entrances?.length!==5)return b;
  const p=b.p.slice(),edges={...b.series.edges},entrances=[];
  for(const d of b.series.entrances){
    const {edge:i,x:u,setback75:back}=d;
    if(!back)return b;
    const k=i===22?23:i;
    const [x,z]=p[i],[a,t]=p[i+1],w=len(p[i],p[i+1]);
    const tx=(a-x)/w,tz=(t-z)/w;
    const at=(s,v=back)=>[x+tx*s+tz*v,z+tz*s-tx*v];
    const [e,f]=p[k+4];
    const end=(e-x)*tx+(f-z)*tz;
    const right=Math.min(u+2.66,end-.12);
    const depth=(e-x)*tz-(f-z)*tx;
    if(right-u<2.19||depth<back+.44)return b;
    p[i]=at(u-1.42);
    if(k!==i)p[k]=at(u+1.31);
    p[k+1]=at(u+1.42);
    p[k+2]=at(right);
    p[k+3]=at(right,depth);
    for(let j=i-1;j<=k+3;j++)edges[j]={windows:[],cellar:[],balconies:[]};
    const door={...d,x:1.42};
    delete door.span;
    entrances.push(door);
  }
  return {...b,p,series:{...b.series,edges,entrances},westStairs75:true};
}

const wine=[.37,.059,.091];
export function westLanding75(b,i){
  if(!b.westStairs75)return;
  if(!b.series.entrances.some(d=>d.edge===i))return;
  const bays=[];
  // Seven stair landings, half a level above the dwelling rows.
  // Only the left strip carries light frames. The adjacent lift,
  // both side returns and the solid band at the roof stay closed.
  for(let row=0;row<7;row++){
    const sill=5.32+2.80*row;
    bays.push({axis:0,l:.69,r:2.15,b:sill,t:sill+1.31,row,
      kind:'window',source:'survey',skol60:true,panes:2,transom:true,
      transomHeight:.72,deck:0,balcony:false});
  }
  return {paint:wine,bays};
}
