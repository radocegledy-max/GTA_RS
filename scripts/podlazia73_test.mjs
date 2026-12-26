// v73: storeys, wall heads and roofs of read buildings (src/data/floors73.json, src/engine/floors73.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial,Matrix4} from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {applyFootprintShifts54} from '../src/engine/footprintShifts54.js';
import {useAerialGround} from '../src/engine/aerialGround.js';
import {useAerialBuildings} from '../src/engine/aerialBuildings.js';
import {useRoofFixes53} from '../src/engine/roofFixes53.js';
import {useRoofFixes54} from '../src/engine/roofFixes54.js';
import {useHandModels56} from '../src/engine/handModels56.js';
import {useRoofFixes58} from '../src/engine/roofFixes58.js';
import {useDepot63} from '../src/engine/depot63.js';
import {useGymnasium60} from '../src/engine/gymnasium60.js';
import {useHouse1635} from '../src/engine/house1635_60.js';
import {useOutlines71} from '../src/engine/outlines71.js';
import {useRoofFixes67} from '../src/engine/roofFixes67.js';
import {useFloors73,floors73,rows73,wallParts73,contour73} from '../src/engine/floors73.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const atlas=read('rs-scan-facades');
function town(fix){
  const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
  applyFootprintShifts54(models,dem);
  addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
  useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
  useAerialGround(dem,models);useAerialBuildings(models);
  for(const use of [useRoofFixes53,useRoofFixes54,useHandModels56,useRoofFixes58,useDepot63,useGymnasium60,useHouse1635,useOutlines71,useRoofFixes67])use(models);
  const count=fix?useFloors73(models):0;
  return {models,dem,count};
}
const now=town(true),old=town(false);
const by=t=>new Map(t.models.filter(b=>b.partOf==null).map(b=>[b.i,b]));
const NOW=by(now),OLD=by(old);
const mats=new Proxy({},{get:(c,k)=>c[k]??=new MeshStandardMaterial({name:String(k)})});
const none=new Proxy({},{get:()=>()=>{}});
// Faces of one building with their colour, and the instanced boxes (windows, trims).
function draw(t,id){
  const b=t.get(id),faces=[],boxes=[],base=b.yg+.14;
  class Rec{
    buckets=new Map();
    bucket(k){let q=this.buckets.get(k);if(!q)this.buckets.set(k,q={pos:[],nrm:[],uv:[],col:[],idx:[]});return q;}
    addTri(k,a,c,d,u,v,w,n,rgb){const q=this.bucket(k),at=q.pos.length/3;q.pos.push(...a,...c,...d);for(let i=0;i<3;i++){q.nrm.push(...(n??[0,1,0]));q.uv.push(0,0);q.col.push(...(rgb??[1,1,1]));}q.idx.push(at,at+1,at+2);}
    addQuad(k,a,c,d,e,u,v,w,x,n,rgb){this.addTri(k,a,c,d,u,v,w,n,rgb);this.addTri(k,a,d,e,u,w,x,n,rgb);}
    addPanel(k,P,uv,ix,n,rgb){for(let i=0;i<ix.length;i+=3)this.addTri(k,P[ix[i]],P[ix[i+1]],P[ix[i+2]],0,0,0,n,rgb);}
  }
  const rec=new Rec(),root=buildLoD3Buildings([b],now.dem,mats,rec,none,atlas),m=new Matrix4();
  for(const [k,q] of rec.buckets)for(const i of q.idx)faces.push([k,q.pos[3*i],q.pos[3*i+1]-base,q.pos[3*i+2],q.col.slice(3*i,3*i+3)]);
  root.traverse(o=>{if(o.isInstancedMesh)for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);boxes.push([o.material.name,...m.elements.slice(12,15).map((v,k)=>k===1?v-base:v)]);}});
  return {b,faces,boxes,glass:boxes.filter(q=>/^winGlass/.test(q[0]))};
}

