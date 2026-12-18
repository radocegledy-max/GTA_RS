import earcut from 'earcut';

// Gymnázium Ivana Kraska. On the north side SRF1 traces three steps,
// V = 22.3, 26.9, 31.4 m. Their raw tops are 9.65, 14.45 and 16.37 m.
// Exterior pavement in this pass is at +4.7 m. The existing upper rows
// and 9.92 m principal level stay in place. The outer strip and the small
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
  // Close the two parts of the short end wall at the step.
  wall(p[25],a,b.y0-2.5,top,warm);
  wall(c,p[32],low,top,warm);
  for(let i=0;i<lower.length-2;i++){
    const s=lower[i],t=lower[i+1];
    wall(s,t,b.y0-2.5,base+.52,trim);
    const runs=lowRibbons[25+i]; // lower[1] is original vertex 26.
    if(runs){
      wall(s,t,base+.52,low-1.36,warm);
      renderLowRibbon(builder,s,t,low,runs,warm);
      wall(s,t,low-.65,low-.36,warm);
    }else wall(s,t,base+.52,low-.36,warm);
    wall(s,t,low-.36,low,trim);
  }
  // The long wall behind the low roof carries continuous bands. The
  // scan resolves the courses, but not individual openings in this bay.
  const bands=[[0,[.61,.62,.62]],[.84,trim],[1.33,[.57,.59,.63]],[2.65,trim],
    [3.02,[.57,.59,.63]],[4.3,trim],[4.65,[.58,.59,.60]]];
  for(let i=0;i<bands.length;i++){
    const [s,color]=bands[i];
    const y=low+s;
    if(y<top)wall(a,c,y,Math.min(top,low+(bands[i+1]?.[0]??b.h)),color);
  }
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
function renderLowRibbon(builder,start,end,coping,runs,tint){
  const [x,z]=start,L=Math.hypot(end[0]-x,end[1]-z);
  const dx=(end[0]-x)/L,dz=(end[1]-z)/L;
  const point=(u,y,v)=>[x+dx*u-dz*v,y,z+dz*u+dx*v];
  const low=coping-1.36,high=coping-.65;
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
      quad('plasterClean',point(u,low,0),point(u,low,-.18),point(u,high,-.18),
        point(u,high,0),[dx*sign,0,dz*sign],tint);
    }
    for(const [y,sign] of [[low,1],[high,-1]]){
      quad('winFrameDark',point(l,y,0),point(r,y,0),point(r,y,-.18),point(l,y,-.18),[0,sign,0]);
    }
    pane('winFrameDark',l,r,low,high,-.18);
    pane('winGlassModern',l+.05,r-.05,low+.05,high-.05,-.165);
  }
  pane('plasterClean',cursor,L,low,high,0,tint);
}
