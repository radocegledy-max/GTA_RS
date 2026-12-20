import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial,Color} from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {addSobotka} from '../src/engine/sobotka.js';
import {is4852} from '../src/engine/sobotka4852.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=[],dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,k)=>cache[k]??=new MeshStandardMaterial({name:k})});
addSobotka(models,[],dem);
useMeasuredHeights(models,read('rs-bu'),{});
const b=models.find(q=>q.i===6130),base=b.yg+.14;
assert.ok(is4852(b));
assert.ok(!is4852({...b,p:b.p.slice().reverse()}));
assert.ok(!is4852({...b,h:7.11}));
assert.equal(b.r,'roofStanding85');
assert.equal(b.x,'#784e55');
const local=i=>{
  const [x,z]=b.p[i],[a,d]=b.p[(i+1)%4],L=Math.hypot(a-x,d-z),tx=(a-x)/L,tz=(d-z)/L;
  return ([X,Y,Z])=>{
    const u=(X-x)*tx+(Z-z)*tz;
    return [i===3?L-u:u,Y-base,(Z-z)*tx-(X-x)*tz];
  };
};
const rings=[],ceilings=[],posts=[],inner=[],roof=[],slopes=[],west=local(3),east=local(1);
buildLoD3Buildings([b],dem,mats,{
  addPanel(){},
  addQuad(k,a,c,d,e,s,t,u,v,n,col){
    const p=[a,c,d,e];
    assert.ok([...p,s,t,u,v,n,col??[]].flat().every(Number.isFinite));
    const tint=col?new Color(...col).getHexString():'';
    if(tint==='b7a9ac')slopes.push(p);
    if(tint==='706b56'){
      const ps=p.map(west);
      const pointsAt=d=>ps.every(([,,v])=>Math.abs(v-d)<.001);
      if(pointsAt(.018))posts.push((ps[0][0]+ps[1][0])*.5);
      if(pointsAt(-15.2))inner.push((ps[0][0]+ps[1][0])*.5);
    }
  },
  addTri(k,a,c,d,u,v,w,n,col){
    if(k==='rs_roofStanding85'){
      assert.ok([a,c,d,u,v,w,n,col].flat().every(Number.isFinite));
      const rgb=new Color(0x3d4856).toArray().map((v,i)=>v*col[i]);
      roof.push({verts:[a,c,d],rgb:new Color(...rgb).getHexString()});
    }
  }
},{addPolygon(p){rings.push(p);},addCeiling(p,y){ceilings.push(y-base);}});
const strip=slopes.find(p=>p.every(q=>west(q)[2]>=-.001)).map(west);
const side=slopes.find(p=>p.every(q=>east(q)[2]>=-.001)).map(east);
const supports=rings.filter(p=>p.every(([x,z])=>west([x,0,z])[2]>3))
  .map(p=>p.map(([x,z])=>west([x,0,z])).reduce(([s,v],[u,,t])=>[s+u/4,v+t/4],[0,0]));
assert.equal(slopes.length,2);
assert.equal(ceilings.length,2);
assert.ok(ceilings.every(y=>y>2.5&&y<3.8));
assert.equal(supports.length,2);
assert.ok(rings.includes(b.p)&&rings.length===4);
assert.ok(Math.abs(Math.max(...strip.map(([u])=>u))-6.01)<.001);
assert.ok(Math.abs(Math.max(...side.map(([u])=>u))-5.55)<.001);
assert.equal(posts.length,5);
assert.equal(inner.length,5);
assert.equal(roof.length,34);
assert.ok(new Set(roof.map(q=>q.rgb)).size>=10);
assert.ok(Math.abs(Math.max(...roof.flatMap(q=>q.verts.map(p=>p[1])))-base-9.5)<.001);
console.log('Sobôtka 4852: two measured overhangs, supports, ceiling clearance, five paired uprights and 17 roof zones checked.');
if(process.argv.includes('--report'))console.log(JSON.stringify({base,p:b.p,posts,inner,strip,side,supports}));