test('every entry belongs to a drawn building and carries its reading',()=>{
  const ids=Object.keys(floors73);
  assert.ok(ids.length>450);
  assert.equal(now.count>=ids.length,true);
  for(const id of ids){
    const f=floors73[id],b=NOW.get(+id);
    assert.ok(b,id);
    assert.ok(f.src?.[0]>=1,id+' without a reading');
    if(f.n!=null){assert.ok(f.n>=1&&f.n<=12,id);assert.equal(f.src[1],f.n,id);}
    if(f.r){
      assert.equal(f.p0.join(),OLD.get(+id).p[0].join(),id);
      assert.equal(f.r.v.length%3,0);assert.equal(f.r.t.length%3,0);
      assert.ok(f.r.t.every(k=>k<f.r.v.length/3),id);
      // Only a clearly better roof replaces the former one.
      assert.ok(f.r.lidar.fit<=30&&f.r.lidar.was-f.r.lidar.fit>=12,id);
      assert.ok(b.roofMesh53&&b.h===f.r.h,id);
    }
  }
  for(const id of [4224,2022,2119,4641,4642,4643,5809,2424,4050])assert.ok(!floors73[id],id);
});

test('buildings without an entry keep their height and roof',()=>{
  for(const [id,b] of OLD)if(!floors73[id]){
    const q=NOW.get(id);
    assert.equal(q.h,b.h,id);assert.equal(q.surveyRidge,b.surveyRidge,id);
    assert.equal(q.floors73,undefined,id);
  }
});

test('rows of windows are the storeys of the photograph',()=>{
  const row=(h,n)=>rows73({h,floors73:n,c:'house'},0,false);
  assert.equal(rows73({h:5},0,false),null);
  for(const h of [2.4,3.2,4.2,5.4,6.4]){
    const r=row(h,1);assert.equal(r.length,1);
    assert.ok(r[0][0]+r[0][1]/2<=h-.3&&r[0][0]-r[0][1]/2>=.85,h);
  }
  for(const [h,n] of [[5.2,2],[6.4,2],[8.9,3]]){
    const r=row(h,n);assert.equal(r.length,n);
    for(let k=1;k<n;k++)assert.ok(r[k][0]-r[k-1][0]>1.9);
    assert.ok(r[n-1][0]+r[n-1][1]/2<h-.25);
  }
  // A house too low for the storeys read on it keeps the former rule.
  assert.equal(row(3.4,2),null);
});

test('one-storey houses that were drawn with two rows have one',()=>{
  for(const id of [564,1395,1554,1904,2808,3017,5115,4943]){
    const a=draw(OLD,id),b=draw(NOW,id);
    // Rows on the same wall: centres of the panes in plan, one above another.
    const pairs=q=>q.glass.filter(([,x,y,z])=>q.glass.some(([,u,v,w])=>v>y+1.6&&Math.hypot(u-x,w-z)<.35)).length;
    assert.ok(b.glass.length,id);
    assert.equal(pairs(b),0,id);
    if(id!==4943)assert.ok(pairs(a)>0,id);
  }
});

test('no measured window is lost',()=>{
  let walls=0;
  for(const id of Object.keys(floors73)){
    const f=floors73[id],b=NOW.get(+id),was=OLD.get(+id);
    if(!f.r&&f.flat==null)continue;
    assert.deepEqual(b.sectionWindows,was.sectionWindows,id);
    const list=Object.entries(b.sectionWindows??{}).filter(([,w])=>w?.[1]?.length);
    if(!list.length)continue;
    walls++;
    assert.equal(b.measuredEave47,b.h,id);
  }
  assert.ok(walls>10);
});

test('the wall runs up under a higher roof and an annex keeps its low head',()=>{
  let up=0,down=0;
  for(const id of Object.keys(floors73)){
    const b=NOW.get(+id);
    if(!b.roofMesh53||b.c!=='house')continue;
    b.p.forEach(([x,z],i)=>{
      const [a,c]=b.p[(i+1)%b.p.length],L=Math.hypot(a-x,c-z),parts=wallParts73(b,i,L,false);
      if(!parts)return;
      assert.equal(parts[0][0],0);assert.equal(parts.at(-1)[1],L);
      const cut=contour73(b,i);
      for(const [l,r,lift] of parts){
        if(lift>0)up++;else if(lift<0)down++;
        // The wall never pokes through the roof.
        for(let k=1;k<cut.length;k++){
          const p=cut[k-1],q=cut[k],u=Math.max(l,p[0]),v=Math.min(r,q[0]);
          if(v-u<.03)continue;
          const y=t=>p[1]+(q[1]-p[1])*(t-p[0])/(q[0]-p[0]);
          assert.ok(Math.min(y(u),y(v))>=lift-.36,id+'_'+i+' '+lift+' '+y(u)+' '+y(v));
        }
      }
    });
  }
  assert.ok(up>50&&down>5,up+' '+down);
});

