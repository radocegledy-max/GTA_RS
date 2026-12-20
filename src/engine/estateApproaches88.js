import {localFacade47} from './retail47.js';

// Dobšinského 1096 and 1094. A common 3.60 m module across the whole
// elevation, including two axes that crossed the cadastral joints.
// On 1094 the two rectangles outline ground-floor canopies. SRF1
// sections through their centres are flat at all residential levels.
// Keep every editable vertex and edge ID on the source model.
const rose=[.726,.126,.205],peach=[.791,.51,.313],ivory=[.795,.797,.784];
const ash=[.373,.391,.418],blue=[.431,.559,.676];
const triple=x=>[x-.88,x,x+.88];
export function dobsShell88(b){
  const red=b.i===2376;
  if(b.dobs88||b.c!=='cinziak'||b.series?.floors!==8||b.series?.entrances?.length!==2||
    !(red&&b.p?.length===5||b.i===3081&&b.p?.length===13))return b;
  const p=b.p.slice(),edges={...b.series.edges};
  const joint=(a,c,i,t)=>p[i]=p[a].map((x,j)=>x+(p[c][j]-x)*t);
  if(red)joint(4,1,0,8.01/37.50);
  else{
    joint(7,11,8,.052);
    joint(7,11,9,.914);
    joint(7,11,10,.957);
    joint(12,2,0,.052);
    joint(12,2,1,.948);
  }
  const front=red?4:6,[x0,z0]=p[front],[x1,z1]=p[red?1:3];
  const L=Math.hypot(x1-x0,z1-z0),tx=(x1-x0)/L,tz=(z1-z0)/L;
  if(L<37.2||L>37.8)return b;
  const entrances=[];
  const fronts=red?[[4,0,1],[0,2,9]]:[[6,0,1],[8,2,2],[11,3,6],[0,7,7],[2,8,9]];
  for(const [i,start,end] of fronts){
    const shift=(p[i][0]-x0)*tx+(p[i][1]-z0)*tz;
    const windows=[],balconies=[],cellar=[];
    for(let n=start;n<=end;n++){
      const x=2.61+3.6*n-shift;
      if([0,4,5,9].includes(n))balconies.push(windows.length);
      windows.push([x,2.14]);
      if(n%5===2)entrances.push({edge:i,x:x+.67,centre88:x,confirmed:true});
      else cellar.push(...triple(x));
    }
    const key=b.i+'_'+i;
    edges[i]={...edges[i],windows,balconies,cellar,start88:start,
      ...(red||[6,11,2].includes(i)?{surveyKey:key}:{})};
  }
  const rear=red?2:4;
  const windows=[2.05,5.65,12.86,16.46,20.06,23.66,30.86,34.46].map(x=>[x,2.14]);
  edges[rear]={...edges[rear],windows,balconies:[],cellar:windows.flatMap(([x])=>triple(x)),
    surveyKey:b.i+'_'+rear};
  return {...b,p,dobs88:true,series:{...b.series,edges,entrances,serviceBand:red?[1.32,2.51]:[1.04,2.24]}};
}

export function paintDobs88(b,i,bays,L,stripe){
  const red=b.i===2376,rear=i===(red?2:4);
  const start=b.series.edges[i]?.start88;
  if(!rear&&start==null)return bays;
  const low=b.series.sill-.88;
  stripe(0,L,0,low,red?ash:[.462,.491,.592]);
  if(!rear)for(const c of bays){
    if(c.row||!c.balcony)continue;
    const x=(c.l+c.r)/2;
    stripe(x-1.78,x+1.78,low,b.h,red?rose:ivory);
    if(!red)stripe(x-1.78,x+1.78,low+2*b.series.pitch,low+5*b.series.pitch,peach);
  }
  return bays.map(c=>{
    if(c.cellar){
      const x=(c.l+c.r)/2;
      const inferred=rear?(!red&&x<8):red?(i===4&&x>5.1):(i===2&&x>4);
      return {...c,skol60:true,panes:1,source:inferred?'repeat':'survey',inferred};
    }
    if(!c.balcony){
      const aboveGate=!rear&&(start+c.axis)%5===2;
      return {...c,skol60:true,panes:3,...(aboveGate?{gateAxis88:true}:{})};
    }
    const axis=start+c.axis;
    const closed=red?c.row===0:axis===0&&c.row===0||axis===5&&c.row===2||axis===9&&c.row===2;
    const color=red?rose:c.row===2||c.row===3||c.row===4?peach:ivory;
    return {...c,paint86:color,panel86:color,enclosed86:closed};
  });
}

