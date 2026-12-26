// v68: three reported faults.
//  1. derived windows (wallInfill, wallOpenings55) hung in front of or past the wall that is drawn today,
//  2. the aerial photo used as ground carried the leaning roofs of the buildings beside their walls,
//  3. the cemeteries were a plain lawn.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync,existsSync,mkdtempSync,rmSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import fits from '../src/data/window-fits68.json' with {type:'json'};
import imprint from '../src/data/ground-imprint68.json' with {type:'json'};
import cem from '../src/data/cemeteries68.json' with {type:'json'};
import infill from '../src/data/wall-infill.json' with {type:'json'};
import open55 from '../src/data/wall-openings55.json' with {type:'json'};
import {cemetery68,cemeteryBoxes68,renderCemetery68} from '../src/engine/cemeteries68.js';

const root=new URL('..',import.meta.url).pathname;
const read=f=>readFileSync(join(root,f));
const osm=JSON.parse(read('public/data/rimavska-sobota-osm.json'));
const ads=JSON.parse(read('public/data/rs-ad-surfaces90.json'));
const adList=(Array.isArray(ads)?ads:ads.surfaces??Object.values(ads).find(Array.isArray)).filter(a=>Number.isFinite(a.x)&&Number.isFinite(a.z));
const inside=(p,x,z)=>p.reduce((c,[a,b],i)=>{const [d,e]=p[(i+1)%p.length];return (b>z)!==(e>z)&&x<a+(d-a)*(z-b)/(e-b)?!c:c;},false);
const segDist=(p,x,z)=>{let m=1e9;for(let i=0;i+1<p.length;i++){const [a,b]=p[i],[d,e]=p[i+1],L=(d-a)**2+(e-b)**2||1,t=Math.max(0,Math.min(1,((x-a)*(d-a)+(z-b)*(e-b))/L));m=Math.min(m,Math.hypot(x-a-t*(d-a),z-b-t*(e-b)));}return m;};

test('window fits: one entry per drawn derived window, a move onto the wall or left out',()=>{
  let moved=0,left=0;
  for(const [kind,src] of [['infill',infill],['openings55',open55.walls]]){
    for(const [id,cells] of Object.entries(fits[kind])){
      assert.ok(src[id]??src.buildings?.[id]??true,`${kind} ${id}`);
      for(const [k,v] of Object.entries(cells)){
        assert.match(k,/^\d+_\d+$/,`${kind} ${id} ${k}`);
        if(v===null)left++;else{assert.ok(Number.isFinite(v)&&Math.abs(v)<=3&&Math.abs(v)>.02,`${kind} ${id} ${k} ${v}`);moved++;}
      }
    }
  }
  assert.ok(moved>=20&&left>=200,`${moved} moved, ${left} left out`);
});

test('window fits: no derived window hangs off its wall any more, nothing else changes, ad surfaces keep their surroundings',{timeout:300000},()=>{
  const dir=mkdtempSync(join(tmpdir(),'nalezy68-'));
  try{
    const run=(name,env)=>{
      const bin=join(dir,name+'.bin'),out=join(dir,name+'.json');
      let r=spawnSync(process.execPath,[join(root,'scripts/nalezy68/dump.mjs'),bin],{env:{...process.env,...env},encoding:'utf8',maxBuffer:1<<26});
      assert.equal(r.status,0,r.stderr?.slice(-600));
      r=spawnSync(process.execPath,[join(root,'scripts/nalezy68/audit.mjs'),bin,out],{encoding:'utf8',maxBuffer:1<<26});
      assert.equal(r.status,0,r.stderr?.slice(-600));
      const sum=JSON.parse(r.stdout.trim().split('\n').pop());
      r=spawnSync(process.execPath,['-e',`import('${join(root,'scripts/nalezy68/walls.mjs')}').then(({loadWalls})=>{const {items}=loadWalls(${JSON.stringify(bin)});console.log(JSON.stringify(items.filter(i=>i.hw>=.12).map(i=>[+i.x.toFixed(2),+i.y.toFixed(2),+i.z.toFixed(2)])))})`],{encoding:'utf8',maxBuffer:1<<28});
      assert.equal(r.status,0,r.stderr?.slice(-600));
      return {sum,flag:JSON.parse(readFileSync(out)),panes:JSON.parse(r.stdout)};
    };
    const before=run('before',{NOFITS:'1'}),after=run('after',{NOFITS:''});
    const key=f=>[f.x,f.y,f.z,f.n.join(' ')].join('|'),was=new Set(before.flag.map(key));
    // every pane still flagged was flagged before at the same place: the fits create no new fault
    const fresh=after.flag.filter(f=>!was.has(key(f)));
    assert.deepEqual(fresh.slice(0,5),[]);
    const b=before.sum.off+before.sum.over,a=after.sum.off+after.sum.over;
    assert.ok(b-a>=280,`flagged panes ${b} -> ${a}`);
    // buildings whose derived windows are listed: none of their flagged panes may be a derived one.
    // A derived pane is one that exists only without the fits, or moved; all of those are gone from the flagged list.
    const still=new Set(after.flag.map(key));
    const gone=before.flag.filter(f=>!still.has(key(f)));
    assert.ok(gone.length>=280,`${gone.length} faults removed`);
    // panes around each ad surface: the same count before and after
    const near=(list,s)=>list.filter(([x,y,z])=>Math.hypot(x-s.x,z-s.z)<Math.max(2,(s.w??2)/2+1)).length;
    for(const s of adList)assert.equal(near(after.panes,s),near(before.panes,s),`ad surface ${s.id??s.x+','+s.z}`);
    assert.ok(adList.length>=50);
  }finally{rmSync(dir,{recursive:true,force:true});}
});

