// v61: what the photo crops of the house Tehlová 12 add to the scan
// (house1635_60.js): bare aerated blocks over a brick ground storey, open
// timber gables over the wall plate, joist heads in two walls. Data and the
// list of what no crop shows: house1635-61.json.
import {Color} from 'three';
import data from '../data/house1635-61.json' with {type:'json'};

export const photo61=data;
const timber=new Color(data.colors.timber.hex).toArray();
const E=1,quad=(builder,P,Q,R,Z,n,rgb)=>builder.addQuad('plasterClean',P,Q,R,Z,[0,0],[1,0],[1,1],[0,1],n,rgb);

// at(s,t,h) -> point; blocks west and east with s and t ranges.
export function extras61(builder,at,{west,east,roofAt,gap}){
  const g=data.gables,y=g.plate;
  // Attic floor on the wall plate: the open gables show it from outside.
  for(const k of [west,east])quad(builder,at(k.s[0],k.t[0],y),at(k.s[0],k.t[1],y),at(k.s[1],k.t[1],y),at(k.s[1],k.t[0],y),[0,1,0],timber);
  // Posts of the east gable, from the plate to the rafters.
  const r=g.posts.size/2;
  for(const s of g.posts.east){
    const t=east.t[1]-r-.02,top=roofAt(east,s)-gap;
    const c=[[s-r,t-r],[s+r,t-r],[s+r,t+r],[s-r,t+r]];
    for(let i=0;i<4;i++){
      const [a,b]=[c[i],c[(i+1)%4]],n=[[0,0,0],[0,0,0]];
      const P=at(a[0],a[1],y),Q=at(b[0],b[1],y),m=at((a[0]+b[0])/2,(a[1]+b[1])/2,y),o=at(s,t,y);
      quad(builder,P,Q,[Q[0],Q[1]+top-y,Q[2]],[P[0],P[1]+top-y,P[2]],[m[0]-o[0],0,m[2]-o[2]].map(v=>v/r),timber);
    }
  }
  // Joist heads: small timber ends flush in the wall.
  const j=data.joists,[w,h]=j.size;
  const row=(t,s0,s1,dir)=>{
    const n=Math.floor((s1-s0-.4)/j.step);
    for(let i=0;i<=n;i++){
      const s=s0+.2+(s1-s0-.4-n*j.step)/2+i*j.step,d=t+dir*.03;
      quad(builder,at(s-w/2,d,j.h-h/2),at(s+w/2,d,j.h-h/2),at(s+w/2,d,j.h+h/2),at(s-w/2,d,j.h+h/2),at(0,dir,0).map((v,q)=>v-at(0,0,0)[q]),timber);
    }
    return n+1;
  };
  return row(east.t[1],east.s[0],east.s[1],E)+row(west.t[1],east.s[1],west.s[1],E);
}
