import earcut from 'earcut';
import {roofBox} from './rimava.js';

// Gymnázium Ivana Kraska. On the north side SRF1 traces three steps,
// V = 22.3, 26.9, 31.4 m. Their raw tops are 9.65, 14.45 and 16.37 m.
// Exterior pavement in this pass is at +4.7 m. The measured 9.92 m
// principal level stays in place. The outer strip and the small
// return above the entry stop at the first step, about 4.9 m above grade.
function matched(b){
  return b.i===2827&&b.p.length===35&&b.c==='commercial'&&b.rf?.m==='flat'&&
    b.h>5.6&&!b.ho?.length&&!b.airborneRoof;
}

export const gymnasiumEdge58=(b,i)=>i>=25&&i<=31&&matched(b);

export function gymnasiumRoof58(b,builder,top,key,rgb){
  if(!matched(b))return false;
  const p=b.p,base=top-b.h,low=base+4.91,high=top+.08;
  const step=p[25].map((x,i)=>(x-p[26][i])*.2675);
  const a=p[26].map((x,i)=>x+step[i]),c=p[32].map((x,i)=>x+step[i]);
  const lower=[a,...p.slice(26,33),c],upper=[...p.slice(0,26),a,c,...p.slice(32)];
  const at=([x,z],h)=>[x,h,z];
  const trim=[.34,.38,.43],warm=[.73,.62,.44];
  function wall(s,t,lo,hi,col){
    const dx=t[0]-s[0],dz=t[1]-s[1],L=Math.hypot(dx,dz);
    builder.addQuad('plasterClean',at(s,lo),at(t,lo),at(t,hi),at(s,hi),
      [0,0],[L/4,0],[L/4,(hi-lo)/4],[0,(hi-lo)/4],[-dz/L,0,dx/L],col);
  }
  function cap(ring,h){
    const idx=earcut(ring.flat());
    for(let i=0;i<idx.length;i+=3){
      const ps=idx.slice(i,i+3).map(j=>ring[j]);
      builder.addTri(key,...ps.map(p=>at(p,h)),...ps.map(([x,z])=>[x/5,z/5]),[0,1,0],rgb);
    }
  }
  cap(lower,low);
  cap(upper,high);
  // Stack near the solar strip. Pass 15 resolves the two near
  // faces and the pale cap, also visible in 1776945887.955116.
  // Position relative to wall 23. Back edges are inferred.
  const [x,z]=p[23],[u,v]=p[24],L=Math.hypot(u-x,v-z);
  const stack={x,z,dx:(u-x)/L,dz:(v-z)/L};
  roofBox(builder,stack,16.72,-3.43,top,top+2.32,1.18,1.20,'plasterClean',[.50,.35,.23]);
  roofBox(builder,stack,16.72,-3.43,top+2.32,top+2.45,1.36,1.38,'plasterClean',[.77,.74,.72]);
  // Close the two parts of the short end wall at the step.
  wall(p[25],a,b.y0-2.5,top,warm);
  wall(c,p[32],low,top,warm);
  for(let i=0;i<lower.length-2;i++){
    const s=lower[i],t=lower[i+1];
    const edgeId=25+i; // lower[1] is original vertex 26.
    const runs=lowRibbons[edgeId];
    const main=mainRibbons[edgeId];
    if(edgeId===29){
      // Projecting center entrance pavilion: two deeply recessed glazed vestibule portals (SRF1 2827_29)
      entrancePavilion(builder,s,t,b.y0-2.5,base,low,warm,trim);
    }else{
      wall(s,t,b.y0-2.5,base+.52,trim);
      if(runs&&main){
        wall(s,t,base+.52,base+1.00,warm);
        mainRibbon(builder,s,t,base+1.00,base+2.75,main,warm);
        wall(s,t,base+2.75,low-1.36,warm);
        ribbon(builder,s,t,low-1.36,low-.65,runs,warm);
        wall(s,t,low-.65,low-.36,warm);
      }else if(runs){
        wall(s,t,base+.52,low-1.36,warm);
        ribbon(builder,s,t,low-1.36,low-.65,runs,warm);
        wall(s,t,low-.65,low-.36,warm);
      }else wall(s,t,base+.52,low-.36,warm);
      wall(s,t,low-.36,low,trim);
    }
  }
  // Pass 24 resolves another ribbon at Y=12.95..13.73. Measure from
  // the top of the low wing in the same pass (9.65), avoiding GPS drift.
  const sill=low+3.30,lintel=low+4.08,open=top>lintel;
  const bands=[[0,[.61,.62,.62]],[.84,trim],[1.33,[.57,.59,.63]],[2.65,trim],
    [3.02,[.57,.59,.63]],[4.3,trim],[4.65,[.58,.59,.60]]];
  for(let i=0;i<bands.length;i++){
    const [s,color]=bands[i];
    const y=low+s,end=Math.min(top,low+(bands[i+1]?.[0]??b.h));
    if(y>=end)continue;
    if(!open||y>=lintel||end<=sill)wall(a,c,y,end,color);
    else {
      if(y<sill)wall(a,c,y,sill,color);
      if(end>lintel)wall(a,c,lintel,end,color);
    }
  }
  if(open)ribbon(builder,a,c,sill,lintel,highRuns,trim,.61);
  upper.forEach((s,i)=>wall(s,upper[(i+1)%upper.length],top,top+.42,trim));
  return true;
}

