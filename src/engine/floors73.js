// v73: storeys, wall heads and roofs of buildings that the street views of
// 2026 show clearly (whole houses seen from the road, read by a person) and
// the state airborne scan measures (DMP 1.0 / DMR 5.0, ÚGKK SR, CC BY 4.0,
// flown 2019-2020). Every entry of src/data/floors73.json belongs to one
// building; scripts/podlazia73/ makes the file.
//   n     storeys of the walls on the photograph (without an attic)
//   r     roof as planes of the scan, in the format of roof-fixes67b.json;
//         drop: flags of an earlier renderer whose roof the scan contradicts
//   flat  level of a flat roof read on the photograph and in the scan
//   at    windows in gables above the eave: [edge, left, sill, right, head]
//   ov    0: no eaves overhang (an advertising surface or a neighbour)
//   est   1: a height estimated from the photograph (the house was rebuilt
//         after the flight), not measured
import {TRIM80,trim80,soffit80} from './bases80.js';
import stored from '../data/floors73.json' with {type:'json'};
import {applyRoofFix53} from './roofFixes53.js';

const data=()=>globalThis.__floors73??stored;
export const floors73=stored.houses;

// ---- models: just after useRoofFixes67()
export function useFloors73(models){
  let count=0;
  for(const b of models){
    const f=data().houses[b.partOf??b.i];
    if(!f)continue;
    count++;
    if(f.n!=null)b.floors73=f.n;
    if(b.partOf!=null||b.surveyWings){for(const p of b.surveyWings??[])if(f.n!=null)p.floors73=f.n;continue;}
    if(f.at)b.attic73=f.at;
    if(f.ov===0)b.noEaves73=true;
    if(f.est)b.estimate73=true;
    if(f.p0&&(b.p.length!==f.np||Math.hypot(b.p[0][0]-f.p0[0],b.p[0][1]-f.p0[1])>.02))continue;
    if(f.r)useRoof(b,f.r);
    else if(f.flat!=null){
      for(const key of [...dropped,...f.drop??[]])delete b[key];
      setHeight(b,f.flat);
      delete b.rise;delete b.surveyRidge;
      b.rf={m:'flat'};
    }
  }
  return count;
}
const dropped=['roof46','roofMesh44','roofMesh45','cloudRoof90','airborneRoof','garageGable','sectionEave','roofMesh53','roofFix53','roofFix67','garageSlope','westRise','aerialShift'];
function setHeight(b,h){
  // Measured openings stay in metres above the street, whatever the wall
  // head does (houseLayout() scales them by this datum).
  if(b.sectionWindows)b.measuredEave47=h;
  b.calibrated=false;
  b.was73=b.h;
  b.h=h;
  b.estimate={source:'aerial',h};
}
function useRoof(b,r){
  // Chimneys measured in round 67 stay.
  const ch=b.roofFix67?.ch;
  for(const key of [...dropped,...r.drop??[]])delete b[key];
  if(r.m)applyRoofFix53(b,{m:r.m,c:r.c});
  const v=[],t=[],steep=[],count=r.t.length/3;
  for(let i=0;i<r.v.length;i+=3)v.push([r.v[i],r.v[i+1],r.v[i+2]]);
  for(let i=0;i<count;i++){t.push([r.t[3*i],r.t[3*i+1],r.t[3*i+2]]);steep.push(i>=count-r.n?1:0);}
  snap(b.p,v);
  b.roofMesh53={v,t,steep};
  if(ch?.length)b.roofFix67={v:r.v,t:r.t,n:r.n,ch};
  b.rf={m:'hip',e:b.p};
  setHeight(b,r.h);
  b.sectionEave=r.h;
  b.body73=r.h>Math.min(...v.map(q=>q[2]))+.02;
  b.surveyRidge=Math.max(...v.map(q=>q[2]));
  b.rise=b.surveyRidge-r.h;
}
export function snap(p,v){
  for(const q of v)for(let i=0;i<p.length;i++){
    const [x,z]=p[i],[a,c]=p[(i+1)%p.length],len=Math.hypot(a-x,c-z);
    if(len<.01)continue;
    const tx=(a-x)/len,tz=(c-z)/len,dx=q[0]-x,dz=q[1]-z,t=dx*tx+dz*tz,off=dx*tz-dz*tx;
    if(Math.abs(off)>2e-4||Math.abs(off)<1e-9||t<-2e-4||t>len+2e-4)continue;
    const u=Math.max(0,Math.min(len,t));
    q[0]=x+tx*u;q[1]=z+tz*u;
    break;
  }
}

