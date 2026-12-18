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
    wall(s,t,base+.52,low-.36,warm);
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
