import test from 'node:test';
import {readFileSync as file} from 'node:fs';
import {DemField} from '../src/engine/dem.js';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createTourBoards} from '../src/engine/adstudio.js';
import {premisesBoards67,bartokBoard} from '../src/engine/premisesBoards67.js';
import {hostinskehoBoards65} from '../src/engine/hostinskehoBoards65.js';
import {estateBoards67} from '../src/engine/estateBoards67.js';
import {roadsideSlots} from '../src/engine/roadsideBoards.js';
import {BILLING_STORAGE_KEY, todayIso, addDaysIso} from '../src/engine/billing.js';
import {signArtwork} from '../src/engine/billboardArt.js';

const [upper,lower,side] = estateBoards67.map(b=>b.id);
const day = todayIso();
const slotKey = 'gta_rs_adstudio_v1';
function openTour(t, {local=[], published=[], invoices=[], records=null, requirePaid=false}={}) {
  const values = {
    [slotKey]: JSON.stringify({version:3,slots:local}),
    [BILLING_STORAGE_KEY]: JSON.stringify({config:{requirePaid},invoices})
  };
  const writes=[], transactions=[], images=[];
  // No DOM, editor controls, file picker or private credentials.
  const globals={
    localStorage:{getItem:k=>values[k]??null, setItem:k=>writes.push(k), removeItem:k=>writes.push(k)},
    fetch:async()=>({ok:true,json:async()=>({slots:published})}),
    indexedDB:{
      databases:async()=>records?[{name:'rs-billboards'}]:[],
      open(name,version){
        transactions.push([name,version]);
        const req={result:{
          transaction(store,mode){
            transactions.push([store,mode]);
            const tx={objectStore:()=>({getAll:()=>({result:records})})};
            queueMicrotask(()=>tx.oncomplete());
            return tx;
          },
          close(){}
        }};
        queueMicrotask(()=>req.onsuccess());
        return req;
      }
    },
    Image:class Image {constructor(){images.push(this);}}
  };
  const previous = Object.getOwnPropertyDescriptors(globalThis);
  Object.assign(globalThis,globals);
  const scene=new THREE.Scene();
  let paints=0;
  const tour=createTourBoards({scene,dem:{heightAt:()=>3},repaint:()=>paints++});
  t.after(()=>{
    tour.dispose();
    for(const key of Object.keys(globals)){
      if(previous[key])Object.defineProperty(globalThis,key,previous[key]);
      else delete globalThis[key];
    }
    assert.deepEqual(writes,[]);
  });
  const face=id=>{
    let result=null;
    scene.traverse(o=>{if(o.userData?.adSlotId===id)result=o;});
    return result;
  };
  return {tour,face,transactions,images,paints:()=>paints};
}

test('Tour shows gable, shop and roadside panels without creating storage or an editor',async t=>{
  const {tour,face,transactions,paints}=openTour(t);
  await tour.ready;
  assert.deepEqual(Object.keys(tour).sort(),['dispose','ready','setNight']);
  assert.deepEqual(transactions,[]);
  assert.equal(paints(),1);
  for(const s of [...estateBoards67,...hostinskehoBoards65,...premisesBoards67,bartokBoard,...roadsideSlots]){
    const panel=face(s.id);
    assert.ok(panel?.userData.vacant,s.id);
    assert.deepEqual(panel.parent.position.toArray(),[s.x,3+s.yOff,s.z]);
    assert.equal(panel.parent.rotation.y,s.rotY);
    if(!s.gable)continue;
    assert.equal(panel.geometry.parameters.width,s.w);
    assert.equal(panel.geometry.parameters.height,s.h);
  }
  const vertical=face('rs_2774_12');
  assert.equal(vertical.userData.vacant,true);
  assert.equal(vertical.geometry.parameters.width,1.2);
  assert.equal(vertical.geometry.parameters.height,3.4);
  assert.deepEqual([...vertical.material.map.image.data],[35,27,50,255,140,41,83,255]);
  assert.equal(face('amfi_1'),null);
});

