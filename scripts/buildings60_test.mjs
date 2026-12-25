// v60: the gym of the Gymnázium (4801), the car wash (4270) and the house
// Tehlová 12 (1635). Each is drawn from its own measurement; the tests hold
// the numbers of the data files against what is drawn and keep the items no
// source documents marked as such.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {Color} from 'three';
import {DemField} from '../src/engine/dem.js';
import {daxnerovaRows} from '../src/engine/civicSurvey.js';
import {useGymnasium60,renderGymnasium60,gymRoof60,yardPlan60,noInfill60,gymnasium60 as gym} from '../src/engine/gymnasium60.js';
import {useHouse1635,renderHouse1635,roofAt60,house1635 as house} from '../src/engine/house1635_60.js';
import {renderSchoolFront} from '../src/engine/schoolFronts.js';
import {prepareStations,renderStation} from '../src/engine/stationRoofs.js';
import wash from '../src/data/carwash60.json' with {type:'json'};

const read=n=>JSON.parse(readFileSync(new URL(`../public/data/${n}.json`,import.meta.url)));
const text=n=>readFileSync(new URL(n,import.meta.url),'utf8');
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
const byId=i=>models.find(b=>b.i===i);
function recorder(){
  const pts=[],polys=[];
  const put=(key,ps,rgb)=>{for(const p of ps)pts.push({key,p,rgb});};
  return {pts,polys,
    builder:{addQuad:(k,a,b,c,d,u0,u1,u2,u3,n,rgb)=>put(k,[a,b,c,d],rgb),
      addTri:(k,a,b,c,u0,u1,u2,n,rgb)=>put(k,[a,b,c],rgb),
      addPanel:(k,pos,uv,index,n,rgb)=>put(k,pos,rgb)},
    grid:{addPolygon:p=>polys.push(p),addCeiling(){},addBox(){}}};
}
const near=(a,b,e=1e-3)=>Math.abs(a-b)<=e;
const same=(rgb,hex)=>rgb&&new Color(hex).toArray().every((v,i)=>near(v,rgb[i],2e-3));

test('4801: the gym is its own low body on the unchanged ring',()=>{
  const b=byId(4801),ring=JSON.stringify(b.p);
  // Eave of the surveyed street front (surveyHeights.js sets it in the game).
  b.h=17.07;
  const h=b.h;
  assert.equal(useGymnasium60(models),true);
  assert.equal(JSON.stringify(b.p),ring);
  assert.equal(b.p.length,100);
  assert.equal(b.h,h);
  assert.ok(gym.gym.hall.wall<h-8,'gym eave far below the school eave');
  assert.deepEqual([gym.gym.hall.wall,gym.gym.hall.ridge,gym.gym.annex.h,gym.gym.link.h],[7.2,12.45,3.3,4.6]);
  assert.equal(b.rf.e.length,gym.roof.e.length);
  assert.deepEqual(b.ringHeights,gym.roof.rise);
  assert.equal(b.surveyRidge,gym.roof.ridge);
  const r=recorder(),base=b.yg+.14;
  for(let i=gym.gym.first;i<=gym.gym.last;i++)assert.equal(renderGymnasium60(b,i,r.builder,base,dem,r.grid),true,'edge '+i);
  const tris=[];
  gymRoof60(b,base,(a,c,e)=>tris.push(a,c,e));
  assert.equal(tris.length,12);
  assert.ok(near(Math.max(...tris.map(p=>p[1]-base)),12.45,.01));
  // Only the two end walls of the school reach above the gym ridge.
  const {o,u,v}=gym.frame,T=p=>(p[0]-o[0])*u[0]+(p[2]-o[1])*u[1];
  const high=r.pts.filter(q=>q.p[1]-base>12.5&&q.key!=='roofSoffit');
  assert.ok(high.length>0&&high.every(q=>T(q.p)<.5),'nothing of the gym above its ridge');
  assert.equal(gym.gym.windows,null);
  assert.match(gym.gym.windowsNote??gym.gym.note??JSON.stringify(gym.gym),/neoveren/);
});

