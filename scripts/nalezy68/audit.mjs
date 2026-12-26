// node scripts/nalezy68/audit.mjs DUMP.bin [OUT.json] — every pane of glass and door leaf against the nearest drawn wall.
// A pane is "off" when no wall face parallel to it lies within TOL of its plane next to its frame
// (0.25 m outside its four sides), and "over" when wall stands at one jamb but nothing at the other.
import {writeFileSync} from 'node:fs';
import {loadWalls,TOL} from './walls.mjs';
const [file,out]=process.argv.slice(2);
const {meta,items,wallAt}=loadWalls(file);
const inside=(p,x,z)=>p.reduce((c,[a,b],i)=>{const [d,e]=p[(i+1)%p.length];return (b>z)!==(e>z)&&x<a+(d-a)*(z-b)/(e-b)?!c:c;},false);
const edgeDist=(p,x,z)=>{let m=1e9;for(let i=0;i<p.length;i++){const [a,b]=p[i],[d,e]=p[(i+1)%p.length],L=(d-a)**2+(e-b)**2||1,t=Math.max(0,Math.min(1,((x-a)*(d-a)+(z-b)*(e-b))/L));m=Math.min(m,Math.hypot(x-a-t*(d-a),z-b-t*(e-b)));}return m;};
const PC=40,pc=new Map();
for(const b of meta.plans){if(!b.p?.length)continue;const xs=b.p.map(q=>q[0]),zs=b.p.map(q=>q[1]);
  for(let x=Math.floor((Math.min(...xs)-6)/PC);x<=Math.floor((Math.max(...xs)+6)/PC);x++)for(let z=Math.floor((Math.min(...zs)-6)/PC);z<=Math.floor((Math.max(...zs)+6)/PC);z++){const k=x+'_'+z;(pc.get(k)??pc.set(k,[]).get(k)).push(b);}}
const owner=(x,z)=>{let best=null,d=6;for(const b of pc.get(Math.floor(x/PC)+'_'+Math.floor(z/PC))??[]){const e=inside(b.p,x,z)?0:edgeDist(b.p,x,z);if(e<d){d=e;best=b;}}return best?.i??null;};
const res=[];let off=0,over=0;
for(const it of items){
  if(it.hw<.12||it.y1-it.y0<.25)continue;                   // glazing bars and slivers
  const {x,y,z,n,hw}=it,tx=-n[2],tz=n[0],at=(u,v)=>[x+tx*u,v,z+tz*u];
  const g=.25,hi=it.y1+g,lo=it.y0-g;
  const col=u=>{const a=wallAt(at(u,hi),n),b=wallAt(at(u,lo),n);return a===null?b:b===null?a:Math.abs(a)<Math.abs(b)?a:b;};
  const L=wallAt(at(-hw-g,y),n),R=wallAt(at(hw+g,y),n),C=col(0),cl=col(-hw+.03),cr=col(hw-.03);
  const all=[L,R,C,cl,cr].filter(v=>v!==null),d=all.length?all.reduce((a,b)=>Math.abs(a)<Math.abs(b)?a:b):null;
  const near=v=>v!==null&&Math.abs(v)<=TOL;
  const isOff=d===null||Math.abs(d)>TOL;
  // past the end of the wall: wall beside or over one jamb, none beside nor over the other
  const isOver=!isOff&&((near(L)||near(cl))!==(near(R)||near(cr)));
  if(isOff)off++;if(isOver)over++;
  if(isOff||isOver)res.push({b:owner(x,z),x:+x.toFixed(2),y:+y.toFixed(2),z:+z.toFixed(2),w:+(hw*2).toFixed(2),h:+(it.y1-it.y0).toFixed(2),n:n.filter((_,i)=>i!==1).map(v=>+v.toFixed(3)),d:d===null?null:+d.toFixed(2),over:isOver,key:it.key});
}
console.log(JSON.stringify({panes:items.length,off,over,tol:TOL}));
if(out)writeFileSync(out,JSON.stringify(res));
