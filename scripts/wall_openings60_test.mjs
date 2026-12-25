// v60: windows and doors measured on the detailed wall cut-outs. One entry per wall, tied to a wall the game draws.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {wallOpenings60,openings60,locate60} from '../src/engine/wallOpenings60.js';
import data from '../src/data/wall-openings60.json' with {type:'json'};
const drawn=JSON.parse(gunzipSync(readFileSync(new URL('./drawn-walls.json.gz',import.meta.url))));
const ads=JSON.parse(readFileSync(new URL('../public/data/rs-ad-surfaces90.json',import.meta.url)));
const byIdx=new Map();
for(const [i,x0,z0,x1,z1,y0,y1] of drawn){if(!byIdx.has(i))byIdx.set(i,[]);byIdx.get(i).push({x0,z0,x1,z1,y0,y1});}
const plans=new Map(JSON.parse(readFileSync(new URL('../public/data/rs-buildings-3d.json',import.meta.url))).map(b=>[b.i,b]));
const KINDS=['','steps','landing','canopy','recess','gate'];
let walls=0,win=0,door=0,blind=0,nodoor=0;
const loose=[];
const seen=new Set();
for(const [id,list] of Object.entries(data.walls)){
  for(const w of list){
    const tag=w.k;
    // One entry per wall; the key names the wall of the cut-out it was measured on.
    assert.ok(!seen.has(tag),tag);seen.add(tag);
    assert.equal(tag.split('_')[0],id,tag);
    assert.equal(w.src,'zamerané',tag);
    assert.match(w.note,/výrez .+\.(webp|png) \(detail_\d+\.zip/,tag);
    assert.ok(w.win?.length||w.door?.length||w.nodoor||w.blind,tag);
    // A blind wall has no openings, a wall without a door has no door.
    if(w.blind)assert.ok(!w.win&&!w.door,tag);
    if(w.nodoor)assert.ok(!w.door,tag);
    blind+=w.blind?1:0;nodoor+=w.nodoor?1:0;
    if(!w.win&&!w.door)continue;
    // The wall is one the game draws: same corners, same base. A building missing from the list of
    // drawn walls (added or remodelled later) must carry the wall on its registered plan instead.
    let d=(byIdx.get(+id)??[]).find(e=>Math.hypot(e.x0-w.a[0],e.z0-w.a[1])<=.3&&Math.hypot(e.x1-w.b[0],e.z1-w.b[1])<=.3);
    if(d)assert.ok(Math.abs(d.y0-w.y0)<=.6,tag);
    else{
      assert.ok(!byIdx.has(+id),`${tag}: not a drawn wall`);
      // Plans the engine corrects or adds at load are not in the raw file; only a handful may be such.
      const b=plans.get(+id);
      if(!(b&&locate60(b.p,w)))loose.push(tag);
      d={x0:w.a[0],z0:w.a[1],x1:w.b[0],z1:w.b[1],y0:w.y0,y1:w.y0+(w.H??b?.h??3)};
    }
    const H=d.y1-d.y0,tx=(d.x1-d.x0)/w.L,tz=(d.z1-d.z0)/w.L,nx=-tz,nz=tx;
    const rects=[...(w.win??[]).map(([u,v,ww,h])=>[u-ww/2,u+ww/2,v-h/2,v+h/2,'w']),...(w.door??[]).map(([u,ww,h,s,k,a90])=>{
      assert.ok(KINDS.includes(k),tag);assert.ok(a90===undefined||a90===1,tag);assert.ok(s>=0&&s<=2,tag);
      // A raised door comes with its steps; a door on the ground has none.
      if(s>.25)assert.ok(k==='steps'||k==='landing',tag);
      return [u-ww/2,u+ww/2,s,s+h,'d'];})];
    for(const [ua,ub,va,vb,t] of rects){
      // Openings stay clear of the corners, the ground and the eaves, and keep a sane size.
      assert.ok(ua>=.1&&ub<=w.L-.1,`${tag} corner`);
      assert.ok(va>=(t==='w'?.3:0)&&vb<=H-.1,`${tag} height`);
      assert.ok(ub-ua>=.35&&ub-ua<=4.5&&vb-va>=.35&&vb-va<=6.5,`${tag} size`);
      // Never across an ad surface on the same wall.
      for(const a of ads){
        const du=(a.x-d.x0)*tx+(a.z-d.z0)*tz,dd=(a.x-d.x0)*nx+(a.z-d.z0)*nz;
        if(Math.abs(dd)<=1&&du>-a.w&&du<w.L+a.w)assert.ok(du+a.w/2<=ua||du-a.w/2>=ub,`${tag} ad ${a.id}`);
      }
    }
    // No two openings of a wall overlap.
    for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++){
      const [a0,a1,b0,b1]=rects[i],[c0,c1,e0,e1]=rects[j];
      assert.ok(Math.min(a1,c1)-Math.max(a0,c0)<=.01||Math.min(b1,e1)-Math.max(b0,e0)<=.01,`${tag} overlap`);
    }
    walls++;win+=(w.win??[]).length;door+=(w.door??[]).length;
  }
}
assert.ok(walls>=15&&win>=40&&door>=5,`${walls} ${win} ${door}`);
assert.ok(loose.length<=6,loose.join(' '));
assert.ok(blind>=50&&nodoor>=100);
// A building outside the file gets nothing; a moved plan is skipped, not drawn in the air.
const pool={n:0,pushBox(){this.n++;}},dem={surfaceAt:()=>0};
assert.equal(openings60(-1),null);
assert.equal(wallOpenings60({i:-1,p:[[0,0],[1,0],[1,1]],yg:0,h:6},dem,pool,pool,pool,pool,pool,()=>{}),0);
// A plan whose edge carries the wall a→b, the building on the right of that direction.
const quad=w=>{const tx=(w.b[0]-w.a[0])/w.L,tz=(w.b[1]-w.a[1])/w.L;return [w.a,w.b,[w.b[0]+tz,w.b[1]-tx],[w.a[0]+tz,w.a[1]-tx]];};
for(const list of Object.values(data.walls))for(const w of list){
  assert.ok(Math.abs(Math.hypot(w.b[0]-w.a[0],w.b[1]-w.a[1])-w.L)<=.02,w.k);
  // Openings face out of the building: the outward normal is on the left of a→b, whichever way the plan is wound.
  for(const p of [quad(w),quad(w).reverse()]){
    const f=locate60(p,w);
    assert.ok(f,w.k);
    assert.ok(Math.abs(f.nx+(w.b[1]-w.a[1])/w.L)<.01&&Math.abs(f.nz-(w.b[0]-w.a[0])/w.L)<.01,w.k);
  }
  assert.equal(locate60(quad(w).map(([x,z])=>[x+5,z+5]),w),null,w.k);
}
// Most measured walls lie on the registered plans as they are (the rest on plans the engine reshapes at load).
let tied=0,all=0;
for(const [id,list] of Object.entries(data.walls))for(const w of list){
  if(!w.win&&!w.door)continue;
  all++;
  const p=plans.get(+id>=1e6?Math.floor((+id-1e6)/100):+id)?.p;
  if(p&&locate60(p,w))tied++;
}
assert.ok(tied>=all*.6,`${tied}/${all}`);
const [id,list]=Object.entries(data.walls).find(([i,l])=>+i<1e6&&l.length===1&&l[0].win?.length&&!l[0].door);
const w=list[0],b={i:+id,p:quad(w),yg:w.y0,h:40};
assert.equal(wallOpenings60(b,{surfaceAt:()=>w.y0},pool,pool,pool,pool,pool,()=>{}),w.win.length);
assert.equal(wallOpenings60({...b,p:b.p.map(([x,z])=>[x+5,z+5])},{surfaceAt:()=>w.y0},pool,pool,pool,pool,pool,()=>{}),0);
// Too low a building: windows above the eaves are not drawn.
assert.equal(wallOpenings60({...b,h:.5},{surfaceAt:()=>w.y0},pool,pool,pool,pool,pool,()=>{}),0);
// A part's wall is drawn once: by the part where the game cuts the house, by the house where it does not.
const [pid,pl]=Object.entries(data.walls).find(([i,l])=>+i>=1e6&&l.some(e=>e.win||e.door));
const pw=pl.find(e=>e.win||e.door),n=(pw.win?.length??0)+(pw.door?.length??0),house=Math.floor((+pid-1e6)/100);
assert.equal(wallOpenings60({i:+pid,p:quad(pw),yg:pw.y0,h:40},{surfaceAt:()=>pw.y0},pool,pool,pool,pool,pool,()=>{}),n);
assert.equal(wallOpenings60({i:house,p:quad(pw),yg:pw.y0,h:40},{surfaceAt:()=>pw.y0},pool,pool,pool,pool,pool,()=>{}),n);
// Doors: a gate goes to the gate pool, a door to the shared door builder; a raised door gets steps.
for(const [did,dl] of Object.entries(data.walls))for(const e of dl){
  if(!e.door)continue;
  const gate={n:0,pushBox(){this.n++;}},steps={n:0,pushBox(){this.n++;}};let doors=0;
  const made=wallOpenings60({i:+did,p:quad(e),yg:e.y0,h:40},{surfaceAt:()=>e.y0},pool,pool,pool,steps,gate,(x,y)=>{assert.ok(y>=e.y0-.01&&y<=e.y0+2.01,e.k);doors++;});
  assert.equal(made,e.door.length+(e.win?.length??0),e.k);
  assert.equal(gate.n,e.door.filter(d=>d[4]==='gate').length,e.k);
  assert.equal(doors,e.door.filter(d=>d[4]!=='gate').length,e.k);
  assert.equal(steps.n>0,e.door.some(d=>(d[3]>.25&&d[4]==='steps')||d[4]==='canopy'),e.k);
}
console.log('wall openings 60 ok',walls,win,door,blind,nodoor);