test('Local changes override the public campaign, including disabled, future, expired and unpaid states',async t=>{
  const scheduled={enabled:true,scheduleEnabled:true,startDate:addDaysIso(day,-2),endDate:addDaysIso(day,2)};
  const expired=roadsideSlots[0].id, future=roadsideSlots[1].id;
  const {tour,face}=openTour(t,{
    published:[{id:upper,enabled:true},{id:lower,...scheduled},{id:side,...scheduled}],
    local:[{id:upper,enabled:false},{id:expired,...scheduled,endDate:addDaysIso(day,-1)},{id:future,...scheduled,startDate:addDaysIso(day,1)}],
    invoices:[side,expired,future].map(slotId=>({slotId,status:'paid'})),requirePaid:true
  });
  await tour.ready;
  for (const id of [upper,lower,expired,future])assert.equal(face(id),null,id);
  assert.ok(face(side));
});

test('Only readonly transactions are used. A signature made with another key is ignored',async t=>{
  const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
  const record=await signArtwork(pair.privateKey,upper,'data:image/webp;base64,ZW1wdHk=',true);
  const {tour,face,transactions,images}=openTour(t,{records:[record,{...record,id:lower},null]});
  await tour.ready;
  assert.deepEqual(transactions,[['rs-billboards',1],['art','readonly']]);
  assert.ok(face(upper).userData.vacant && face(lower).userData.vacant);
  assert.equal(images.length,0);
});

test('Deferred artwork repaints the still camera and obeys current lighting',async t=>{
  const imageData='data:image/png;base64,ZW1wdHk=';
  const {tour,face,images,paints}=openTour(t,{published:[{id:upper,mode:'image',imageData,glow:true}]});
  tour.setNight(true);
  await tour.ready;
  assert.equal(images.length,1);
  assert.equal(images[0].src,imageData);
  assert.equal(paints(),1);
  const mat=face(upper).material;
  assert.equal(mat.map,null);
  images[0].onload();
  assert.equal(paints(),2);
  assert.equal(mat.map.image,images[0]);
  assert.equal(mat.map.colorSpace,THREE.SRGBColorSpace);
  assert.equal(mat.emissiveMap,mat.map);
  assert.equal(mat.emissiveIntensity,.95);
  tour.setNight(false);
  assert.equal(mat.emissiveIntensity,.22);
});

test('Súp. č. 2638 · vacant panel fits the short end',async t=>{
  const id='rs_2364_4';
  const read=n=>JSON.parse(file(new URL('../public/data/'+n+'.json',import.meta.url)));
  const b=read('rs-buildings-3d').find(b=>b.i===2364);
  const dem=new DemField(read('rimavska-sobota-dem'));
  const [x,z]=b.p[4],[a,c]=b.p[5],len=Math.hypot(a-x,c-z),dx=(a-x)/len,dz=(c-z)/len;
  const {tour,face}=openTour(t);
  await tour.ready;
  const panel=face(id);
  assert.ok(panel?.userData.vacant);
  const {position:p,rotation:r}=panel.parent;
  assert.ok(Math.abs(r.y-Math.atan2(-dz,dx))<1e-5);
  const u=(p.x-x)*dx+(p.z-z)*dz,depth=(p.z-z)*dx-(p.x-x)*dz;
  const y=dem.heightAt(p.x,p.z)+p.y-3-b.yg-.14;
  assert.ok(Math.abs(u-10.56)<.001&&Math.abs(depth-.16)<.001&&Math.abs(y-5.94)<.001);
  const {width:w,height:h}=panel.geometry.parameters;
  assert.deepEqual([w,h],[5.14,4.2]);
  assert.ok(u-w/2-.12>6.7&&u+w/2+.12<len);
  assert.ok(y-h/2-.12>3.65&&y+h/2+.12<8.54);
});

test('Súp. č. 2638 · artwork replaces the vacant face',async t=>{
  const id='rs_2364_4',imageData='data:image/png;base64,ZW1wdHk=';
  const {tour,face,images}=openTour(t,{local:[{id,mode:'image',imageData}]});
  await tour.ready;
  assert.equal(images.length,1);
  images[0].onload();
  assert.equal(face(id).material.map.image,images[0]);
});