// ---- rows of generated windows
// Centre and height of the windows of every storey on a wall of height h.
// One storey: sill and head follow the wall head as they do on the 363
// windows measured on read one-storey houses (sill 1.49 m and head 2.71 m
// under an eave of 3.25 m, 2.10 and 3.66 m under 5.25 m): a high wall is a
// raised ground floor, not a second row.
export function rows73(b,base,old){
  if(b.floors73==null)return null;
  const h=b.h,n=b.floors73-(base>0?1:0);
  if(n<=0)return [];
  if(n===1&&base===0){
    if(h<2.15)return [];
    if(h<3.25){
      const top=Math.min(h-.32,2.71),sill=Math.max(.9,top-1.22);
      return [[(sill+top)/2,top-sill]];
    }
    const sill=1.49+Math.min(3.2,h-3.25)*.3,top=Math.min(h-.36,2.71+Math.min(3.2,h-3.25)*.47);
    return [[(sill+top)/2,top-sill]];
  }
  const span=h-base;
  if(span/n<1.95)return null;
  // Storeys of a house, 3.3 m at most, hang from the eave; what is left is
  // the base. Shops and public buildings have tall storeys.
  const period=b.c==='house'?Math.min(3.3,span/n):span/n,foot=h-period*n;
  return Array.from({length:n},(_,k)=>[foot+period*k+Math.min(period*.558,2.02),Math.min(period*.52,old?1.92:1.42)]);
}

// ---- walls that carry more than the common wall head
// Height of the roof contour along edge i above the wall head of the
// building: [[u, lift], ...] sorted by u.
export function contour73(b,i){
  const mesh=b.roofMesh53;
  if(!mesh)return [];
  const [x,z]=b.p[i],[a,c]=b.p[(i+1)%b.p.length],len=Math.hypot(a-x,c-z),tx=(a-x)/len,tz=(c-z)/len,out=[];
  for(const [px,pz,y] of mesh.v){
    const dx=px-x,dz=pz-z,t=dx*tx+dz*tz;
    if(Math.abs(dx*tz-dz*tx)<2e-5&&t>=-2e-5&&t<=len+2e-5)out.push([t,y-b.h]);
  }
  return out.sort((p,q)=>p[0]-q[0]);
}
const STEP=.35;
// Parts of the wall with their own head [from, to, lift]; null = one plain wall.
// Only houses that were read take them; the others keep their one head.
// The head of a house with a low annex is that of its main body, the walls
// of the annex then have a negative lift.
export function wallParts73(b,i,L,measured,party=false){
  if(party&&!b.body73)return null;
  if(!b.roofMesh53||b.c!=='house'||b.floors73==null&&!b.body73||!b.body73&&L<1.2)return null;
  const cut=contour73(b,i);
  if(cut.length<2)return null;
  const least=.3;
  // A measured wall head is the underside of the eaves; the plane of the
  // roof crosses the wall higher, see eaves73().
  const eaves=b.roofFix67?.keep&&!(cut.some(q=>q[1]>1.25));
  if(eaves)return null;
  const runs=[];
  for(let k=1;k<cut.length;k++){
    const [l,p]=cut[k-1],[r,q]=cut[k];
    if(r-l<.02)continue;
    const low=Math.min(p,q),last=runs.at(-1);
    if(last&&Math.abs(last[2]-low)<STEP*2&&Math.abs(last[3]-Math.max(p,q))<4){last[1]=r;last[2]=Math.min(last[2],low);}
    else runs.push([l,r,low,Math.max(p,q)]);
  }
  if(!runs.length)return null;
  let parts=runs.map(([l,r,y])=>[l,r,y>=least||y<-.02?y:0]);
  // Narrow parts carry no window of their own.
  for(let k=0;k<parts.length&&parts.length>1;k++){
    if(parts[k][1]-parts[k][0]>=1.6)continue;
    const near=[parts[k-1],parts[k+1]].filter(Boolean).filter(q=>q[2]<=parts[k][2]+1e-6).sort((p,q)=>q[2]-p[2])[0];
    if(!near)continue;
    near[0]=Math.min(near[0],parts[k][0]);near[1]=Math.max(near[1],parts[k][1]);
    parts.splice(k--,1);
  }
  parts[0][0]=0;parts.at(-1)[1]=L;
  for(let k=1;k<parts.length;k++)parts[k][0]=parts[k-1][1];
  if(measured){
    // A measured row belongs to the whole wall.
    const low=Math.min(...parts.map(q=>q[2]));
    parts=[[0,L,low]];
  }
  return parts.some(q=>q[2])?parts:null;
}
// Windows of the parts; measured windows stay where they were measured.
export const partBays73=(b,parts,measured,plan)=>parts.flatMap((q,k)=>
  plan(q[2]?measured?{...b,top73:b.h+q[2]}:{...b,h:b.h+q[2]}:b,q,q[1]-q[0],k)
    .map(c=>parts.length>1?{...c,l:c.l+q[0],r:c.r+q[0]}:c));

