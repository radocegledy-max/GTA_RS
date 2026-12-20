import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial} from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {addSobotka} from '../src/engine/sobotka.js';
import {is4450} from '../src/engine/sobotka4450.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=[],dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,k)=>cache[k]??=new MeshStandardMaterial({name:k})});
addSobotka(models,[],dem);
useMeasuredHeights(models,read('rs-bu'),{});
const b=models.find(q=>q.i===6258),base=b.yg+.14;
assert.ok(is4450(b));
assert.ok(!is4450({...b,p:b.p.slice().reverse()}));
assert.ok(!is4450({...b,h:5.11}));
const [x,z]=b.p[3],[a,d]=b.p[0],L=Math.hypot(a-x,d-z),tx=(a-x)/L,tz=(d-z)/L;
const local=([X,Y,Z])=>[(X-x)*tx+(Z-z)*tz,Y-base,(Z-z)*tx-(X-x)*tz];
const rings=[],holes=[],rods=[],sheets=[],tiles=[],panes=[],patches=[];
let mast=false,front=0;
buildLoD3Buildings([b],dem,mats,{
  antennaPass(v){mast=v;},
  addPanel(k,p,uv,index,n,col){
    assert.ok([p,uv].flat(2).every(Number.isFinite));
    const ps=p.map(local);
    if(!ps.every(q=>Math.abs(q[2])<.001))return;
    for(let i=4;i<ps.length;i+=4)holes.push(ps.slice(i,i+4));
  },
  addQuad(k,a,c,d,e,s,t,u,v,n,col){
    const p=[a,c,d,e].map(local);
    assert.ok([...p,s,t,u,v,n,col??[]].flat().every(Number.isFinite));
    if(k==='winGlassModern')panes.push(p);
    if(k==='sashPane')front++;
    if(mast&&n[1]>.99)rods.push(p);
    if(!mast&&k==='plasterClean'&&n[1]>.99&&p.every(q=>q[1]>5.2&&q[0]>1))patches.push(p);
  },
  addTri(k,a,c,d,u,v,w,n,col){
    const p=[a,c,d].map(local);
    if(k==='rs_roofStanding85')sheets.push(p);
    if(k==='roofTerra')tiles.push(p);
  }
},{addPolygon(p){rings.push(p);}});
assert.equal(mast,false);
assert.deepEqual(rings,[b.p]);
assert.equal(holes.length,7);
assert.equal(panes.length,7);
assert.equal(front,5);
assert.equal(patches.length,2);
assert.equal(rods.length,4);
assert.ok(panes.every(p=>p.every(q=>q[2]<-.09)));
assert.equal(tiles.length,4);
assert.equal(sheets.length,4);
for(const [tris,y0,y1] of [[tiles,5.1,8.4],[sheets,3.77,5.27]]){
  const ys=tris.flat().map(p=>p[1]);
  assert.ok(Math.abs(Math.max(...ys)-y1)<.001&&Math.abs(Math.min(...ys)-y0)<.001);
}
const cut=Math.max(...tiles.flat().filter(p=>Math.abs(p[2])<.001).map(p=>p[0]));
assert.ok(cut>8.85&&cut<9.0);
assert.ok(sheets.flat().every(p=>p[0]>cut-.08));
for(const q of sheets.flat().filter(p=>p[0]<10)){
  assert.ok(tiles.flat().some(p=>Math.hypot(p[0]-q[0],p[2]-q[2])<.001));
}
console.log('Sobôtka 4450: upper gable retained, two roof pitches meet a vertical step, seven recessed openings, two panel zones and four poles checked.');
if(process.argv.includes('--report'))console.log(JSON.stringify({base,p:b.p,L,holes,rods,sheets,tiles,patches,cut}));
