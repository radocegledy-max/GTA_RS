import {Color} from 'three';

// #6193. An uninterrupted ridge across both west and east ends,
// and a second ridge running down the projecting wing to the south.
// Register the HRES image to each eave, without moving the BU walls.
export function isGables127(b){
  return b.i===6193&&b.west==='bu/56271BC1-BA6F-4BD3-B2EC-15EEB79C7805'&&
    b.c==='house'&&b.rf?.m==='hip'&&b.p.length===10&&b.rf.e?.length===10&&
    b.p[0][0]===-2500.23&&b.rf.e[9][1]===-390.848;
}
export function gables127(b,builder,v,top,rise,key,rgb,slope){
  const [x,y,z]=v[9],dx=v[2][0]-v[1][0],dz=v[2][2]-v[1][2];
  const tx=dx/Math.hypot(dx,dz),tz=dz/Math.hypot(dx,dz);
  const along=([a,,c])=>(a-x)*tx+(c-z)*tz;
  const depth=([a,,c])=>(c-z)*tx-(a-x)*tz;
  const start=Math.min(...[v[9],v[0],v[1],v[2]].map(depth));
  const size=(depth(v[7])-start)/108,width=along(v[2])/180,h=top+rise-y;
  const station=q=>(depth(q)-start)/size;
  const north=t=>h*t/48,south=t=>h*(108-t)/60;
  const shift=(q,g)=>[q[0],y+g,q[2]];
  const at=(s,t,g)=>{
    const l=s*width,d=t*size+start;
    return [x+tx*l-tz*d,y+g,z+tz*l+tx*d];
  };
  const cut=(a,b,t,g)=>{
    const k=(t-station(a))/(station(b)-station(a));
    return shift(a.map((p,i)=>p+k*(b[i]-p)),g);
  };
  const W=cut(v[9],v[8],48,h),E=cut(v[2],v[3],48,h);
  const A=at(136,57,south(57)),B=cut(v[4],v[5],108,0);
  const k=(136*width-along(v[6]))/(along(v[5])-along(v[6]));
  const F=shift(v[6].map((p,i)=>p+k*(v[5][i]-p)),south(57));
  const e=v.slice(0,10).map((q,i)=>{
    if([9,0,1,2].includes(i))return shift(q,north(station(q)));
    if([3,4,8].includes(i))return shift(q,Math.max(0,south(station(q))));
    return q;
  });
  const paint=new Color(b.x).toArray();
  const wall=(p,q,r,n)=>builder.addTri('plasterClean',p,q,r,
    [0,0],[.5,0],[.25,.25],n,paint,true);
  slope(builder,key,[E,W,e[9],e[0],e[1],e[2]],rgb);
  slope(builder,key,[W,E,e[3],e[4],B,A,e[7],e[8]],rgb);
  slope(builder,key,[A,F,e[6],e[7]],rgb);
  slope(builder,key,[A,F,e[5],B],rgb);
  wall(e[5],e[6],F,[-tz,0,tx]);
  const chain=[e[8],W,e[9],e[0],e[1],e[2],E,e[3],e[4],B];
  for(let i=1;i<chain.length;i++){
    const p=chain[i-1],q=chain[i];
    const len=Math.hypot(q[0]-p[0],q[2]-p[2]);
    const n=[(q[2]-p[2])/len,0,(p[0]-q[0])/len];
    if(p[1]>y+.000001)wall(p,shift(p,0),q,n);
    if(q[1]>y+.000001)wall(shift(p,0),shift(q,0),q,n);
  }
  // The north pair has a bright upper margin. Aerial resolution
  // distinguishes colour and placement but not the use of each field.
  const west=(s,t)=>south(57)*(s*width-along(e[7]))/(136*width-along(e[7]));
  const east=(s,t)=>south(57)*(along(B)-s*width)/(along(B)-136*width);
  const light=[.79,.93,.97];
  const mark=(l,r,t,u,face,offset,col)=>{
    const height=face===north||face===south?(_,t)=>face(t):face;
    const a=(height(l,t)-height(r,t))/((r-l)*width);
    const c=(height(l,t)-height(l,u))/((u-t)*size);
    const n=[tx*a-tz*c,1,tz*a+tx*c].map(g=>g/Math.hypot(1,a,c));
    const point=(s,t)=>at(s,t,height(s,t)+offset);
    builder.addQuad('plasterClean',point(l,t),point(r,t),point(r,u),point(l,u),
      [0,0],[.1,0],[.1,.12],[0,.12],n,col,true);
  };
  for(const s of [79.7,112.3]){
    mark(s,s+8,12.6,23.2,north,.035,[.075,.143,.20]);
    mark(s,s+8,12.8,16,north,.054,light);
  }
  mark(43.6,52.7,78.8,92,south,.035,[.38,.60,.71]);
  mark(75.8,83.8,81,93,south,.035,[.19,.25,.30]);
  mark(77.1,82.8,83,89.5,south,.052,[.085,.137,.178]);
  mark(104.7,111.7,94.7,102.8,west,.035,light);
  mark(154.5,164.5,96,104.7,east,.035,light);
}