test('4801: yard walls repeat the rows of the front and say where that comes from',()=>{
  const b=byId(4801);
  assert.match(gym.yard.note,/výpovede majiteľa/);
  for(const [i,xs] of Object.entries(gym.yard.walls)){
    const p=yardPlan60(xs).classic,[a,c]=[b.p[+i],b.p[(+i+1)%100]],L=Math.hypot(c[0]-a[0],c[1]-a[1]);
    assert.deepEqual(p.floors.map(f=>[f.bottom,f.top]),daxnerovaRows);
    assert.deepEqual(p.floors.map(f=>f.openings[0].type),['arch','arch',undefined]);
    for(const x of xs)assert.ok(x-gym.yard.width/2>.3&&x+gym.yard.width/2<L-.3,`axis ${x} on wall ${i} (${L.toFixed(2)} m)`);
    for(let k=1;k<xs.length;k++)assert.ok(xs[k]-xs[k-1]>gym.yard.width+.5);
    assert.equal(noInfill60(b,...b.p[+i]),true);
  }
  assert.equal(noInfill60(b,...b.p[90]),false);
});

test('4801: the east side walls are the white render of the photo crops',()=>{
  const b=byId(4801),base=b.yg+.14;
  for(const i of gym.east.edges){
    const r=recorder();
    assert.equal(renderSchoolFront(b,i,r.builder,base,dem,r.grid),true,'edge '+i);
    assert.ok(r.pts.some(q=>same(q.rgb,gym.east.color)),'white wall on edge '+i);
    assert.ok(!r.pts.some(q=>same(q.rgb,'#ebe2cf')),'no limestone left on edge '+i);
  }
});

test('4270: the east canopy ends where the scan ends it',()=>{
  const b=byId(4270),[v0,v1]=wash.east.v;
  assert.ok(b,'building 4270');
  assert.deepEqual([v0,v1,wash.east.was.v[1]],[3.9,32.75,36.85]);
  prepareStations(models);
  const r=recorder();
  assert.equal(renderStation(b,r.builder,dem,r.grid),true);
  const [ox,oz]=wash.frame.o,ex=wash.frame.to[0]-ox,ez=wash.frame.to[1]-oz,l=Math.hypot(ex,ez),dx=ex/l,dz=ez/l;
  const U=p=>(p[0]-ox)*dx+(p[2]-oz)*dz,V=p=>(p[0]-ox)*dz-(p[2]-oz)*dx;
  const y0=Math.min(...r.pts.map(q=>q.p[1]));
  const east=r.pts.filter(q=>U(q.p)>wash.east.u[0]-.3&&U(q.p)<wash.east.u[1]+.3);
  const beyond=east.filter(q=>V(q.p)>v1+.2);
  // North of the canopy only the mast and its arm, narrower than a metre.
  assert.ok(beyond.length>0,'the mast is drawn');
  assert.ok(beyond.every(q=>U(q.p)>wash.mast.u[0]-.2&&U(q.p)<wash.mast.u[1]+.2),'nothing but the mast north of V=32.75');
  assert.ok(east.some(q=>near(V(q.p),v1,.2)),'canopy reaches V=32.75');
  assert.ok(y0<Infinity);
  assert.match(wash.unverified,/odtieň žltej/);
});