// The two low wings have a second, narrower ribbon facing the street.
// SRF1 places its sill and lintel at Y=8.29 and 9.00 in a pass where
// the coping is at Y=9.65. Use differences to that coping. The jambs are
// visible through the gaps between Y=8.34 and 8.90. No extrapolation
// through the obscured centre of wall 31 or around the entrance.
const lowRibbons={
  26:[[1.24,2.95,4.82,6.54,8.25,10.26,11.90,13.72,15.56,17.28,19,21.06,22.68]],
  31:[[5.97,7.75,9.47,11.33,13.05,14.98]]
};
// SRF1-proven tall recessed ground-floor classroom window bands (y = base+1.00..base+2.75m,
// depth 0.34m, vertical concrete/ochre fins aligned to the structural 1.8m grid).
const mainRibbons={
  26:[[1.24,2.95,4.82,6.54,8.25,10.26,11.90,13.72,15.56,17.28,19,21.06,22.68]],
  31:[[2.45,4.21,5.97,7.75,9.47,11.33,13.05,14.98,16.78,18.58,20.38,22.18,23.98,25.78,27.58,29.38]]
};
// Post axes in metres along a→c. Solid pier around 24.6 m:
// clustered returns move towards the facade by 30 cm here on both tiers.
// The top row is partially occluded. Its visible posts line up with the
// middle row, so carry those axes through the gaps. Frame widths estimated.
const highRuns=[
  [1.07,2.98,4.78,6.58,8.33,10.13,11.93,13.73,15.58,17.32,18.93,20.77,22.62,24.13],
  [25.07,26.82,28.48,30.12,32.17,33.77,35.83,37.58,39.27,40.98,42.77,44.58,
    46.58,48.48,50.02,51.73,53.68,55.43,57.23,58.98,60.93,62.48,64.23]
];

export function gymnasiumSpine65(builder,f,eave,tint){
  // The front plane is 4.595 m behind a→c. The upper glass is another
  // 0.165 m back. SRF1 places the opening at Y=14.9..15.6 in pass 24.
  const w=64.16,d=6.51,lo=eave+.26,hi=eave+.96;
  const point=(u,v)=>[f.x-f.dx*u+f.dz*v,f.z-f.dz*u-f.dx*v];
  const a=point(-w/2,d/2),c=point(w/2,d/2),b=point(w/2,-d/2),t=point(-w/2,-d/2);
  const runs=highRuns.map(q=>q.map(u=>u-.61044));
  ribbon(builder,a,c,lo,hi,runs,tint);
  function wall([x,z],[r,s],lo,hi){
    const L=Math.hypot(r-x,s-z);
    builder.addQuad('plasterClean',[x,lo,z],[r,lo,s],[r,hi,s],[x,hi,z],
      [0,0],[L/4,0],[L/4,(hi-lo)/4],[0,(hi-lo)/4],[(z-s)/L,0,(r-x)/L],tint);
  }
  for(const [m,n] of [[c,b],[b,t],[t,a]])wall(m,n,eave+.035,eave+1.53);
  wall(a,c,eave+.035,lo);
  wall(a,c,hi,eave+1.53);
  roofBox(builder,f,0,0,eave+1.53,eave+1.67,w+.18,d+.18,'anthraciteMetal');
  roofBox(builder,f,0,0,eave+1.67,eave+1.71,w+.10,d+.10,'roofFlatWhite');
}

