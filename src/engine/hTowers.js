// Malohontská. The clockwise footprint starts at a different vertex on
// each cadastral sheet. Index every feature from the first 6.6 m return,
// looking towards the entrance from the northeast. Preserve the plan.
//
// Columns: start vertex, principal parapet, machinery roof, field colour,
// corner panels, recessed centre. Metres above local street, sRGB swatches
// estimated from separate SRF elevations. The two eastern blocks 2318/19
// have overlapping scan passes offset vertically by ~3 m. Use the pass
// that starts at street level. Fit the antennas separately from the roof.
const towers={
  1205:[7,36.94,40.09,'dddced','68ba91','b2afc7'],
  1206:[7,36.82,40.02,'ebc8b3','e3a244','f0cd76'],
  2199:[7,36.94,40.07,'e6e2dd','e49a70','c65f3e'],
  2200:[7,36.76,39.89,'f0e9dd','e29a9c','be4659'],
  4044:[7,36.96,40.02,'e8e4de','e4bd7f','d0934c'],
  2317:[2,37.68,40.66,'b3d4e4','f4da88','a9bfd5'],
  2318:[2,36.74,39.67,'e4e3eb','c95b77','ad3658'],
  2319:[2,36.59,39.54,'e8e1de','e5a078','99504a'],
  2320:[16,37.15,40.22,'dbdce4','e28c5f','eaa477'],
};
// The south-facing wings of 2319 switch between muted orange and
// brick red every two storeys. The blue and red towers use broader bands.
const stripes={
  2317:[[4,'f4da88'],[5,'b3d4e4'],[6,'f4da88'],[8,'b3d4e4'],[9,'f4da88'],[10,'b3d4e4'],[11,'f4da88'],[12,'b3d4e4']],
  2318:[[2,'c95b77'],[5,'e4e3eb'],[9,'c95b77'],[11,'e4e3eb']],
  2319:[[1,'99504a'],[2,'e8e1de'],[3,'e5a078'],[4,'e8e1de'],[5,'99504a'],[6,'e8e1de'],
        [7,'e5a078'],[8,'e8e1de'],[9,'99504a'],[10,'e8e1de'],[11,'e5a078'],[12,'e8e1de']],
};
const linear=hex=>hex.match(/../g).map(c=>((parseInt(c,16)/255+.055)/1.055)**2.4);
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);

export function prepareHTowers(models){
  for(const b of models){
    const data=towers[b.i];
    if(!data || b.p?.length!==24 || b.c!=='tower')continue;
    const [start,parapet,crest,field,accent,core]=data;
    const index=d=>(start+d)%24,point=d=>b.p[index(d)];
    const length=d=>dist(point(d),point(d+1));
    if(Math.abs(length(2)-23.4)>.5 || Math.abs(length(12)-23.4)>.5)continue;
    const tint={},edges={};
    for(let d=0;d<24;d++){
      tint[index(d)]=linear([1,2,3,11,12,13].includes(d)?field:
        [0,4,10,14].includes(d)?accent:core);
      edges[index(d)]={windows:[],balconies:[]};
    }
    const row=(d,nominal,axes,balconies=[])=>{
      const scale=length(d)/nominal;
      edges[index(d)]={windows:axes.map(([x,w])=>[x*scale,w]),balconies};
    };
    // Two window stacks in each wing. The balcony axes on opposing
    // elevations are mirrored, not translated. See 2200_9 and 2200_19.
    for(const d of [1,11])row(d,9,[[3.12,2.21],[6.82,2.21]]);
    for(const d of [3,13])row(d,9,[[2.28,2.2],[5.91,2.2]]);
    row(2,23.4,[[4.96,2.15],[8.67,2.12],[12.28,2.11],[15.94,2.09]],[0,3]);
    row(12,23.4,[[7.21,2.2],[10.81,2.2],[14.46,2.2],[18.16,2.2]],[0,3]);
    row(0,6.6,[[1.6,2.67]]);
    row(14,6.6,[[5,2.67]]);
    // Stacked loggias flank the entrance on the southwest side. Keep
    // both returns and all upper storeys of the projecting core solid.
    for(const d of [5,9])row(d,2.6,[[1.3,1.9]],[0]);
    b.h=Number((parapet-.42).toFixed(2));
    b.estimate={h:b.h,source:'scan'};
    b.calibrated=false;
    b.blockHeight=b.h;
    // The strongest vertical repetition on the 1206 and 2200 elevations
    // is 2.82 m. The 2317 and 2320 plinths stand higher relative to DEM.
    b.series={family:'Vežový dom Malohontská',floors:13,pitch:2.82,
      sill:b.i===2317 ? 1.26 : b.i===2320 ? .96 : .61,edges,tint,
      rows:stripes[b.i]?.map(([floor,colour])=>[floor,linear(colour)]),
      entrance:{edge:index(7),x:length(7)/2,confirmed:true},
      hTower:{start,rise:crest-parapet+.42,accent:linear(accent),core:linear(core)}};
  }
}

