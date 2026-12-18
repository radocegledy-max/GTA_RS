import {Color,Group} from 'three';
import {localFacade47} from './retail47.js';

const color=hex=>new Color('#'+hex).toArray();
const sand=color('c7c5c0'),frame=color('91989e'),steel=color('818792');
const blue=color('38577f'),dark=color('363f4b'),silver=color('bbc5d2');
const plan=[[341,-153.9],[323.7,-167.9],[307.9,-148.1],[325.2,-134.3]];
function matches(b){
  return b?.i===2105&&b.c==='commercial'&&b.p?.length===4&&!b.ho?.length&&
    b.p.every(([x,z],i)=>Math.hypot(x-plan[i][0],z-plan[i][1])<.01);
}

// SRF1 pass 44. Four spans between substantial vertical piers on each
// long side. Only the exposed parts of the rows are directly visible.
// The far lower wall is obscured. Keep the end towards the road blind.
function flanks(f,stacks,scale){
  const down=[0,-1,0],up=[0,1,0];
  const depth=stacks?-.34:-.18;
  const plaster=(l,r,s,t)=>f.face(l,r,s,t,0,sand);
  for(const [l,r] of [[0,1.12],[6.38,7.15],[12.35,13.07],[18.33,19.09],[24.05,f.L]])
    plaster(l,r,-3,8.48*scale);
  for(const [l,r] of [[1.12,6.38],[7.15,12.35],[13.07,18.33],[19.09,24.05]]){
    plaster(l,r,-3,2.77*scale);
    plaster(l,r,4.14*scale,4.93*scale);
    plaster(l,r,8.17*scale,8.48*scale);
    for(const [lo,hi] of [[2.77,4.14],[4.93,8.17]]){
      const s=lo*scale,t=hi*scale;
      f.side(l,s,t,depth,0,1,steel);
      f.side(r,s,t,depth,0,-1,steel);
      f.slab(l,r,s,depth,0,up,frame);
      f.slab(l,r,t,depth,0,down,steel);
      f.face(l,r,s,t,depth,null,'shopGlass');
      for(let j=0;j<=5;j++){
        const u=l+.036+(r-l-.072)*j/5;
        f.face(u-.036,u+.036,s,t,depth+.025,frame);
      }
      for(const y of [s,t-.06,...(lo>4?[s+.42*(t-s)]:[])])
        f.face(l,r,y,y+.06,depth+.032,frame);
    }
  }
  f.box(0,f.L,4.27*scale,4.58*scale,-.015,.08,steel);
}

// The glass lantern runs across, not along, the long wall. SRF1
// sections 44 and 30 put its gables at V=.25 and V=13.1. The ten
// divisions per side are estimated from the GKÚ/NLC orthophoto.
function lantern(bld,f,k){
  const mid=4.75,left=2.84,right=6.66,start=.25,end=13.11;
  const pt=(x,z,h)=>f.p(x,h*k,-z);
  const height=x=>12.32-Math.abs(x-mid)*2.02/1.91;
  for(const x of [left,right])f.side(x,10.06*k,10.3*k,-end,-start,x<mid?-1:1,steel);
  for(const z of [start,end]){
    const n=z===start?f.n:f.n.map(t=>-t);
    const a=pt(left,z,10.3),b=pt(right,z,10.3);
    bld.addTri('plasterClean',a,b,pt(mid,z,12.32),[0,0],[1,0],[.5,.5],n,silver);
    bld.addQuad('plasterClean',a,b,pt(right,z,10.06),pt(left,z,10.06),
      [0,0],[1,0],[1,1],[0,1],n,frame);
  }
  for(const side of [-1,1]){
    const strip=(x,z,dh=0)=>pt(x,z,height(x)+dh);
    const n=[side*f.a*2.02*k,1.91,side*f.c*2.02*k],len=Math.hypot(...n);
    const surface=(l,r,a,b,d,key,col)=>bld.addQuad(key,
      strip(l,a,d),strip(r,a,d),strip(r,b,d),strip(l,b,d),
      [0,0],[1,0],[1,1],[0,1],n.map(t=>t/len),col);
    surface(mid,mid+side*1.91,start,end,0,'plasterClean',silver);
    const step=(end-start)/10;
    for(let i=0;i<10;i++)surface(mid+side*.07,mid+side*1.84,
      start+i*step+.045,start+(i+1)*step-.045,.016,'shopGlass',null);
  }
}