// The side returns terminate at the underside of the overhang. The
// lower scan of 1096 has a single change of 16 cm. On 1094 it is flat.
export function dobsEntry88(b,i,u,builder,yStreet,ground,grid,box,trim,frame){
  const red=b.i===2376,centre=u-.67;
  const f=localFacade47(b,i,builder,yStreet);
  const [a,t]=b.p[i],[r,s]=b.p[(i+1)%b.p.length],L=Math.hypot(r-a,s-t);
  const tx=(r-a)/L,tz=(s-t)/L,at=(x,d)=>[a+tx*(centre+x)-tz*d,t+tz*(centre+x)+tx*d];
  const solid=(l,r,d)=>grid.addPolygon([at(l,-.017),at(l,d),at(r,d),at(r,-.017)]);
  const depth=1.84,level=red?ground(...at(0,depth))+.16:ground(...at(.67,0));
  const bottom=Math.min(level-.16,ground(...at(-1.85,depth)),ground(...at(1.85,depth)),
    ground(...at(-1.85,0)),ground(...at(1.85,0)))-.156;
  if(red){
    box(trim,centre,(bottom+level)/2,(depth-.035)/2,3.8,level-bottom,depth+.035);
    solid(-1.90,1.90,depth);
  }
  const top=level+(red?2.54:2.55),color=red?peach:blue;
  f.box(centre-2.19,centre+2.19,top,top+.141,-.035,1.34,color);
  box(frame,centre,top+.171,.66,4.42,.057,1.42);
  for(const sign of [-1,1]){
    const x=sign*1.76;
    f.box(centre+x-.104,centre+x+.104,red?level:bottom,top,-.022,1.26,color);
    if(!red)solid(x-.104,x+.104,1.26);
  }
  for(const x of [u-.56,u+.56])box(trim,x,level+1.10,.14,.065,2.17,.029);
  for(const y of [.04,.777,2.148])box(trim,u,level+y,.14,1.14,.074,.025);
  box(trim,u,level+.408,.109,1.06,.688,.022);
  if(red)f.box(centre-1.25,centre-.28,level+.32,level+.917,.045,.15,[.591,.145,.116]);
  return level;
}

// SRF1 t_-4_7 and t_-4_8, elevation 2376_2. Both stair cores
// carry four narrow channels behind the coloured render. The grille
// returns are 16–32 cm behind the plane of the surrounding plaster.
// Leave the backing opaque. No residential openings on either strip.
const centres=[9.56,27.56],reveal=[.296,.202,.149],rib=[.764,.611,.463];
export function rear1096(b,i,paint,bays,stripe){
  if(!b.dobs88||b.i!==2376||i!==2||b.h<24.5)return;
  const low=1.62,top=24.13,half=.58,depth=.22;
  for(const x of centres)stripe(x-half,x+half,low,top,reveal);
  function returns(model,edge,H,builder,base,bottom,quad){
    const f=localFacade47(model,edge,builder,base);
    for(const x of centres){
      const l=x-half,r=x+half;
      f.side(l,low,top,0,-depth,1,rib);
      f.side(r,low,top,-depth,0,-1,rib);
      f.slab(l,r,low,0,-depth,[0,1,0],ash);
      f.slab(l,r,top,-depth,0,[0,-1,0],rib);
      for(const u of [x-.29,x,x+.29])f.box(u-.062,u+.062,low,top,-depth,-.006,rib);
    }
    // A single pale unit is visible by the first core, with returns
    // around 0.48 m ahead of the plaster. Do not mirror it on the other.
    f.box(7.96,8.90,14.74,15.53,.036,.47,[.693,.70,.70]);
    for(const x of [8.14,8.77])f.box(x-.04,x+.04,14.65,14.74,-.015,.42,ash);
    return (l,r,s,t,d,col)=>quad(l,r,s,t,col===reveal?-depth:d,col);
  }
  return {paint,bays,step46:returns};
}