function mainRibbon(builder,start,end,low,high,runs,tint){
  const [x,z]=start,L=Math.hypot(end[0]-x,end[1]-z);
  const dx=(end[0]-x)/L,dz=(end[1]-z)/L;
  const point=(u,y,v)=>[x+dx*u-dz*v,y,z+dz*u+dx*v];
  const normal=[-dz,0,dx];
  const depth=.34,finOut=.06;
  const quad=(key,a,b,c,d,n,rgb=null)=>builder.addQuad(key,a,b,c,d,[0,0],[1,0],[1,1],[0,1],n,rgb);
  const pane=(key,l,r,y0,y1,v,rgb)=>quad(key,point(l,y0,v),point(r,y0,v),point(r,y1,v),point(l,y1,v),normal,rgb);
  let cursor=0;
  for(const posts of runs){
    for(let j=1;j<posts.length;j++){
      const l=posts[j-1]+.11,r=posts[j]-.11;
      if(l>cursor)pane('plasterClean',cursor,l,low,high,0,tint);
      cursor=r;
      // Projecting concrete/ochre vertical fin at left post
      const fl=posts[j-1]-.11,fr=posts[j-1]+.11;
      pane('plasterClean',fl,fr,low,high,finOut,tint);
      quad('plasterClean',point(fl,low,0),point(fl,low,finOut),point(fl,high,finOut),point(fl,high,0),[-dx,0,-dz],tint);
      quad('plasterClean',point(fr,low,finOut),point(fr,low,0),point(fr,high,0),point(fr,high,finOut),[dx,0,dz],tint);
      // Deep recess reveals + dark aluminum frame + non-residential reflective shopGlass + center mullion + transom
      for(const [u,sign] of [[l,1],[r,-1]]){
        quad('plasterClean',point(u,low,0),point(u,low,-depth),point(u,high,-depth),point(u,high,0),[dx*sign,0,dz*sign],tint);
      }
      for(const [y,sign] of [[low,1],[high,-1]]){
        quad('winFrameDark',point(l,y,0),point(r,y,0),point(r,y,-depth),point(l,y,-depth),[0,sign,0]);
      }
      pane('winFrameDark',l,r,low,high,-depth);
      pane('shopGlass',l+.05,r-.05,low+.05,high-.05,.018-depth);
      const mid=(l+r)/2;
      pane('winFrameDark',mid-.028,mid+.028,low+.04,high-.04,.028-depth);
      pane('winFrameDark',l+.04,r-.04,high-.48,high-.42,.028-depth);
    }
    const last=posts[posts.length-1];
    pane('plasterClean',last-.11,last+.11,low,high,finOut,tint);
  }
  if(L>cursor)pane('plasterClean',cursor,L,low,high,0,tint);
}

