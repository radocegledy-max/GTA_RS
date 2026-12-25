// v61: the photo crops of the v60 run (car wash 4270, house 1635, gym of 4801)
// and what a second pass over the scans corrected. The model must hold the
// numbers of the *61.json files, and those files must keep saying what no
// crop shows.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync,readdirSync} from 'node:fs';
import {Color} from 'three';
import {DemField} from '../src/engine/dem.js';
import {useGymnasium60,renderGymnasium60,gymRoof60,gymnasium60 as gym} from '../src/engine/gymnasium60.js';
import {gymnasium61 as g61,gableTop61} from '../src/engine/gymnasium61.js';
import {useHouse1635,renderHouse1635,roofAt60,house1635 as house} from '../src/engine/house1635_60.js';
import {photo61} from '../src/engine/house1635_61.js';
import {prepareStations,renderStation} from '../src/engine/stationRoofs.js';
import {carwash61 as w61} from '../src/engine/carwash61.js';
import wash from '../src/data/carwash60.json' with {type:'json'};

const read=n=>JSON.parse(readFileSync(new URL(`../public/data/${n}.json`,import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
const byId=i=>models.find(b=>b.i===i);
function recorder(){
  const pts=[],polys=[],faces=[];
  const put=(key,ps,rgb)=>{faces.push({key,ps,rgb});for(const p of ps)pts.push({key,p,rgb});};
  return {pts,polys,faces,
    builder:{addQuad:(k,a,b,c,d,u0,u1,u2,u3,n,rgb)=>put(k,[a,b,c,d],rgb),
      addTri:(k,a,b,c,u0,u1,u2,n,rgb)=>put(k,[a,b,c],rgb),
      addPanel:(k,pos,uv,index,n,rgb)=>put(k,pos,rgb)},
    grid:{addPolygon:p=>polys.push(p),addCeiling(){},addBox(){}}};
}
const near=(a,b,e=1e-3)=>Math.abs(a-b)<=e;
const same=(rgb,hex)=>!!rgb&&new Color(hex).toArray().every((v,i)=>near(v,rgb[i],2e-3));

test('4801: hip over the gym gable, round-headed window, grey hall, annex at 3.75 m',()=>{
  const b=byId(4801);
  b.h=17.07;
  assert.equal(useGymnasium60(models),true);
  const base=b.yg+.14,{o,u,v}=gym.frame,hall=gym.gym.hall,cut=gym.gym.annex.t[0];
  const T=p=>(p[0]-o[0])*u[0]+(p[2]-o[1])*u[1],S=p=>(p[0]-o[0])*v[0]+(p[2]-o[1])*v[1];
  // Roof: the ridge keeps its height to hip.t and falls to hip.h at the gable.
  const tris=[];
  gymRoof60(b,base,(a,c,e)=>tris.push(a,c,e));
  const ridge=tris.filter(p=>near(p[1]-base,hall.ridge,.01));
  assert.ok(ridge.length>0&&near(Math.max(...ridge.map(T)),g61.hip.t,.05),'ridge ends at the hip');
  const slope=(hall.ridge-hall.wall)/hall.ridgeS,k=(hall.ridge-g61.hip.h)/(hall.t[1]-g61.hip.t);
  for(const p of tris.filter(p=>T(p)>hall.t[1])){
    const s=S(p);
    if(s>0&&s<2*hall.ridgeS)assert.ok(near(p[1]-base,hall.ridge-k*(T(p)-g61.hip.t),.02),'hip plane');
  }
  assert.ok(g61.hip.h>11&&g61.hip.h<11.6&&g61.hip.t>29&&g61.hip.t<30.5,'as the scan has it: 12.0, 11.6, 11.4 over the last 1.5 m');
  const r=recorder();
  for(let i=gym.gym.first;i<=gym.gym.last;i++)renderGymnasium60(b,i,r.builder,base,dem,r.grid);
  // Gable wall stops under the hip.
  const gable=r.pts.filter(q=>near(T(q.p),cut,.06)&&q.key==='plasterClean'&&S(q.p)>-.01&&S(q.p)<2*hall.ridgeS+.01);
  assert.ok(near(Math.max(...gable.map(q=>q.p[1]-base)),g61.hip.h-.04,.01));
  const crest=gableTop61(s=>hall.ridge-slope*Math.abs(s-hall.ridgeS),hall.ridgeS,slope);
  assert.ok(near((crest[0][0]+crest[1][0])/2,hall.ridgeS)&&crest[1][0]-crest[0][0]>2&&crest[1][0]-crest[0][0]<4);
  // Window: centred, inside the gable, above the annex roof.
  const w=g61.window,glass=r.pts.filter(q=>same(q.rgb,w.glass));
  assert.ok(glass.length>30);
  const gs=glass.map(q=>S(q.p)),gy=glass.map(q=>q.p[1]-base);
  // (u and v of the wing frame are 0.14° off square, hence the 0.1 m.)
  assert.ok(near(Math.min(...gs),w.s-w.w/2,.1)&&near(Math.max(...gs),w.s+w.w/2,.1));
  assert.ok(near(Math.min(...gy),w.sill,.01)&&near(Math.max(...gy),w.crown,.01));
  assert.equal(w.s,hall.ridgeS);
  assert.ok(w.sill>g61.annex.h+1&&w.crown<hall.ridge-slope*w.w/2-.5&&near(w.crown-w.spring,w.w/2));
  assert.ok(glass.every(q=>T(q.p)>cut-.05&&T(q.p)<cut+.15));
  assert.match(w.unverified,/spodok okna/);
  // Hall walls grey, annex lid at the corrected height, nothing of it at 3.3.
  assert.ok(r.pts.some(q=>same(q.rgb,g61.wall.hex)&&near(q.p[1]-base,hall.wall,.01)));
  const lid=r.faces.filter(f=>f.ps.every(p=>T(p)>cut-.01&&near(p[1]-base,g61.annex.h,.001)));
  assert.ok(lid.length>0,'annex roof at 3.75');
  assert.ok(!r.pts.some(q=>T(q.p)>cut+.5&&near(q.p[1]-base,g61.annex.was,.01)));
  assert.match(g61.annex.lidar,/oprava vlastnej chyby/);
  assert.ok(g61.unverified.some(x=>/okná dlhých stien/.test(x)));
});

test('1635: bare blocks over brick, open gables, openings as wide as the crops show',()=>{
  const b=byId(1635);
  assert.equal(useHouse1635(models),true);
  const r=recorder();
  assert.equal(renderHouse1635(b,r.builder,r.grid),true);
  const {o,d,n}=house.frame,S=p=>(p[0]-o[0])*d[0]+(p[2]-o[1])*d[1],T=p=>(p[0]-o[0])*n[0]+(p[2]-o[1])*n[1],H=p=>p[1]-house.zero;
  const [west,east]=house.blocks,c=photo61.colors;
  // Colours of v60 are gone; those of the crops are on the walls.
  for(const old of [house.colors.light.hex,house.colors.brick.hex,house.colors.roof.hex])assert.ok(!r.pts.some(q=>same(q.rgb,old)),old);
  for(const key of ['block','brick','roof','annex','annexBand','timber'])assert.ok(r.pts.some(q=>same(q.rgb,c[key].hex)),key);
  assert.equal(photo61.brickTop,4.35);
  const bricks=r.pts.filter(q=>same(q.rgb,c.brick.hex));
  assert.ok(bricks.every(q=>H(q.p)<=photo61.brickTop+.001&&T(q.p)<=west.t[1]+.31),'brick only on the west block, to 4.35 m');
  assert.ok(bricks.some(q=>near(T(q.p),west.t[1],.01)&&S(q.p)>east.s[1]),'brick on the yard side of the west block');
  // Annex: grey blocks, light band on top.
  const band=r.faces.filter(f=>same(f.rgb,c.annexBand.hex));
  assert.equal(band.length,3);
  for(const f of band)assert.ok(near(Math.max(...f.ps.map(H)),house.annex.top,.001)&&near(Math.min(...f.ps.map(H)),house.annex.top-c.annexBand.h,.001));
  // Open gables: no masonry above the plate on the three gable lines.
  const plate=photo61.gables.plate;
  const masonry=r.pts.filter(q=>q.key==='plasterClean'&&(same(q.rgb,c.block.hex)||same(q.rgb,c.brick.hex)));
  // (The long walls end at these lines too and rise to the eaves; their corners are left out.)
  const corner=s=>[...west.s,...east.s].some(c=>near(s,c,.02));
  for(const t of [east.t[1],west.t[0],west.t[1]])assert.ok(!masonry.some(q=>near(T(q.p),t,.01)&&H(q.p)>plate+.01&&!corner(S(q.p))),'gable at t='+t);
  assert.ok(Math.max(...masonry.map(q=>H(q.p)))<roofAt60(west,west.s[0]));
  assert.match(photo61.gables.unverified,/západný štít/);
  // Attic floors and the three posts of the east gable.
  assert.equal(r.faces.filter(f=>same(f.rgb,c.timber.hex)&&f.ps.every(p=>near(H(p),plate,.001))).length,2);
  const posts=r.faces.filter(f=>same(f.rgb,c.timber.hex)&&Math.max(...f.ps.map(H))>plate+.3&&Math.max(...f.ps.map(S))-Math.min(...f.ps.map(S))<.3);
  // The underside of the roof is timber too.
  assert.equal(r.faces.filter(f=>same(f.rgb,c.timber.hex)&&Math.max(...f.ps.map(S))-Math.min(...f.ps.map(S))>2&&Math.max(...f.ps.map(H))>plate+.3).length,4);
  assert.equal(posts.length,4*photo61.gables.posts.east.length);
  for(const f of posts)for(const p of f.ps)assert.ok(H(p)<=roofAt60(east,S(p))+.03&&T(p)<east.t[1]);
  // Joist heads in two walls.
  const heads=r.faces.filter(f=>same(f.rgb,c.timber.hex)&&f.ps.every(p=>Math.abs(H(p)-photo61.joists.h)<=photo61.joists.size[1]/2+.001));
  assert.ok(heads.length>=14&&heads.length<=16,'10 + 5 on the crops, '+heads.length+' drawn');
  // Openings: the niches are where the data puts them, wider than the scan had them.
  const dark=r.faces.filter(f=>same(f.rgb,house.colors.void.hex));
  const list=Object.entries({...house.walls,...photo61.walls}).flatMap(([k,v])=>(photo61.walls[k]??house.walls[k]).openings.map(q=>[k,...q]));
  assert.equal(dark.length,list.length);
  assert.equal(list.length,13);
  const wide=key=>photo61.walls[key].openings.map(q=>q[1]-q[0]);
  assert.ok(wide('wingS').every(x=>x>=2&&x<=2.2));
  assert.deepEqual(photo61.walls.east.openings.length,1);
  const span={wingS:[west.t,roofAt60(west,west.s[1])],mainS:[east.t,roofAt60(east,east.s[1])],east:[east.s,plate]};
  for(const [key,[[a,e],top]] of Object.entries(span))for(const [l,rr,lo,hi] of photo61.walls[key].openings){
    assert.ok(l>a+.2&&rr<e-.2&&lo>=.7&&hi<top-.3,key);
    assert.ok(hi<=photo61.brickTop||lo>=photo61.brickTop||key!=='wingS');
  }
  // Still not shown by any crop.
  for(const key of ['west','north'])assert.equal(house.walls[key].openings.length,0);
  assert.ok(photo61.unverified.some(x=>/1635_north/.test(x))&&photo61.unverified.some(x=>/typ krytiny/.test(x)));
  assert.match(photo61.note,/výšky berú zo skenu/);
});

test('4270: grey posts with striped feet and signs, three low screens under the west canopy',()=>{
  const b=byId(4270);
  prepareStations(models);
  const r=recorder();
  assert.equal(renderStation(b,r.builder,dem,r.grid),true);
  const [ox,oz]=wash.frame.o,ex=wash.frame.to[0]-ox,ez=wash.frame.to[1]-oz,l=Math.hypot(ex,ez),dx=ex/l,dz=ez/l;
  const U=p=>(p[0]-ox)*dx+(p[2]-oz)*dz,V=p=>(p[0]-ox)*dz-(p[2]-oz)*dx;
  const e=w61.east,base=dem.heightAt(-1530,-573),H=p=>p[1]-base;
  // Partitions: where the scan has them, yellow, to 2.8 m.
  e.partitions.v.forEach((v,i)=>assert.ok(Math.abs(v-e.partitions.scan[i])<=.16));
  const walls=r.pts.filter(q=>same(q.rgb,e.wall.hex));
  assert.ok(walls.length>0&&near(Math.max(...walls.map(q=>H(q.p))),e.partitions.top,.001));
  assert.ok(!r.pts.some(q=>same(q.rgb,'#69582d')),'former olive walls');
  // Stripes: seven posts on the east side, red and white up to 1.25 m.
  const red=r.pts.filter(q=>same(q.rgb,e.stripes.red)&&H(q.p)<=e.stripes.top+.001&&U(q.p)>28);
  const white=r.pts.filter(q=>same(q.rgb,e.stripes.white)&&H(q.p)<=e.stripes.top+.001&&U(q.p)>28);
  for(const v of e.stripes.posts){
    assert.ok(red.some(q=>Math.abs(V(q.p)-v)<.2)&&white.some(q=>Math.abs(V(q.p)-v)<.2),'striped post at V='+v);
    assert.ok(r.pts.some(q=>same(q.rgb,e.post.hex)&&Math.abs(V(q.p)-v)<.2&&Math.abs(U(q.p)-e.stripes.u)<.2&&H(q.p)>3),'grey post at V='+v);
  }
  // Signs: blue discs on three posts, red rings on four and on the west fascia.
  const blue=r.pts.filter(q=>same(q.rgb,e.signs.blue));
  assert.deepEqual([...new Set(blue.map(q=>Math.round(V(q.p)*2)/2))].filter(v=>e.stripes.posts.some(p=>Math.abs(p-v)<.1)).length,0);
  const at=v=>blue.some(q=>Math.abs(V(q.p)-v)<=e.signs.r+.01);
  assert.deepEqual(e.stripes.posts.map(at),e.signs.kinds.map(k=>k==='arrow'));
  const rings=r.pts.filter(q=>same(q.rgb,e.stripes.red)&&H(q.p)>3&&U(q.p)>14&&U(q.p)<14.5);
  for(const v of w61.west.signs.v)assert.ok(rings.some(q=>Math.abs(V(q.p)-v)<=w61.west.signs.r+.01),'sign on the west fascia at V='+v);
  // Kiosk: grey container with a door and a yellow terminal.
  assert.ok(r.pts.some(q=>same(q.rgb,e.kiosk.hex)));
  assert.ok(r.pts.some(q=>same(q.rgb,e.kiosk.door))&&r.pts.some(q=>same(q.rgb,e.kiosk.terminal)));
  // West canopy: nothing but a column in the three bays the scan found empty.
  const under=r.pts.filter(q=>U(q.p)>9.9&&U(q.p)<14&&H(q.p)>.3&&H(q.p)<2.6);
  for(const v of [9.85,19.25,28.5])assert.ok(!under.some(q=>Math.abs(V(q.p)-v)<.6),'no screen at V='+v);
  for(const s of w61.west.screens){
    const face=under.filter(q=>Math.abs(V(q.p)-s.v)<.15);
    assert.ok(face.length>0&&Math.max(...face.map(q=>H(q.p)))<=w61.west.screenTop+.001);
    assert.ok(Math.min(...face.map(q=>U(q.p)))>=s.u[0]-.01&&Math.max(...face.map(q=>U(q.p)))<=s.u[1]+.01);
  }
  assert.equal(w61.west.columns.v.length,7);
  assert.ok(w61.unverified.some(x=>/profil plechu/.test(x)));
});

test('nothing of the photo crops is in the repository',()=>{
  const walk=dir=>readdirSync(new URL(dir,import.meta.url),{withFileTypes:true}).flatMap(f=>f.isDirectory()?walk(dir+f.name+'/'):[dir+f.name]);
  const files=[...walk('../src/data/'),...walk('./detail60/')];
  assert.ok(!files.some(f=>/\.(webp|jpe?g|png|zip)$/i.test(f)&&/1635|4270|4801|detail/.test(f)));
});
