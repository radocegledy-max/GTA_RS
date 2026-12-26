// v80: rendered foot of the walls, gutters in the colour of the roof, eaves and verges (src/engine/bases80.js, overhang80.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BucketBuilder} from '../src/engine/city.js';
import {startRoof80,finishRoof80} from '../src/engine/overhang80.js';
import {TRIM80,PLINTH80,plinthKey80,trim80,finish80} from '../src/engine/bases80.js';
const skip=JSON.parse(readFileSync(new URL('../src/data/overhang80.json',import.meta.url)));
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));

// A saddle roof 10 x 8 m, wall head 3 m, ridge 7 m along x.
const plan=[[0,0],[0,8],[10,8],[10,0]];
function saddle(over={},room=99,at=0){
  const B=new BucketBuilder(),b={i:9e5,c:'house',r:'roofTerra',rf:{m:'hip'},f:[0,0,0,0],p:plan,h:3,finish80:true,...over};
  startRoof80(B,b);
  const uv=p=>[p[0]/4,p[2]/4],tri=(...q)=>B.addTri('roofTerra',...q,...q.map(uv),[0,1,0],null,true);
  const q=[[at,3,0],[10,3,0],[10,7,4],[at,7,4],[at,3,8],[10,3,8]];
  tri(q[0],q[1],q[2]);tri(q[0],q[2],q[3]);tri(q[3],q[2],q[5]);tri(q[3],q[5],q[4]);
  const n=finishRoof80(()=>room);
  return {B,n,pos:B.buckets.get('roofTerra').pos};
}
const box=pos=>[0,1,2].map(k=>{const v=pos.filter((_,i)=>i%3===k);return [Math.min(...v),Math.max(...v)];});

test('eaves and verges continue the roof in its own plane',()=>{
  const {n,pos,B}=saddle(),[x,y,z]=box(pos);
  assert.equal(n,6-0-0);
  assert.ok(x[0]<-.15&&x[1]>10.15,'verge '+x);
  assert.ok(z[0]<-.25&&z[1]>8.25,'eaves '+z);
  assert.ok(y[0]>=2.63&&y[0]<2.95&&Math.abs(y[1]-7)<1e-6,'heights '+y);
  for(let i=0;i<pos.length;i+=3)assert.ok(Math.abs(pos[i+1]-(7-Math.abs(pos[i+2]-4)))<1e-6,'off the plane of the roof');
  assert.ok(B.buckets.get(TRIM80).pos.length);
});
test('no overhang on party walls, at close neighbours, over advertising surfaces and on blocks of flats',()=>{
  assert.equal(saddle({},.6).n,0);
  assert.equal(saddle({c:'cinziak'}).n,0);
  assert.equal(saddle({noEaves73:true}).n,0);
  assert.equal(saddle({i:skip.none[0]}).n,0);
  const z=box(saddle({f:[0,1,0,0]}).pos)[2];
  assert.ok(Math.abs(z[1]-8)<.01&&z[0]<-.25,'party wall '+z);
});
test('the game switches the finishing layer on after the last measured data, a bare model keeps the measured shell',()=>{
  assert.equal(saddle({finish80:undefined}).n,0);
  const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
  assert.ok(main.indexOf('useFinish80(buildings3d)')>main.indexOf('useRoofs77(buildings3d)'));
});
test('a roof that hangs over already is left alone',()=>{
  const {pos}=saddle({},99,-.5);
  assert.ok(Math.abs(box(pos)[0][0]+.5)<1e-6);
});
test('every advertising surface is on the list',()=>{
  const none=new Set(skip.none),b=read('rs-buildings-3d');
  for(const a of read('rs-ad-surfaces90'))for(const m of b){
    const d=Math.min(...m.p.map(([x,z],i)=>{
      const [u,v]=m.p[(i+1)%m.p.length],L=(u-x)**2+(v-z)**2||1e-9,t=Math.max(0,Math.min(1,((a.x-x)*(u-x)+(a.z-z)*(v-z))/L));
      return Math.hypot(x+t*(u-x)-a.x,z+t*(v-z)-a.z);
    }));
    if(d<1.15)assert.ok(none.has(m.i),a.id+' '+m.i);
  }
});
test('foot of the wall: stone only where a photograph shows it, otherwise the paint',()=>{
  assert.equal(plinthKey80(2419),'plinthArch');
  assert.equal(plinthKey80(1342),PLINTH80);
  const B=new BucketBuilder(),q=[[0,0,0],[1,0,0],[1,3,0],[0,3,0]],uv=[[0,0],[1,0],[1,1],[0,1]];
  B.addQuad('plasterClean',...q,...uv,[0,0,1],[.8,.4,.2]);
  B.addQuad(PLINTH80,...q,...uv,[0,0,1]);
  B.addQuad(TRIM80,...q,...uv,[0,0,1],trim80({rf:{m:'flat'}},'roofBitumen'));
  finish80(B,[0,18],[0,18],[0,18]);
  const c=k=>B.buckets.get(k).col.slice(0,3);
  assert.ok(Math.abs(c(PLINTH80)[0]-.56)<1e-6&&Math.abs(c(TRIM80)[0]-.496)<1e-6);
  assert.notDeepEqual(trim80({rf:{m:'hip'}},'rs_roofTerra'),trim80({rf:{m:'hip'}},'rs_roofSlate'));
});
test('a roof read as dark tiles is not drawn as sand, an agreeing one keeps its tint',async()=>{
  const {covering80,COLOURS}=await import('../src/engine/coverings80.js');
  const {roofs}=JSON.parse(readFileSync(new URL('../src/data/coverings80.json',import.meta.url)));
  for(const [id,w] of Object.entries(roofs))assert.ok(COLOURS[w.split(' ')[1]],id+' '+w);
  assert.equal(roofs[1540],'s tmavohneda');
  const c=covering80({i:1540,finish80:true},'rs_roofTerra',[2,5,7]);
  assert.equal(c.key,'roofTerra');
  assert.equal(covering80({i:1540,finish80:true},'rs_roofTerra',c.rgb),null);
});

test('a gable left open below its roof is closed up to the roof line',async()=>{
  const {closeWalls80,wallFaces80,covered80}=await import('../src/engine/gables80.js');
  const B=new BucketBuilder(),w={i:0,x:0,z:0,len:8,t:[1,0],n:[0,1]};
  B.addQuad('plasterClean',[0,0,0],[8,0,0],[8,3,0],[0,3,0],[0,0],[1,0],[1,1],[0,1],[0,0,1],[.5,.4,.3]);
  const edges=[{p:[0,3,0],q:[4,6,0],w},{p:[4,6,0],q:[8,3,0],w}];
  const area=closeWalls80({x:'#ffffff'},B,new Map(),edges),f=wallFaces80(B,new Map(),w);
  assert.ok(area>9&&area<13,String(area));
  for(const [u,y] of [[4,5.6],[2,4.2],[6,4.2],[1,3.4]])assert.ok(covered80(f,u,y),u+' '+y);
  assert.ok(!covered80(f,1,4.5));
  assert.equal(closeWalls80({x:'#ffffff'},B,new Map(),edges),0);
});