// ---- eaves over a measured wall head
// The roof of the scan crosses the wall plane above the wall head measured
// from the street: the slope runs on past the wall and its lower edge hangs
// where the head was measured. Returns the edges whose trim it draws.
export function eaves73(b,yTop,vertices,walls,pitch,builder){
  const done=new Set(),mesh=b.roofMesh53;
  if(!mesh||b.noEaves73||!b.roofFix67?.keep||b.c!=='house')return done;
  const P=b.p,n=P.length,base=yTop-b.h;
  let area=0;
  P.forEach(([x,z],i)=>{const [a,c]=P[(i+1)%n];area+=x*c-a*z;});
  const segs=[];
  for(let i=0;i<n;i++){
    const [x,z]=P[i],[a,c]=P[(i+1)%n],len=Math.hypot(a-x,c-z),wall=walls?.[i];
    if(len<.7||!wall?.exposed||(b.f?.[i]&1)||(wall.clear??99)<1.6||wall.parts73)continue;
    const tx=(a-x)/len,tz=(c-z)/len,nx=-tz,nz=tx;
    const on=k=>{const [px,pz]=mesh.v[k],dx=px-x,dz=pz-z,t=dx*tx+dz*tz;return Math.abs(dx*tz-dz*tx)<2e-5&&t>=-2e-5&&t<=len+2e-5?t:null;};
    mesh.t.forEach((tri,m)=>{
      if(mesh.steep[m])return;
      const hit=tri.map(on),at=[0,1,2].filter(k=>hit[k]!=null);
      if(at.length!==2)return;
      const [p,q]=at.sort((k,l)=>hit[k]-hit[l]).map(k=>vertices[tri[k]]),r=vertices[tri[3-at[0]-at[1]]];
      const [l,g]=at.map(k=>hit[k]);
      if(g-l<.3)return;
      // Slope along the wall and outwards.
      const along=(q[1]-p[1])/(g-l),t=(r[0]-x)*tx+(r[2]-z)*tz,d=(r[0]-x)*nx+(r[2]-z)*nz;
      const out=(r[1]-p[1]-along*(t-l))/d;
      if(Math.abs(along)>.12||out>-.18)return;
      const gap=(p[1]+q[1])/2-yTop;
      if(gap<.06)return;
      segs.push({i,l,g,p,q,along,out,gap,n:[nx,nz],t:[tx,tz],d:Math.min(.95,gap/-out),len});
    });
  }
  if(!segs.length)return done;
  segs.sort((p,q)=>p.i-q.i||p.l-q.l);
  const total=segs.reduce((s,q)=>s+q.g-q.l,0);
  const depth=segs.reduce((s,q)=>s+q.d*(q.g-q.l),0)/total;
  if(depth<.08)return done;
  for(const s of segs)s.D=Math.min(depth,s.d*1.3);
  // Where the slope would still end well above the measured head, the two do not
  // belong together (a flat upper slope, a head read on another part of the house):
  // the roof edge of the scan holds and gets ordinary short eaves.
  for(const s of segs)if(s.gap+s.out*s.D>.6)s.D=Math.min(s.D,.3);
  const at=(s,u,d)=>[P[s.i][0]+s.t[0]*u+s.n[0]*d,s.p[1]+s.along*(u-s.l)+s.out*d,P[s.i][1]+s.t[1]*u+s.n[1]*d];
  // Meeting of the eaves of two walls in the corner between them.
  const corner=(s,o)=>{
    const det=s.n[0]*o.n[1]-s.n[1]*o.n[0];
    if(Math.abs(det)<.2)return null;
    const [cx,cz]=P[o.i],x=(s.D*o.n[1]-o.D*s.n[1])/det,z=(s.n[0]*o.D-o.n[0]*s.D)/det;
    const u=(cx+x-P[s.i][0])*s.t[0]+(cz+z-P[s.i][1])*s.t[1],w=(cx+x-P[o.i][0])*o.t[0]+(cz+z-P[o.i][1])*o.t[1];
    const y=(at(s,u,s.D)[1]+at(o,w,o.D)[1])/2;
    return [cx+x,y,cz+z];
  };
  const quad=(key,a,q,r,s,normal,rgb)=>builder.addQuad(key,a,q,r,s,[0,0],[1,0],[1,1],[0,1],normal,rgb);
  segs.forEach((s,k)=>{
    const prev=segs.find(o=>o!==s&&((o.i===s.i&&Math.abs(o.g-s.l)<1e-4)||(s.l<1e-4&&(o.i+1)%n===s.i&&o.g>o.len-1e-4)));
    const next=segs.find(o=>o!==s&&((o.i===s.i&&Math.abs(o.l-s.g)<1e-4)||(s.g>s.len-1e-4&&(s.i+1)%n===o.i&&o.l<1e-4)));
    const a=(prev&&prev.i!==s.i&&corner(prev,s))||at(s,s.l,s.D),c=(next&&next.i!==s.i&&corner(s,next))||at(s,s.g,s.D);
    pitch(s.p,s.q,c);pitch(s.p,c,a);
    const low=q=>[q[0],q[1]-.09,q[2]],wallAt=(u,y)=>[P[s.i][0]+s.t[0]*u,y,P[s.i][1]+s.t[1]*u],N=[s.n[0],0,s.n[1]];
    quad(TRIM80,low(a),low(c),c,a,N,trim80(b));
    if(b.finish80)soffit80(builder,wallAt(s.l,low(a)[1]),wallAt(s.g,low(c)[1]),low(c),low(a),N);
    else quad('roofSoffit',wallAt(s.l,low(a)[1]),wallAt(s.g,low(c)[1]),low(c),low(a),[0,-1,0]);
    // An open end of the eaves box is closed by a board.
    const tint=walls[s.i].tint;
    if(!prev)quad('plasterClean',wallAt(s.l,low(a)[1]),low(a),a,s.p,[-s.t[0],0,-s.t[1]],tint);
    if(!next)quad('plasterClean',wallAt(s.g,low(c)[1]),low(c),c,s.q,[s.t[0],0,s.t[1]],tint);
    done.add(s.i+'_'+Math.round(s.l*100));
  });
  done.has73=(i,l,r)=>segs.some(s=>s.i===i&&l>=s.l-.01&&r<=s.g+.01);
  return done;
}