function entrancePavilion(builder,start,end,yFoot,base,low,warm,trim){
  const [x,z]=start,L=Math.hypot(end[0]-x,end[1]-z);
  const dx=(end[0]-x)/L,dz=(end[1]-z)/L;
  const point=(u,y,v)=>[x+dx*u-dz*v,y,z+dz*u+dx*v];
  const normal=[-dz,0,dx];
  const quad=(key,a,b,c,d,n,rgb=null)=>builder.addQuad(key,a,b,c,d,[0,0],[1,0],[1,1],[0,1],n,rgb);
  const pane=(key,l,r,y0,y1,v,rgb)=>quad(key,point(l,y0,v),point(r,y0,v),point(r,y1,v),point(l,y1,v),normal,rgb);
  const portals=[[0.70,3.60],[4.55,Math.min(6.85,L-0.55)]];
  const y0=base+.04,y1=base+2.65,depth=.50;
  // Plinth under piers + piers between portals
  let cur=0;
  for(const [l,r] of portals){
    pane('plasterClean',cur,l,yFoot,base+.52,0,trim);
    pane('plasterClean',cur,l,base+.52,y1,0,warm);
    // Deep recessed glazed vestibule portal
    for(const [u,sign] of [[l,1],[r,-1]]){
      quad('plasterClean',point(u,y0,0),point(u,y0,-depth),point(u,y1,-depth),point(u,y1,0),[dx*sign,0,dz*sign],warm);
    }
    quad('winFrameDark',point(l,y1,0),point(r,y1,0),point(r,y1,-depth),point(l,y1,-depth),[0,-1,0]);
    pane('shopGlass',l,r,y0,y1,-depth);
    // Dark aluminum door stiles + transom at y = base + 2.15m
    const mid=(l+r)/2;
    for(const sx of [l+.03,l+(r-l)*.28,mid,r-(r-l)*.28,r-.03]){
      pane('winFrameDark',sx-.028,sx+.028,y0,y1,.02-depth);
    }
    pane('winFrameDark',l,r,base+2.12,base+2.18,.025-depth);
    cur=r;
  }
  pane('plasterClean',cur,L,yFoot,base+.52,0,trim);
  pane('plasterClean',cur,L,base+.52,y1,0,warm);
  // Solid upper fascia + projecting canopy lip (+0.35m) + top trim coping
  pane('plasterClean',0,L,y1,low-.36,0,warm);
  pane('plasterClean',0,L,y1,y1+.20,.35,warm);
  quad('plasterClean',point(0,y1,0),point(L,y1,0),point(L,y1,.35),point(0,y1,.35),[0,-1,0],warm);
  quad('plasterClean',point(0,y1+.20,.35),point(L,y1+.20,.35),point(L,y1+.20,0),point(0,y1+.20,0),[0,1,0],warm);
  pane('plasterClean',0,L,low-.36,low,0,trim);
}

function ribbon(builder,start,end,low,high,runs,tint,depth=.18){
  const [x,z]=start,L=Math.hypot(end[0]-x,end[1]-z);
  const dx=(end[0]-x)/L,dz=(end[1]-z)/L;
  const point=(u,y,v)=>[x+dx*u-dz*v,y,z+dz*u+dx*v];
  const normal=[-dz,0,dx];
  const quad=(key,a,b,c,d,n,rgb=null)=>builder.addQuad(key,a,b,c,d,
    [0,0],[1,0],[1,1],[0,1],n,rgb);
  const pane=(key,l,r,y0,y1,v,rgb)=>quad(key,point(l,y0,v),point(r,y0,v),
    point(r,y1,v),point(l,y1,v),normal,rgb);
  // One uninterrupted strip of wall between consecutive runs.
  let cursor=0;
  for(const posts of runs)for(let j=1;j<posts.length;j++){
    const l=posts[j-1]+.105,r=posts[j]-.105;
    pane('plasterClean',cursor,l,low,high,0,tint);
    cursor=r;
    // The recess and frame depths are estimated from the offset of
    // individual uprights to the band below. The wall is open here.
    for(const [u,sign] of [[l,1],[r,-1]]){
      quad('plasterClean',point(u,low,0),point(u,low,-depth),point(u,high,-depth),
        point(u,high,0),[dx*sign,0,dz*sign],tint);
    }
    for(const [y,sign] of [[low,1],[high,-1]]){
      quad('winFrameDark',point(l,y,0),point(r,y,0),point(r,y,-depth),point(l,y,-depth),[0,sign,0]);
    }
    pane('winFrameDark',l,r,low,high,-depth);
    pane('winGlassModern',l+.05,r-.05,low+.05,high-.05,.015-depth);
  }
  pane('plasterClean',cursor,L,low,high,0,tint);
}
