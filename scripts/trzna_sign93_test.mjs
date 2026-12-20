import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial,Vector3,Color} from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {trznaSign93} from '../src/engine/trznaSign93.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {wallCamera} from '../src/engine/wallComparison.js';
import {DemField} from '../src/engine/dem.js';
import frames from '../src/data/wall-reviews.json' with {type:'json'};

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),b=models.find(x=>x.i===2751);
const {camera}=wallCamera(b,10,frames['2751_10']);
const {camera:court}=wallCamera(b,0,frames['2751_0']);
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,k)=>cache[k]??=new MeshStandardMaterial({name:k})});
const atlas=read('rs-scan-facades');
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const sign=[],all=new Set(),posts=[],windows=[],courtHeads=[];
const key=p=>JSON.stringify(p);
const at=(x,y,z)=>[(9*(x-212.2)-16.3*(z-500))/Math.hypot(9,16.3),
  y-b.yg-.14,(16.3*(x-212.2)+9*(z-500))/Math.hypot(9,16.3)];
const builder={
  addTri(k,a,c,d,s,t,u,n,col){sign.push({p:[a,c,d],n,col});},
  addQuad(k,a,c,d,e,s,t,u,v,n,col){sign.push({p:[a,c,d,e],n,col});}
};
const stale=structuredClone(b);
stale.p[11][0]+=.3;
trznaSign93(stale,10,builder,b.yg+.14);
trznaSign93(b,11,builder,b.yg+.14);
assert.equal(sign.length,0);
trznaSign93(b,10,builder,b.yg+.14);
buildLoD3Buildings([b],dem,mats,{
  addPanel(){},
  addTri(k,a,c,d){all.add(key([a,c,d]));},
  addQuad(k,a,c,d,e){
    all.add(key([a,c,d,e]));
    if(k==='plasterClean' && [a,c,d,e].every(p=>Math.abs(p[1]-b.yg-.14-2.96)<.001)){
      const lip=[a,c,d,e].filter(([x,,z])=>Math.abs(4.1*(x-215.8)+2.3*(z-480.8))<.001);
      if(lip.length===2)for(const p of lip)courtHeads.push(new Vector3(...p).project(court));
    }
    if(k==='winGlassModern')windows.push([a,c,d,e].map(p=>at(...p)));
  }
},{addPolygon(){},addOrientedBox(){},addCircle(...p){posts.push(p);}},atlas);
for(const {p,n} of sign){
  assert.ok(all.has(key(p)));
  assert.ok(p.flat().every(Number.isFinite));
  assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);
}
assert.equal(posts.length,1);
const [x,z,r]=posts[0];
assert.ok(Math.hypot(x-217.11,z-493.55)<.02 && r===.035);
assert.ok(dem.surfaceAt(x,z)>b.yg+.14-.32);
const discs=colour=>sign.filter(t=>t.p.length===3&&new Color(...t.col).getHex()===colour);
const front=discs(0x113579),back=discs(0xaaaeb4);
assert.ok(front.length>=16 && back.length===front.length);
for(const {p,n} of [...front,...back]){
  const [a,c,d]=p.map(s=>new Vector3(...s));
  assert.ok(c.sub(a).cross(d.sub(a)).normalize().dot(new Vector3(...n))>.9999);
}
// Rear centre is at (570,179) on the 1106x261 rectified frame.
const center=new Vector3(...back[0].p[0]).project(camera);
assert.ok(Math.abs((center.x+1)*553-570)<20 && Math.abs((1-center.y)*130.5-179)<8);
const depths=windows.filter(p=>p.every(([u,y,d])=>u>1&&u<18&&y>1&&y<3&&Math.abs(d)<.5))
  .map(p=>p[0][2]).sort();
assert.equal(depths.length,5);
assert.ok(depths.every(d=>d<-.22&&d>-.31));
// The rear opening starts at pixel 123 of the 249x172 rectified view.
assert.equal(courtHeads.length,2);
courtHeads.sort((a,b)=>a.x-b.x);
for(const [j,p] of courtHeads.entries()){
  assert.ok(Math.abs((p.x+1)*124.5-[123,201][j])<4);
  assert.ok(Math.abs((1-p.y)*86-115)<3);
}
console.log('Tržná 993/6: verified sign direction, projection, ground contact, collision and five recessed windows.');