// The BU height is the model edit datum. The outer blue fascia is
// vertical to 9.23, then slopes back to the flat roof at about 10.2.
export function renderHurbanova2629(b,builder,base,roofKey,roofRgb){
  if(!matches(b)||b.rf?.m!=='flat'||b.airborneRoof||b.h<5)return false;
  const k=b.h/9.27;
  const frames=b.p.map((_,j)=>localFacade47(b,j,builder,base));
  for(const [i,f] of frames.entries()){
    if(i===1||i===3)flanks(f,i===3,k);
    else f.face(0,f.L,-3,8.48*k,0,sand);
    if(i===2){
      // Three small dark fixtures on the otherwise solid end.
      for(const [u,y,w,h] of [[2.68,4,.63,.66],[16.92,3.91,.54,.35],[17.65,2.19,.51,.34]])
        f.box(u-w/2,u+w/2,(y-h/2)*k,(y+h/2)*k,-.018,.069,dark);
    }
    const d=i===3?.64:.84;
    const j=(i+1)%4,left=frames[(i+3)%4],right=frames[j];
    const start=f.p(0,8.43*k,0),end=f.p(f.L,8.43*k,0);
    const corner=(at,adj,dist)=>at.map((a,v)=>a+f.n[v]*d+adj.n[v]*dist);
    const a=corner(start,left,i===0?.64:.84),c=corner(end,right,i===2?.64:.84);
    const high=([x,,z],h)=>[x,base+h*k,z];
    const quad=(key,vs,n,paint)=>builder.addQuad(key,...vs,[0,0],[f.L/4,0],[f.L/4,.3],[0,.3],n,paint);
    quad('plasterClean',[start,end,c,a],[0,-1,0],dark);
    quad('plasterClean',[a,c,high(c,9.23),high(a,9.23)],f.n,blue);
    quad('plasterClean',[high(a,9.23),high(c,9.23),high(end,10.19),high(start,10.19)],null,silver);
  }
  const pos=i=>[b.p[i][0],base+10.19*k,b.p[i][1]],uv=i=>b.p[i].map(v=>v/4);
  for(const [i,j,l] of [[0,1,2],[0,2,3]])
    builder.addTri(roofKey,pos(i),pos(j),pos(l),uv(i),uv(j),uv(l),[0,1,0],roofRgb);
  lantern(builder,frames[3],k);
  return true;
}

// The three separate steel shafts stand outside the cadastral ring.
// Local U, outward distance, radius, observed top, branch centre,
// branch radius. The bevel and the thickness of the lips are estimates.
const stacks=[
  [13.81,3.39,.815,21.71,6.99,.5],
  [16.74,3.36,.779,21.71,6.83,.35],
  [19.65,3.28,.823,21.87,6.75,.34]
];
const parts=24;
export function courtyardFlues(b,Builder,mats,dem,grid){
  if(!matches(b))return null;
  const group=new Group();
  group.name='Komíny pri objekte 2629';
  const base=b.yg+.14;
  for(const [index,[u,d,r,tip,y,rp]] of stacks.entries()){
    const out=new Builder(),f=localFacade47(b,3,out,base);
    const [x,z]=f.at(u,d),bottom=dem.surfaceAt(x,z)-base-.34;
    const point=(angle,r,y)=>[x+r*Math.cos(angle),base+y,z+r*Math.sin(angle)];
    const quad=(A,B,C,D,n,col)=>out.addQuad('plasterClean',A,B,C,D,[0,0],[.22,0],[.22,1],[0,1],n,col);
    const ring=[];
    for(let j=0;j<parts;j++){
      const a=2*Math.PI*j/parts,t=2*Math.PI*(j+1)/parts,m=(a+t)/2;
      const n=[Math.cos(m),0,Math.sin(m)];
      const line=(lo,hi,r1,r2,col,N=n)=>quad(point(a,r1,lo),point(t,r1,lo),point(t,r2,hi),point(a,r2,hi),N,col);
      line(bottom,16.91,r,r,silver);
      line(16.91,20.06,r,r,steel);
      line(20.06,20.3,r,r+.11,frame,null);
      line(20.3,tip,r+.11,r+.11,blue);
      line(tip,tip,r+.11,r-.09,frame,[0,1,0]);
      line(tip,16.91,r-.09,r-.09,dark,n.map(v=>-v));
      out.addTri('plasterClean',point(a,r-.09,16.91),point(t,r-.09,16.91),point(a,0,16.91),
        [0,0],[1,0],[.5,1],[0,1,0],dark);
      const pipe=(t,v)=>f.p(u+rp*Math.cos(t),y+rp*Math.sin(t),v);
      quad(pipe(a,-.42),pipe(t,-.42),pipe(t,d),pipe(a,d),
        [f.a*Math.cos(m),Math.sin(m),f.c*Math.cos(m)],frame);
      const [px,,pz]=point(a,r,0);
      ring.push([px,pz]);
    }
    // Collision follows only the ground contact. Leave the space
    // under each high horizontal branch and between shafts open.
    grid?.addPolygon(ring);
    const obj=out.buildMeshes(mats,true,true);
    obj.name='Komín '+(index+1);
    obj.userData={buildingId:b.i,shaft:index+1,p:ring,yg:b.yg,h:tip,radius:r};
    group.add(obj);
  }
  return group;
}