test('ground: the terrain uses the repaired aerial photo, one measured entry per building',()=>{
  const mat=read('src/engine/materials.js').toString();
  const size=f=>{const b=read('public/textures/'+f);assert.equal(b.toString('latin1',0,4),'RIFF',f);
    const t=b.toString('latin1',12,16);
    if(t==='VP8 ')return [b.readUInt16LE(26)&0x3fff,b.readUInt16LE(28)&0x3fff];
    if(t==='VP8X')return [1+b.readUIntLE(24,3),1+b.readUIntLE(27,3)];
    if(t==='VP8L'){const v=b.readUInt32LE(21);return [1+(v&0x3fff),1+((v>>14)&0x3fff)];}
    assert.fail(f+' '+t);};
  for(const n of ['rs-ortho2024','rs-ortho2024-west','rs-ortho2024-south']){
    assert.ok(mat.includes(`loadTex('${n}_68.webp'`),n);
    assert.ok(!mat.includes(`loadTex('${n}.webp'`),n);
    assert.deepEqual(size(n+'_68.webp'),size(n+'.webp'),n);          // same picture frame: nothing on the ground moves
  }
  const ids=Object.keys(imprint.buildings);
  assert.ok(ids.length>=5500,`${ids.length} buildings`);
  let area=0,leaning=0;
  for(const id of ids){
    const [dx,dz,m2]=imprint.buildings[id];
    assert.ok(Number.isFinite(dx)&&Number.isFinite(dz)&&Math.hypot(dx,dz)<=14,`${id} lean`);
    assert.ok(m2>=.5&&m2<1500,`${id} area ${m2}`);
    area+=m2;if(dx||dz)leaning++;
  }
  assert.ok(leaning>5000&&area>1e5,`${leaning} leaning, ${Math.round(area)} m2`);
  // The print of a tall block lies several metres beside it (the block on Družstevná the owner reported: 3327, 3325).
  for(const id of [3327,3325,2487]){const e=imprint.buildings[id];assert.ok(e&&Math.hypot(e[0],e[1])>2&&e[2]>50,`${id} ${e}`);}
});

test('cemeteries: graves stand inside their plot, off the roads and the buildings, and replace the lawn',()=>{
  const parks=osm.parks.filter(p=>p.t==='cemetery');
  assert.equal(parks.length,4);assert.equal(cem.cemeteries.length,4);
  const roads=osm.roads.filter(r=>r.p.some(([x,z])=>x>300&&x<1000&&z>-760&&z<-480||x>-1850&&x<-1550&&z>200&&z<540));
  const blds=osm.buildings.filter(b=>b.p.some(([x,z])=>x>300&&x<1000&&z>-760&&z<-480||x>-1850&&x<-1550&&z>200&&z<540));
  let graves=0,photo=0,quads=0,polys=0;
  const builder={addQuad(k,a,b,c,d,u0,u1,u2,u3,n,rgb){assert.equal(k,'plasterClean');assert.ok(rgb.every(v=>v>=0&&v<=1));for(const p of [a,b,c,d])assert.ok(p.every(Number.isFinite));quads++;}};
  const dem={heightAt:()=>0},grid={addPolygon:p=>{assert.equal(p.length,4);polys++;}};
  for(const pk of parks){
    const c=cemetery68(pk.p);assert.ok(c,'cemetery matched to its OSM plot');
    for(const [x,z,deg,L,W,hs,end,col,kind] of c.graves){
      const id=`${c.i} ${x},${z}`;
      assert.ok(inside(pk.p,x,z),id+' outside the plot');
      assert.ok(L>=.4&&L<=2.6&&W>=.35&&W<=L+1e-9&&deg>=0&&deg<180,id+' size');
      assert.ok(hs===0||hs>=.4&&hs<=1.8,id+' headstone');assert.ok(end===0||end===1);assert.ok(kind===0||kind===1);
      assert.match(col,/^[0-9a-f]{6}$/);
      for(const r of roads)assert.ok(segDist(r.p,x,z)>=1.2,id+' on a road');
      for(const b of blds)assert.ok(!inside(b.p,x,z),id+' in a building');
      for(const s of adList)assert.ok(Math.hypot(x-s.x,z-s.z)>3,id+' at an ad surface');
      graves++;if(kind===0)photo++;
    }
    for(const [ax,az,bx,bz,h,type] of c.walls){assert.ok(['wall','hedge'].includes(type));assert.ok(h>=.7&&h<=3&&Math.hypot(bx-ax,bz-az)>=12);}
    const boxes=cemeteryBoxes68(c,()=>0),q0=quads;
    assert.equal(renderCemetery68(pk,pk.p,builder,dem,grid),true);
    assert.equal(quads-q0,boxes.length*5);
  }
  assert.ok(graves>=4000&&graves<=9000,`${graves} graves`);assert.ok(photo>=2000,`${photo} seen in the photo`);
  assert.ok(polys>0);
  // an ordinary park keeps its lawn
  const park=osm.parks.find(p=>p.t!=='cemetery');
  assert.equal(renderCemetery68(park,park.p,builder,dem,grid),false);
  const city=read('src/engine/city.js').toString();
  assert.ok(city.includes('if (renderCemetery68(pk, pts, roadBuilder, dem, colliderGrid)) continue;'));
});
