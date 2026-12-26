// v74: buildings reported by the owner (houses74.js, daxnera.js, estateRimava96.js, yardDepot50.js).
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {isHouse74,paint74,depotCoat74,depotFaces74,frame74,tint74} from '../src/engine/houses74.js';

const read=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url)));
const spec=read('src/data/houses74.json'),dem=new DemField(read('public/data/rimavska-sobota-dem.json'));
const raw=new Map(read('public/data/rs-buildings-3d.json').map(b=>[b.i,b]));
const mats=new Proxy({},{get:(t,n)=>t[n]??=new THREE.MeshStandardMaterial({name:n})});
function draw(...models){
  const faces=[],polys=[];
  buildLoD3Buildings(models.map(b=>({...b,s:null})),dem,mats,{
    addQuad(k,a,b,c,d,q,r,s,t,n,col){faces.push({k,p:[a,b,c,d],n,col});},
    addTri(k,a,b,c,q,r,s,n,col){faces.push({k,p:[a,b,c],n,col});}
  },{addPolygon(p){polys.push(p);}},[]);
  assert.ok(faces.length&&faces.every(f=>f.p.flat().every(Number.isFinite)));
  return {faces,polys,top:Math.max(...faces.flatMap(f=>f.p.map(p=>p[1])))};
}
const near=(a,b,d,why)=>assert.ok(Math.abs(a-b)<=d,`${why}: ${a} vs ${b}`);

test('every figure names its source and every opening lies inside its wall',()=>{
  const walls=[...Object.values(spec.houses).flatMap(h=>(assert.ok(h.src&&h.unverified),h.walls)),
    ...Object.entries(spec.faces).map(([key,w])=>{
      assert.ok(w.src,key);
      const [id,i]=key.split('_').map(Number),p=raw.get(id).p;
      return {...w,o:p[i],e:p[(i+1)%p.length]};
    })];
  for(const w of walls){
    const L=frame74(w.o,w.e).L,cells=(w.win??[]).flatMap(q=>q.us.map(u=>[u-q.w/2,u+q.w/2,q.b,q.t]));
    if(w.door)cells.push([w.door.u-w.door.w/2,w.door.u+w.door.w/2,0,w.door.t]);
    for(const [l,r,b,t] of cells)assert.ok(l>0&&r<L&&b>=0&&t<w.h&&t>b,JSON.stringify([l,r,b,t,L]));
    cells.forEach((a,i)=>cells.slice(i+1).forEach(c=>assert.ok(a[1]<=c[0]||c[1]<=a[0]||a[3]<=c[2]||c[3]<=a[2],'overlap')));
  }
  for(const k of ['paint','roof2022','depot'])assert.ok(spec[k].src);
});

test('4224: white plaster, brick piers and three gables, lean-to without a balcony',()=>{
  const b={...raw.get(4224),i:1422400,partOf:4224,yg:-2.97,y0:-3.2,h:9.178};
  assert.ok(isHouse74(b));
  const {faces,polys,top}=draw(b),base=b.yg+.14;
  assert.equal(polys.length,1);
  near(top-base,13.16,.15,'middle gable');
  assert.ok(faces.filter(f=>f.k==='brick53').length>40);
  assert.equal(spec.houses[4224].walls[0].gables.length,3);
  const white=tint74('#e9e9e6');
  assert.ok(faces.filter(f=>f.k==='plasterClean'&&f.col?.every((v,i)=>Math.abs(v-white[i])<1e-6)).length>20);
  // The plan it was measured on has moved: the general path takes over.
  assert.ok(!isHouse74({...b,p:b.p.map(([x,z])=>[x+5,z])}));
  assert.ok(!isHouse74({...raw.get(4224),i:4224,partOf:undefined}));
});

test('4641 and 4642 are one house, 4643 has its own roof, dormers and garage',()=>{
  const at=i=>({...raw.get(i),yg:-1.24,y0:-1.4});
  const a=draw(at(4641)),c=draw(at(4643));
  near(a.top+1.1,11.4,.05,'chimney of 4641');
  assert.equal(a.polys.length,1);
  assert.equal(c.polys.length,2);
  near(Math.max(...c.faces.filter(f=>f.k==='tile65').flatMap(f=>f.p.map(p=>p[1])))+1.1,10.4,.05,'ridge of 4643');
  const xs=a.polys[0].map(p=>p[0]);
  assert.ok(Math.min(...xs)<-632&&Math.max(...xs)>-607);
  assert.equal(draw(at(4642)).polys.length,0);
});

test('the paints and the depot walls',()=>{
  assert.equal(paint74(1),null);
  assert.equal(paint74(4190),null);
  const [side,street]=[paint74(4190,5),paint74(4190,6)];
  for(const c of [side,street])assert.ok(c[1]>c[0]&&c[2]>c[0],'turquoise');
  assert.ok(street[1]>side[1]);
  assert.ok(Math.max(...paint74(2434))<.12); // anthracite, read in the shade
  const coat=(key,holes)=>{let area=0;depotCoat74({L:10,face(l,r,b,t){area+=(r-l)*(t-b);}},key,holes,0,5);return area;};
  near(coat('6535_8',[{l:2,r:4,b:1,t:3}]),46,1e-9,'coat leaves the window open');
  assert.equal(coat('6535_6',[]),0);
  assert.equal(depotFaces74('6535_6'),null);
  for(const q of depotFaces74('6535_2'))near(q[1]-q[0],3,.1,'window width');
});

test('the advertising surfaces keep clear of the new walls',()=>{
  const ads=read('public/data/rs-ad-surfaces90.json');
  const walls=Object.values(spec.houses).flatMap(h=>h.walls);
  for(const q of ads)for(const w of walls)for(const p of [w.o,w.e])assert.ok(Math.hypot(q.x-p[0],q.z-p[1])>q.w/2+1,q.id);
});