test('1635: the house is drawn as the scan has it',()=>{
  const b=byId(1635);
  assert.equal(useHouse1635(models),true);
  const r=recorder();
  assert.equal(renderHouse1635(b,r.builder,r.grid),true);
  assert.equal(r.polys.length,2);
  const {o,d,n}=house.frame,S=p=>(p[0]-o[0])*d[0]+(p[2]-o[1])*d[1],T=p=>(p[0]-o[0])*n[0]+(p[2]-o[1])*n[1];
  const [west,east]=house.blocks;
  // Ridges across the plot, the west block higher; eaves as measured.
  assert.ok(near(Math.max(...r.pts.map(q=>q.p[1]))-house.zero,west.ridge[1],.01));
  assert.ok(near(roofAt60(west,west.s[1]),9.45,.06)&&near(roofAt60(east,east.s[1]),9.55,.06)&&near(roofAt60(east,east.s[0]),9.59,.06));
  assert.ok(west.ridge[1]-east.ridge[1]>.5);
  const roof=r.pts.filter(q=>q.key==='roofSlate'&&q.p[1]-house.zero>9);
  for(const q of roof){
    const k=T(q.p)<west.t[1]-.01?west:T(q.p)>west.t[1]+.01?east:null;
    if(k)assert.ok(near(q.p[1]-house.zero,roofAt60(k,S(q.p)),.01));
  }
  // Everything stands inside the measured plan (with the eaves).
  for(const q of r.pts){
    assert.ok(S(q.p)>-.45&&S(q.p)<14.4&&T(q.p)>-4.6&&T(q.p)<9.3,`${q.key} at s ${S(q.p).toFixed(2)} t ${T(q.p).toFixed(2)}`);
    if(S(q.p)>west.eave[1]+.01)assert.ok(q.p[1]-house.zero<=house.annex.top+.001,'only the annex south of the house');
  }
  // Openings: inside their wall, under its top; none on the walls the cloud does not show.
  const span={wingS:[west.t,roofAt60(west,west.s[1])],mainS:[east.t,roofAt60(east,east.s[1])],annexS:[house.annex.t,house.annex.top],annexW:[house.annex.s,house.annex.top]};
  let cells=0;
  for(const [key,[[a,c],top]] of Object.entries(span))for(const [l,rr,lo,hi] of house.walls[key].openings){
    cells++;
    assert.ok(l>a+.2&&rr<c-.2&&lo>.5&&hi<top-.4&&rr-l>=.6&&hi-lo>=.6,key);
    assert.ok(hi<=house.brickTop||lo>=house.brickTop||key!=='wingS');
  }
  assert.equal(cells,12);
  for(const key of ['east','west','north']){
    assert.equal(house.walls[key].openings.length,0);
    assert.match(house.walls[key].note,/neoveren|bez otvorov/);
  }
  assert.ok(house.unverified.length>=5);
  assert.match(house.openingNote,/neoveren/);
  // Raw brick only where the cloud has it.
  assert.ok(r.pts.some(q=>same(q.rgb,house.colors.brick.hex)&&q.p[1]-house.zero<=house.brickTop+.001));
  assert.ok(!r.pts.some(q=>same(q.rgb,house.colors.brick.hex)&&(q.p[1]-house.zero>house.brickTop+.001||T(q.p)>west.t[1]+.4)));
});

test('v60 detail list: same format as v58, outward walls, notebook can run both',()=>{
  const list=JSON.parse(text('./detail-walls60.json')),old=JSON.parse(text('./detail-walls58.json'));
  assert.equal(list.walls.length,26);
  assert.equal(new Set(list.walls.map(w=>w.key)).size,26);
  const centre={4270:null,1635:[-1418.5,798.5],4801:[-222.9,-533.7]};
  for(const w of list.walls){
    for(const k of ['key','why','g','plan'])assert.ok(k in old.walls[0]&&k in w,k);
    assert.deepEqual(w.why,['reported']);
    assert.equal(w.own,1);
    const [x0,z0,x1,z1,lo,hi]=w.g,L=Math.hypot(x1-x0,z1-z0);
    assert.ok(L>=1.5&&hi-lo>=2.2,w.key);
    const c=centre[w.key.split('_')[0]];
    if(c){
      const nx=-(z1-z0)/L,nz=(x1-x0)/L,mx=(x0+x1)/2-c[0],mz=(z0+z1)/2-c[1];
      assert.ok(nx*mx+nz*mz>0||/wingE|annexW|gymEnd/.test(w.key),w.key+' faces outwards');
    }
  }
  assert.deepEqual(list.reported,[4270,1635,4801]);
  const nb=text('./RS_detail.ipynb');
  assert.match(nb,/VERSION = '60'  #@param \['58', '60'\]/);
  assert.match(nb,/GTA_RS_detail_v\{VERSION\}/);
  assert.match(nb,/detail-walls\{VERSION\}\.json/);
  assert.ok(!/detail-walls58\.json', str\(out\)/.test(nb));
});
