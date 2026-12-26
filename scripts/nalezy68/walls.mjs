// Drawn walls of a dump (scripts/nalezy68/dump.mjs) in 2 m cells, and the distance from a point to the nearest of them.
import {readFileSync} from 'node:fs';
export const TOL=+process.env.TOL||.25,REACH=3;
export function loadWalls(file){
const meta=JSON.parse(readFileSync(file+'.json')),raw=readFileSync(file);
const T=new Float32Array(raw.buffer,raw.byteOffset,raw.length/4);
const GLASS=/^(cathedralGlass|x:HK_glass.*|x::t:.*|winGlassModern|winGlassArch|winGlassArchB|shopGlass|shopDoorArch|sashPane|panelakEntryDoor|billaCurtainGlass|glassCurtain)$/;
const isGlass=meta.keys.map(k=>GLASS.test(k.replace(/^panel:/,'')));
// --- walls: vertical faces of anything that is not glass, in 2 m cells
const CELL=2,cells=new Map(),W=[];
const put=(x,z,i)=>{const k=Math.floor(x/CELL)*100003+Math.floor(z/CELL);let c=cells.get(k);if(!c)cells.set(k,c=[]);c.push(i);};
const panes=[];
for(let i=0;i<meta.n;i++){
  const o=i*10,k=T[o],a=[T[o+1],T[o+2],T[o+3]],b=[T[o+4],T[o+5],T[o+6]],c=[T[o+7],T[o+8],T[o+9]];
  const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];
  let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const L=Math.hypot(...n);
  if(L<1e-5)continue;n=n.map(q=>q/L);
  if(Math.abs(n[1])>.2)continue;
  const h=Math.hypot(n[0],n[2]);n=[n[0]/h,0,n[2]/h];   // the dump keeps the drawn side, so n points out of the wall
  if(isGlass[k]){panes.push({tri:[a,b,c],n,key:meta.keys[k]});continue;}
  const w=W.length;W.push({a,b,c,n,k});
  const x0=Math.min(a[0],b[0],c[0]),x1=Math.max(a[0],b[0],c[0]),z0=Math.min(a[2],b[2],c[2]),z1=Math.max(a[2],b[2],c[2]);
  for(let x=Math.floor(x0/CELL);x<=Math.floor(x1/CELL);x++)for(let z=Math.floor(z0/CELL);z<=Math.floor(z1/CELL);z++)put(x*CELL+.1,z*CELL+.1,w);
}
// how far point s stands in front (+) of the nearest parallel wall face that covers it (null: none within REACH)
function wallAt(s,n,both=false){
  let best=null,front=null;const seen=new Set();
  for(let d=-REACH;d<=REACH;d+=CELL/2){
    const c=cells.get(Math.floor((s[0]+n[0]*d)/CELL)*100003+Math.floor((s[2]+n[2]*d)/CELL));if(!c)continue;
    for(const i of c){
      if(seen.has(i))continue;seen.add(i);const w=W[i];
      if(Math.abs(w.n[0]*n[0]+w.n[2]*n[2])<.96)continue;
      const t=((w.a[0]-s[0])*w.n[0]+(w.a[2]-s[2])*w.n[2])/(n[0]*w.n[0]+n[2]*w.n[2]);
      if(Math.abs(t)>REACH||(best!==null&&Math.abs(t)>=Math.abs(best)))continue;
      const p=[s[0]+n[0]*t,s[1],s[2]+n[2]*t];
      // barycentric in the wall's own (tangent,y) frame
      const tx=-w.n[2],tz=w.n[0],f=q=>[(q[0]-w.a[0])*tx+(q[2]-w.a[2])*tz,q[1]-w.a[1]];
      const [bx,by]=f(w.b),[cx,cy]=f(w.c),[px,py]=f(p),den=bx*cy-cx*by;if(Math.abs(den)<1e-7)continue;
      const l1=(px*cy-cx*py)/den,l2=(bx*py-px*by)/den;
      if(l1>=-.002&&l2>=-.002&&l1+l2<=1.002){best=t;front=-t*(n[0]*w.n[0]+n[2]*w.n[2]);}
    }
  }
  return both?(best===null?null:{t:best,front}):front;   // + in front of the wall face, - behind it
}
// --- panes: instanced boxes and pairs of glass triangles, reduced to centre, normal, half width, bottom, top
const items=[];
for(const [name,x,y,z,sx,sy,sz,r] of meta.boxes){
  if(!GLASS.test(name))continue;
  // a unit box turned by r about y: its local x runs along the wall, z through it
  const thin=sz<=sx;
  const n=thin?[Math.sin(r),0,Math.cos(r)]:[Math.cos(r),0,-Math.sin(r)];
  items.push({x,y,z,n,hw:(thin?sx:sz)/2,y0:y-sy/2,y1:y+sy/2,key:name});
}
{ // triangles: merge those that share a plane and touch
  const used=new Uint8Array(panes.length),idx=new Map();
  panes.forEach((p,i)=>{const c=p.tri[0];const k=Math.round(c[0])+'_'+Math.round(c[2]);(idx.get(k)??idx.set(k,[]).get(k)).push(i);});
  for(let i=0;i<panes.length;i++){
    if(used[i])continue;used[i]=1;const p=panes[i],pts=[...p.tri];
    const c=p.tri[0];
    for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)for(const j of idx.get((Math.round(c[0])+dx)+'_'+(Math.round(c[2])+dz))??[]){
      if(used[j])continue;const q=panes[j];
      if(Math.abs(q.n[0]*p.n[0]+q.n[2]*p.n[2])<.999)continue;
      if(Math.abs((q.tri[0][0]-c[0])*p.n[0]+(q.tri[0][2]-c[2])*p.n[2])>.01)continue;
      if(!q.tri.some(a=>p.tri.some(b=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])<.005)))continue;
      used[j]=1;pts.push(...q.tri);
    }
    const tx=-p.n[2],tz=p.n[0],us=pts.map(q=>q[0]*tx+q[2]*tz),ys=pts.map(q=>q[1]);
    const u0=Math.min(...us),u1=Math.max(...us),um=(u0+u1)/2,dn=c[0]*p.n[0]+c[2]*p.n[2];
    items.push({x:um*tx+dn*p.n[0],y:(Math.min(...ys)+Math.max(...ys))/2,z:um*tz+dn*p.n[2],n:p.n,hw:(u1-u0)/2,y0:Math.min(...ys),y1:Math.max(...ys),key:p.key});
  }
}
return {meta,items,wallAt,GLASS};
}