// Repeated narrow clusters above the machine rooms (local U,V, height
// over coping). Antenna cross sections and brackets are approximate. On
// 2318 only use returns above both vertically displaced passes.
const masts={
  2199:[[9.48,12.17,3.10],[12.10,7.11,3.28],[18.91,9.52,3.23]],
  2200:[[10.2,7.57,2.77],[13.2,7.14,2.43],[16.77,7.11,3.58],[18.98,7.43,3.54],[19,11.71,2.69]],
  2318:[[12.11,7.16,5.86],[14.41,7.18,5.21]]
};

// Raise the central roof only. The scan shows an 11.4 m front parallel
// to the north-east wings, with side returns running 5.4–5.7 m inland.
export function renderHTower(b,builder,base){
  const detail=b.series?.hTower;
  if(!detail)return;
  const {start,rise,accent,core}=detail;
  const p=d=>b.p[(start+d)%24];
  const [ox,oz]=p(2);
  const a=p(3)[0]-ox+p(12)[0]-p(13)[0],c=p(3)[1]-oz+p(12)[1]-p(13)[1];
  const vx=a/Math.hypot(a,c),vz=c/Math.hypot(a,c);
  const world=(u,v,h)=>[ox+u*vz+v*vx,base+h,oz-u*vx+v*vz];
  const top=b.h+rise;
  function quad(mat,A,B,C,D,w,h,n,color){
    builder.addQuad(mat,A,B,C,D,[0,0],[w/4,0],[w/4,h/4],[0,h/4],n,color);
  }
  function shell(lo,hi,overhang,mat,color){
    const left=7.8-overhang,right=19.2+overhang;
    const front=6.94-overhang,back=12.45+overhang;
    const corners=[[left,front],[right,front],[right,back],[left,back]];
    for(let i=0;i<4;i++){
      const A=corners[i],B=corners[(i+1)%4];
      const n=[[ -vx,0,-vz],[vz,0,-vx],[vx,0,vz],[-vz,0,vx]][i];
      quad(mat,world(...A,lo),world(...B,lo),world(...B,hi),world(...A,hi),dist(A,B),hi-lo,n,color);
    }
    return corners;
  }
  shell(b.h+.08,top-.17,0,'plasterClean',core);
  const lip=shell(top-.17,top,.09,'anthraciteMetal');
  quad('roofFlatWhite',...lip.map(q=>world(...q,top)),11.58,5.69,[0,1,0]);
  quad('anthraciteMetal',...lip.map(q=>world(...q,top-.17)),11.58,5.69,[0,-1,0]);

  for(const [u,v,h] of masts[b.i]??[]){
    const box=(cx,cz,w,d,lo,hi,mat='anthraciteMetal')=>{
      const pts=[[-w,-d],[w,-d],[w,d],[-w,d]].map(([x,z])=>[cx+x*.5,cz+z*.5]);
      for(const [j,A] of pts.entries()){
        const B=pts[(j+1)%4];
        const n=[[-vx,0,-vz],[vz,0,-vx],[vx,0,vz],[-vz,0,vx]][j];
        quad(mat,world(...A,lo),world(...B,lo),world(...B,hi),world(...A,hi),j%2?d:w,hi-lo,n);
      }
      quad(mat,...pts.map(q=>world(...q,hi)),w,d,[0,1,0]);
      quad(mat,...pts.map(q=>world(...q,lo)),w,d,[0,-1,0]);
    };
    box(u,v,.105,.105,top-.03,top+h);
    for(const dy of [.59,1.66])box(u,v,.89,.06,top+h-dy,top+h-dy+.08);
    for(const sign of [-1,1])box(u+sign*.4,v,.18,.23,top+h-1.91,top+h-.25,'plasterClean');
  }

  // The accent runs along the outside shoulders of each window grid.
  // Leave the whole opening, sill and projected balcony envelope clear.
  // Towers with horizontal bands are already coloured by paintBlock.
  if(b.series.rows)return;
  for(const d of [1,2,3,11,12,13]){
    const [x,z]=p(d),[ex,ez]=p(d+1),len=dist(p(d),p(d+1));
    const tx=(ex-x)/len,tz=(ez-z)/len;
    const at=(u,h)=>[x+tx*u-tz*.026,base+h,z+tz*u+tx*.026];
    const sides=d===2?[3.28,5.75]:d===12?[5.55,3.35]:[.67,.67];
    for(const [l,r] of [[0,sides[0]],[len-sides[1],len]]){
      const lo=.36,hi=b.h-.12;
      quad('plasterClean',at(l,lo),at(r,lo),at(r,hi),at(l,hi),r-l,hi-lo,[-tz,0,tx],accent);
    }
  }
}
