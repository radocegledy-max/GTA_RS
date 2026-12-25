// v55: every added window or door belongs to one named wall and says where it comes from.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {wallOpenings55,openings55} from '../src/engine/wallOpenings55.js';
import data from '../src/data/wall-openings55.json' with {type:'json'};
const buildings=JSON.parse(readFileSync(new URL('../public/data/rs-buildings-3d.json',import.meta.url)));
const byId=new Map(buildings.map(b=>[b.i,b]));
let walls=0,win=0,door=0,tied=0;
for(const [id,list] of Object.entries(data.walls)){
  // Plans the engine corrects or adds at load are not in the raw file.
  const b=byId.get(+id);
  const seen=new Set();
  for(const w of list){
    // One entry per wall, tied to a corner of the registered plan.
    assert.ok(!seen.has(w.e),`${id}_${w.e}`);seen.add(w.e);
    assert.ok(['zamerané','odvodené'].includes(w.src),`${id}_${w.e}`);
    assert.ok(w.note&&w.note.length>10,`${id}_${w.e}`);
    if(b?.p.some(([x,z])=>Math.hypot(x-w.a[0],z-w.a[1])<=.25))tied++;
    const items=[...(w.win??[]).map(([u,y,ww,h])=>[u,ww,y,h]),...(w.door??[]).map(([u,ww,h])=>[u,ww,h/2,h])];
    assert.ok(items.length,`${id}_${w.e}`);
    for(const [u,ww,y,h] of items){
      // Openings stay on their wall and keep a sane size.
      assert.ok(u-ww/2>=0&&u+ww/2<=w.L,`${id}_${w.e}`);
      assert.ok(ww>=.4&&ww<=4.5&&h>=.4&&h<=4.5&&y-h/2>=-.01,`${id}_${w.e}`);
    }
    // Windows of one row do not overlap.
    const rows=(w.win??[]).slice().sort((a,b)=>a[1]-b[1]||a[0]-b[0]);
    for(let i=1;i<rows.length;i++){
      const [u0,y0,w0]=rows[i-1],[u1,y1,w1]=rows[i];
      if(Math.abs(y0-y1)<.3)assert.ok(u1-w1/2>=u0+w0/2-.01,`${id}_${w.e}`);
    }
    walls++;win+=(w.win??[]).length;door+=(w.door??[]).length;
  }
}
assert.ok(walls>100&&win>1000&&door>=1);
assert.ok(tied>=walls*.95,`${tied}/${walls}`);
// A building outside the file gets nothing; a moved plan is skipped, not drawn in the air.
const pool={n:0,pushBox(){this.n++;}},dem={surfaceAt:()=>0};
assert.equal(openings55(-1),null);
assert.equal(wallOpenings55({i:-1,p:[[0,0],[1,0],[1,1]],yg:0,h:6},dem,pool,pool,pool,()=>{}),0);
const [id,list]=Object.entries(data.walls).find(([i,l])=>byId.has(+i)&&l.every(w=>w.win?.length&&byId.get(+i).p.some(([x,z])=>Math.hypot(x-w.a[0],z-w.a[1])<=.25)));
const b=byId.get(+id);
assert.equal(wallOpenings55({i:+id,p:b.p.map(([x,z])=>[x+5,z+5]),yg:0,h:30},dem,pool,pool,pool,()=>{}),0);
assert.ok(wallOpenings55({i:+id,p:b.p,yg:0,h:30},dem,pool,pool,pool,()=>{})>0);
// A door calls the shared door builder once, on the ground in front of its wall.
const [did,dl]=Object.entries(data.walls).find(([,l])=>l.some(w=>w.door?.length));
let doors=0;
wallOpenings55({i:+did,p:byId.get(+did).p,yg:0,h:30},dem,pool,pool,pool,(x,y)=>{assert.equal(y,0);doors++;});
assert.equal(doors,dl.reduce((n,w)=>n+(w.door?.length??0),0));
console.log('wall openings 55 ok',walls,win,door);
