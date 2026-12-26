// node scripts/nalezy68/fit.mjs DUMP.bin — writes src/data/window-fits68.json.
// DUMP must come from `NOFITS=1 node scripts/nalezy68/dump.mjs DUMP.bin` (the windows where the lists put them).
import {readFileSync,writeFileSync} from 'node:fs';
import {loadWalls,TOL} from './walls.mjs';
import {prepare} from './prep.mjs';
const json=p=>JSON.parse(readFileSync(new URL(p,import.meta.url)));
const infill=json('../../src/data/wall-infill.json'),open55=json('../../src/data/wall-openings55.json').walls;
const {items,wallAt}=loadWalls(process.argv[2]);
const {models}=prepare();
const G=4,gl=new Map();
for(const it of items){const k=Math.floor(it.x/G)+'_'+Math.floor(it.z/G);(gl.get(k)??gl.set(k,[]).get(k)).push(it);}
const glassAt=(x,y,z,n,hw,hh)=>{
  for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)for(const it of gl.get((Math.floor(x/G)+dx)+'_'+(Math.floor(z/G)+dz))??[]){
    if(Math.abs(it.n[0]*n[0]+it.n[2]*n[2])<.9)continue;
    const ex=it.x-x,ez=it.z-z;
    if(Math.abs(ex*n[0]+ez*n[2])>.3)continue;
    if(Math.abs(-ex*n[2]+ez*n[0])<hw+it.hw-.02&&it.y0<y+hh-.02&&it.y1>y-hh+.02)return true;
  }
  return false;
};
// a window of the lists that the game really draws: its pane is among the instanced boxes of the dump
// (each box answers for one list only; the height is the drawn one, the ground may have been refitted since)
const drawn=(x,y,z,w,h)=>{
  for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)for(const it of gl.get((Math.floor(x/G)+dx)+'_'+(Math.floor(z/G)+dz))??[])
    if(!it.taken&&Math.hypot(it.x-x,it.z-z)<.02&&Math.abs(it.y-y)<1.5&&Math.abs(it.hw*2-w)<.02&&Math.abs(it.y1-it.y0-h)<.02){it.taken=true;return it;}
  return null;
};
// what to do with a pane whose wall line passes (x,z) with outward normal n: undefined keep, null leave out, number move
function judge(x,y,z,n,hw,hh){
  const tx=-n[2],tz=n[0],g=.25,P=.022,at=(u,v,o=0)=>[x+tx*u+n[0]*(o+P),v,z+tz*u+n[2]*(o+P)];   // measured from the pane, P in front of the wall line
  const pick=(a,b)=>a===null?b:b===null?a:Math.abs(a.t)<Math.abs(b.t)?a:b;
  const col=u=>pick(wallAt(at(u,y+hh+g),n,true),wallAt(at(u,y-hh-g),n,true));
  const L=wallAt(at(-hw-g,y),n,true),R=wallAt(at(hw+g,y),n,true),C=col(0),cl=col(-hw+.03),cr=col(hw-.03);
  const near=v=>v!==null&&Math.abs(v.t)<=TOL;
  const d=[L,R,C,cl,cr].reduce(pick,null);
  if(d===null)return null;                                       // no wall within reach
  if(Math.abs(d.t)<=TOL)return (near(L)||near(cl))!==(near(R)||near(cr))?null:undefined;   // on the wall, or past its end
  if(d.front*d.t>=0)return null;                                 // the face found looks the other way
  // a plain stretch of that wall must take the whole pane, with no other window on it
  const t=d.t,ok=(u,v)=>{const q=wallAt(at(u,v,t),n,true);return q!==null&&Math.abs(q.t)<.06;};
  for(const u of [-hw+.05,0,hw-.05])for(const v of [y-hh+.05,y,y+hh-.05])if(!ok(u,v))return null;
  if(!ok(-hw-g,y)||!ok(hw+g,y))return null;
  if(glassAt(x+n[0]*(t+P),y,z+n[2]*(t+P),n,hw,hh))return null;
  return +(t+P).toFixed(2);
}
const out={src:'scripts/nalezy68/fit.mjs: every window of wall-infill.json and wall-openings55.json measured against the drawn wall faces (tolerance '+TOL+' m)',infill:{},openings55:{}};
const count={kept:0,moved:0,left:0};
// Left as they were: scripts/facades53_test.mjs fixes how many inferred windows 4501 gets. Four of them (wall 3)
// stand 0.43 m in front of the wall drawn today; that stays open until the owner decides which of the two is right.
const GUARDED={infill:new Set(['4501'])};
const note=(kind,id,key,v)=>{if(v===undefined||GUARDED[kind]?.has(String(id))){count.kept++;return;}(out[kind][id]??={})[key]=v;count[v===null?'left':'moved']++;};
const byId=new Map(models.map(b=>[b.i,b]));
// same search for the wall as wallOpenings55.js
function locate(p,w){
  const n=p.length,[ax,az]=w.a;
  for(let i=0;i<n;i++){
    const [x0,z0]=p[i],[x1,z1]=p[(i+1)%n];
    if(Math.hypot(x0-ax,z0-az)>.25)continue;
    const L=Math.hypot(x1-x0,z1-z0);if(Math.abs(L-w.L)>.4)continue;
    let area=0;for(let j=0;j<n;j++)area+=p[j][0]*p[(j+1)%n][1]-p[(j+1)%n][0]*p[j][1];
    const s=area>0?1:-1,tx=(x1-x0)/L,tz=(z1-z0)/L;
    return {x0,z0,tx,tz,nx:s*tz,nz:-s*tx};
  }
  return null;
}
for(const [id,walls] of Object.entries(open55)){
  const b=byId.get(+id);if(!b||!b.p||b.yg==null||!(b.h>0))continue;
  walls.forEach((w,wi)=>{
    const f=locate(b.p,w);if(!f)return;
    (w.win??[]).forEach(([u,y,ww,h],ci)=>{
      const it=drawn(f.x0+f.tx*u+f.nx*.022,b.yg+y,f.z0+f.tz*u+f.nz*.022,ww-.02,h-.02);if(!it)return;
      note('openings55',id,wi+'_'+ci,judge(f.x0+f.tx*u,it.y,f.z0+f.tz*u,[f.nx,0,f.nz],ww/2,h/2));
    });
  });
}
for(const [id,walls] of Object.entries(infill)){
  const b=byId.get(+id);if(!b||b.yg==null)continue;
  walls.forEach(([x0,z0,tx,tz,nx,nz,cells],wi)=>cells.forEach(([u,y,w,h],ci)=>{
    const it=drawn(x0+tx*u+nx*.022,b.yg+y,z0+tz*u+nz*.022,w-.02,h-.02);if(!it)return;
    note('infill',id,wi+'_'+ci,judge(x0+tx*u,it.y,z0+tz*u,[nx,0,nz],w/2,h/2));
  }));
}
writeFileSync(new URL('../../src/data/window-fits68.json',import.meta.url),JSON.stringify(out).replace(/("\d+":\{)/g,'\n$1')+'\n');
console.log(JSON.stringify(count),'buildings',Object.keys(out.infill).length,Object.keys(out.openings55).length);
