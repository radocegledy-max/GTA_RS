// v80 foot and eaves of the walls. The photographs of 2026 show a rendered
// foot of the wall almost everywhere (a darker or the same paint) and a
// gutter in the colour of the roof, or a thin coping in the colour of the
// wall. The game drew rough stone blocks and a black bar on every building.
// Stone stays only where the photograph shows it (`STONE`).
export const PLINTH80='plinth80',TRIM80='trim80';
// Buildings read as having a stone foot (reading of the street views).
const STONE=new Set([1540,2419,2436,2573,3012,4639,4645,4760]);
const lin=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
const rgb=h=>[1,3,5].map(i=>lin(parseInt(h.slice(i,i+2),16)/255));
const PLASTER=[.882,.855,.795];
const own=idx=>idx>=1e6?Math.floor((idx-1e6)/100):idx;
export const plinthKey80=idx=>STONE.has(own(idx))?'plinthArch':PLINTH80;

// The gutter by the covering of the roof; a flat roof ends in a coping that
// takes the wall paint in finish80().
const GUTTER={Terra:rgb('#805848'),ChurchTerra:rgb('#805848'),BrownTile:rgb('#76564a'),Sand4509:rgb('#76564a'),Slate:rgb('#85878a'),Standing85:rgb('#73787f')};
const WALL=[-1,-1,-1];
export function trim80(b,roofKey=b.r??''){
  return b.rf&&b.rf.m!=='flat'?GUTTER[roofKey.replace(/^(rs_)?roof/,'')]??WALL:WALL;
}

export function box80(builder,[x,z],[tx,tz],[nx,,nz],y0,u,y,d,w,h,depth,tint){
  const p=(a,s,o)=>[x+tx*(u+a*w/2)+nx*(d+o*depth/2),y0+y+s*h/2,z+tz*(u+a*w/2)+nz*(d+o*depth/2)];
  const quad=(A,B,C,D,N)=>builder.addQuad(TRIM80,A,B,C,D,[0,0],[w/2,0],[w/2,h/2],[0,h/2],N,tint);
  quad(p(-1,-1,1),p(1,-1,1),p(1,1,1),p(-1,1,1),[nx,0,nz]);
  quad(p(-1,1,1),p(1,1,1),p(1,1,-1),p(-1,1,-1),[0,1,0]);
  quad(p(-1,-1,-1),p(1,-1,-1),p(1,-1,1),p(-1,-1,1),[0,-1,0]);
  quad(p(1,-1,1),p(1,-1,-1),p(1,1,-1),p(1,1,1),[tx,0,tz]);
  quad(p(-1,-1,-1),p(-1,-1,1),p(-1,1,1),p(-1,1,-1),[-tx,0,-tz]);
}

// Stands in for the pool of dark iron where a roof renderer draws its
// gutters, downpipes and boards.
export const gutterPool80=(builder,tint)=>({pushBox(cx,cy,cz,sx,sy,sz,rotY){
  const c=Math.cos(rotY),s=Math.sin(rotY);
  box80(builder,[cx,cz],[c,-s],[s,0,c],cy,0,0,0,sx,sy,sz,tint);
}});

// Lining below the eaves. It takes the light of the wall beside it: a face
// that looks straight down gets only the green light of the lawn.
export function soffit80(builder,a,b,c,d,n){
  builder.addQuad(TRIM80,a,b,c,d,[0,0],[1,0],[1,1],[0,1],[0,-1,0],[.42,.4,.37]);
  const q=builder.buckets?.get?.(TRIM80)?.nrm;
  if(q)for(let i=q.length-18;i<q.length;i+=3){q[i]=n[0];q[i+1]=0;q[i+2]=n[2];}
}

// The paint with the largest upright area in a range of the plaster bucket.
// Panels (addPanel) share corners, so faces are read by the index; three
// corners in a row are a face only where the bucket holds plain triangles.
function mainPaint(bucket,from,to){
  if(!bucket||to<=from)return null;
  const {pos,nrm,col,idx}=bucket,sum=new Map();
  // First face of the first corner at or after `at`; buildings lie in order.
  const face=at=>{
    let lo=0,hi=idx.length/3;
    while(lo<hi){const m=(lo+hi)>>1;if(idx[m*3]*3<at)lo=m+1;else hi=m;}
    return lo*3;
  };
  let best=null,top=0,light=null,topLight=0,all=0;
  for(let f=face(from),end=face(to);f<end;f+=3){
    const i=idx[f]*3,j=idx[f+1]*3,k=idx[f+2]*3;
    if(Math.abs(nrm[i+1])>.3)continue;
    const ux=pos[j]-pos[i],uy=pos[j+1]-pos[i+1],uz=pos[j+2]-pos[i+2],vx=pos[k]-pos[i],vy=pos[k+1]-pos[i+1],vz=pos[k+2]-pos[i+2];
    const a=Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx),key=((col[i]*255)<<16)|((col[i+1]*255)<<8)|(col[i+2]*255);
    const s=(sum.get(key)??0)+a;
    sum.set(key,s);all+=a;
    if(s>top){top=s;best=[col[i],col[i+1],col[i+2]];}
    if(s>topLight&&Math.max(col[i],col[i+1],col[i+2])>=.12){topLight=s;light=[col[i],col[i+1],col[i+2]];}
  }
  // Nearly black is the paint of the house only where it covers most of it,
  // otherwise it is boards and sheets drawn with the plaster.
  return light&&top<all/2&&Math.max(...best)<.12?light:best;
}

// `hex` is the foot measured on a photograph. Without one the foot is a
// shade darker than the wall, as most of the photographed ones are.
export function finish80(builder,plaster,foot,trim,hex){
  let main;
  const wall=()=>main===undefined?(main=mainPaint(builder.buckets.get('plasterClean'),...plaster)??[.62,.6,.55]):main;
  const fill=(key,[from,to],c,only)=>{
    const col=builder.buckets.get(key)?.col;
    if(!col)return;
    for(let i=from;i<to;i+=3)if(!only||col[i]<0){col[i]=c[0];col[i+1]=c[1];col[i+2]=c[2];}
  };
  if(foot[1]>foot[0])fill(PLINTH80,foot,hex?rgb(hex).map((v,i)=>Math.min(1.6,v/PLASTER[i])):wall().map(v=>v*.7));
  if(trim[1]>trim[0])fill(TRIM80,trim,wall().map(v=>v*.62),true);
}

export function materials80(mats){
  if(!mats?.plasterClean?.clone)return;
  mats[PLINTH80]??=Object.assign(mats.plasterClean.clone(),{name:PLINTH80});
  mats[TRIM80]??=Object.assign(mats.plasterClean.clone(),{name:TRIM80,roughness:.6});
}