test('no gutter crosses a gable and the gable has the paint of its wall',()=>{
  for(const [id,edge] of [[4613,1],[821,null],[3973,null]]){
    const q=draw(NOW,id),b=q.b;
    b.p.forEach(([x,z],i)=>{
      if(edge!=null&&i!==edge)return;
      const [a,c]=b.p[(i+1)%b.p.length],L=Math.hypot(a-x,c-z),tx=(a-x)/L,tz=(c-z)/L,cut=contour73(b,i);
      if(L<4||Math.min(...cut.map(t=>t[1]))>.3&&edge==null)return;
      if(Math.max(...cut.map(t=>t[1]))<1.5)return;
      const mid=([,X,Y,Z])=>{const s=(X-x)*tx+(Z-z)*tz,d=(X-x)*tz-(Z-z)*tx;return s>L*.2&&s<L*.8&&Math.abs(d)<.2&&Math.abs(Y-b.h+.055)<.02;};
      assert.equal(q.boxes.filter(t=>/Iron|trim/i.test(t[0])&&mid(t)).length,0,id+'_'+i);
    });
  }
  // 4613: the wall front is red and the gable above it was pink.
  const {b,faces}=draw(NOW,4613),[x,z]=b.p[1],[a,c]=b.p[2],L=Math.hypot(a-x,c-z),tx=(a-x)/L,tz=(c-z)/L;
  const on=faces.filter(([k,X,,Z])=>k==='plasterClean'&&Math.abs((X-x)*tz-(Z-z)*tx)<.004&&(X-x)*tx+(Z-z)*tz>-.01&&(X-x)*tx+(Z-z)*tz<L+.01);
  const top=on.filter(q=>q[2]>b.h+.5),low=on.filter(q=>q[2]<b.h-.5);
  assert.ok(top.length&&low.length);
  assert.ok(top.every(q=>low.some(r=>q[4].every((v,k)=>Math.abs(v-r[4][k])<.01))));
});

test('a hip over a measured wall head has eaves in place of a coloured band',()=>{
  const q=draw(NOW,3973),b=q.b,[x,z]=b.p[0];
  const soffit=q.faces.filter(f=>f[0]==='roofSoffit');
  assert.ok(soffit.length);
  // The eaves hang near the measured head and reach less than a metre and a half out.
  for(const [,X,Y,Z] of soffit){
    assert.ok(Math.abs(Y-b.h)<.75,Y);
    const d=Math.min(...b.p.map(([u,v],i)=>{const [a,c]=b.p[(i+1)%b.p.length],L=Math.hypot(a-u,c-v),t=Math.max(0,Math.min(1,((X-u)*(a-u)+(Z-v)*(c-v))/L/L));return Math.hypot(X-u-t*(a-u),Z-v-t*(c-v));}));
    assert.ok(d<1.5,d);
  }
});

test('where the measured head and the scanned roof disagree the eaves stay short',()=>{
  for(const [id,limit] of [[2939,.7],[1751,1],[2869,1]]){
    const q=draw(NOW,id),b=q.b;
    for(const [k,X,,Z] of q.faces.filter(f=>f[0]==='roofSoffit')){
      const d=Math.min(...b.p.map(([u,v],i)=>{const [a,c]=b.p[(i+1)%b.p.length],L=Math.hypot(a-u,c-v)||1,t=Math.max(0,Math.min(1,((X-u)*(a-u)+(Z-v)*(c-v))/L/L));return Math.hypot(X-u-t*(a-u),Z-v-t*(c-v));}));
      assert.ok(d<limit,id+' '+k+' '+d);
    }
  }
});

test('no changed building carries or touches an advertising surface',()=>{
  const ads=read('rs-ad-surfaces90');
  assert.equal(ads.length,100);
  for(const id of Object.keys(floors73)){
    const p=NOW.get(+id).p;
    for(const s of ads)for(let i=0;i<p.length;i++){
      const [x,z]=p[i],[a,c]=p[(i+1)%p.length],L=Math.hypot(a-x,c-z)||1,t=Math.max(0,Math.min(1,((s.x-x)*(a-x)+(s.z-z)*(c-z))/L/L));
      assert.ok(Math.hypot(s.x-x-t*(a-x),s.z-z-t*(c-z))>1.5,s.id+' '+id);
    }
  }
});