// ---- windows in gables
export function attic73(b,yTop,builder){
  const base=yTop-b.h;
  for(const [i,l,s,r,t] of b.attic73??[]){
    const [x,z]=b.p[i],[a,c]=b.p[(i+1)%b.p.length],len=Math.hypot(a-x,c-z),tx=(a-x)/len,tz=(c-z)/len,N=[-tz,0,tx];
    const p=(u,y,d)=>[x+tx*u+N[0]*d,base+y,z+tz*u+N[2]*d];
    const face=(key,u,v,y,w,d)=>builder.addQuad(key,p(u,y,d),p(v,y,d),p(v,w,d),p(u,w,d),[0,0],[1,0],[1,1],[0,1],N);
    face('winGlassModern',l,r,s,t,.03);
    for(const [u,v,y,w] of [[l-.07,l,s-.05,t+.07],[r,r+.07,s-.05,t+.07],[l,r,t,t+.07],[l-.08,r+.08,s-.07,s],
      [(l+r)/2-.03,(l+r)/2+.03,s,t]])face('trimWhite',u,v,y,w,.045);
  }
}

// ---- gables of the other renderers
// The gutter box and the plain gable were drawn before it was known which
// walls run up to the ridge. When a building is finished, the wall faces it
// got are read back: a wall that goes on above the wall head has no gutter
// across it, and its gable takes the paint of the wall below.
let open=null;
export function start73(builder,b){
  open={b,builder,from:builder.buckets?.get?.('plasterClean')?.idx.length??0,trims:[],paints:[]};
}
export const trim73=(i,draw)=>{if(open)open.trims.push([i,draw]);else draw();};
export function plain73(yTop,...paints){if(open){open.yTop=yTop;open.paints=paints;}}
export function finish73(){
  const s=open;
  open=null;
  if(!s)return;
  const {b,trims,yTop}=s,bucket=s.builder.buckets?.get?.('plasterClean');
  if(!bucket?.pos||yTop==null||!b.p||b.c==='cinziak'||b.c==='tower'){for(const [,draw] of trims)draw();return;}
  const {pos,col,idx}=bucket,n=b.p.length,edges=b.p.map(([x,z],i)=>{
    const [a,c]=b.p[(i+1)%n],len=Math.hypot(a-x,c-z);
    return {x,z,len,tx:(a-x)/len,tz:(c-z)/len,low:new Map(),up:[],span:[]};
  });
  const same=(c,k)=>Math.abs(c[0]-col[3*k])+Math.abs(c[1]-col[3*k+1])+Math.abs(c[2]-col[3*k+2])<1e-4;
  for(let j=s.from;j<idx.length;j+=3){
    const v=[idx[j],idx[j+1],idx[j+2]],y=v.map(k=>pos[3*k+1]),lo=Math.min(...y),hi=Math.max(...y);
    if(hi-lo<.02)continue;
    for(const e of edges){
      if(!(e.len>.5))continue;
      const d=v.map(k=>(pos[3*k]-e.x)*e.tz-(pos[3*k+2]-e.z)*e.tx);
      if(d.some(q=>Math.abs(q)>.03))continue;
      const u=v.map(k=>(pos[3*k]-e.x)*e.tx+(pos[3*k+2]-e.z)*e.tz),l=Math.min(...u),r=Math.max(...u);
      if(l<-.03||r>e.len+.03)continue;
      if(hi<=yTop+.03){
        const key=[0,1,2].map(m=>col[3*v[0]+m].toFixed(5)).join();
        e.low.set(key,(e.low.get(key)??0)+(r-l)*(hi-lo));
      }else if(lo>=yTop-.03){
        e.up.push(v);
        if(hi>yTop+.35)e.span.push([l,r]);
      }
      break;
    }
  }
  for(const [i,draw] of trims){
    const e=edges[i];
    let end=0,sum=0;
    for(const [l,r] of e.span.sort((p,q)=>p[0]-q[0])){sum+=Math.max(0,r-Math.max(end,l));end=Math.max(end,r);}
    if(sum<e.len*.6)draw();
  }
  if(!['house','garage','ancillary'].includes(b.c)&&b.body73==null)return;
  for(const e of edges){
    if(!e.up.length||!e.low.size)continue;
    const paint=[...e.low].sort((p,q)=>q[1]-p[1])[0][0].split(',').map(Number);
    for(const v of e.up)for(const k of v)if(s.paints.some(c=>c&&same(c,k)))for(let m=0;m<3;m++)col[3*k+m]=paint[m];
  }
}
