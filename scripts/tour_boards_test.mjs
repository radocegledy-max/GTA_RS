import test from 'node:test';
import {readFileSync as file} from 'node:fs';
import {DemField} from '../src/engine/dem.js';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createTourBoards} from '../src/engine/adstudio.js';
import {premisesBoards67,bartokBoard,millBoards,millFilms,millFascia} from '../src/engine/premisesBoards67.js';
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
  for(const s of [...estateBoards67,...hostinskehoBoards65,...premisesBoards67,bartokBoard,...millBoards,...millFilms,millFascia,...roadsideSlots]){
    const panel=face(s.id);
    assert.equal(panel?.userData.vacant,!s.title,s.id);
    if(millFilms.includes(s)){
      assert.equal(panel.parent.children.length,1);
      assert.equal(panel.position.z,0);
    }
    assert.deepEqual(panel.parent.position.toArray(),[s.x,3+s.yOff,s.z]);
    assert.equal(panel.parent.rotation.y,s.rotY);
    if(!s.gable)continue;
    assert.equal(panel.geometry.parameters.width,s.w);
    assert.equal(panel.geometry.parameters.height,s.h);
  }
  const gable=face('rs_2800_6'),parking=face('rs_2800_5');
  assert.equal(gable.geometry.parameters.width,5.97);
  assert.equal(gable.userData.vacant,false);
  assert.equal(parking.userData.vacant,true);
  assert.equal(parking.geometry.parameters.height,1.17);
  const service=face('rs_2792_3');
  assert.equal(service.geometry.parameters.width,12.06);
  assert.equal(service.geometry.parameters.height,.69);
  assert.equal(service.userData.vacant,false);
  for(const [n,w,h] of [[1,5.86,.75],[2,3.05,.26],[3,.77,1.5],[4,.48,.67]]){
    const sign=face('rs_2786_1_'+n);
    assert.equal(sign.geometry.parameters.width,w);
    assert.equal(sign.geometry.parameters.height,h);
    assert.equal(sign.userData.vacant,n>2);
  }
  for(let n=1;n<=6;n++){
    const sign=face('rs_2780_0_'+n);
    // Shoot from the yard: a reversed panel shows only the dark backing.
    sign.parent.updateWorldMatrix(true,true);
    const outward=new THREE.Vector3(15.1,0,-26.3).normalize();
    const eye=sign.getWorldPosition(new THREE.Vector3()).addScaledVector(outward,8);
    const ray=new THREE.Raycaster(eye,outward.clone().negate());
    assert.equal(ray.intersectObject(sign.parent,true)[0]?.object,sign);
    assert.equal(sign.material.color.getHexString(),'92162f');
    assert.equal(sign.geometry.parameters.width,2.61);
    assert.equal(sign.geometry.parameters.height,.34);
    assert.equal(sign.userData.vacant,true);
  }
  for(const [n,w,h] of [[1,.94,1.52],[2,10.59,.66]]){
    const sign=face('rs_2781_0_'+n);
    assert.equal(sign.geometry.parameters.width,w);
    assert.equal(sign.geometry.parameters.height,h);
    assert.equal(sign.userData.vacant,true);
    sign.parent.updateWorldMatrix(true,true);
    const outward=new THREE.Vector3(9.1,0,-12.5).normalize();
    const eye=sign.getWorldPosition(new THREE.Vector3()).addScaledVector(outward,7);
    const ray=new THREE.Raycaster(eye,outward.clone().negate());
    assert.equal(ray.intersectObject(sign.parent,true)[0]?.object,sign);
  }
  for(const [n,w,h] of [[1,1.74,.42],[2,1.52,.40]]){
    const sign=face('rs_3195_3_'+n);
    assert.equal(sign.geometry.parameters.width,w);
    assert.equal(sign.geometry.parameters.height,h);
    assert.equal(sign.userData.vacant,n===2);
    sign.parent.updateWorldMatrix(true,true);
    const outward=new THREE.Vector3(-14.5,0,-8).normalize();
    const eye=sign.getWorldPosition(new THREE.Vector3()).addScaledVector(outward,7);
    const ray=new THREE.Raycaster(eye,outward.clone().negate());
    assert.equal(ray.intersectObject(sign.parent,true)[0]?.object,sign);
  }
  const yard=face('rs_2790_4');
  assert.equal(yard.geometry.parameters.width,2.12);
  assert.equal(yard.geometry.parameters.height,.38);
  assert.equal(yard.userData.vacant,true);
  yard.parent.updateWorldMatrix(true,true);
  const outward=new THREE.Vector3(16.5,0,9.3).normalize();
  const eye=yard.getWorldPosition(new THREE.Vector3()).addScaledVector(outward,7);
  const ray=new THREE.Raycaster(eye,outward.clone().negate());
  assert.equal(ray.intersectObject(yard.parent,true)[0]?.object,yard);
  const banner=face('rs_2801_0');
  assert.equal(banner.geometry.parameters.width,5.86);
  assert.equal(banner.geometry.parameters.height,1.47);
  const narrow=face('rs_2802_3_1');
  assert.equal(narrow.material.map.image.height,12);
  assert.equal(narrow.geometry.parameters.width,1);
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

function watchCrops(t){
  const draws=new Map();
  const old=Object.getOwnPropertyDescriptor(globalThis,'document');
  t.after(()=>old?Object.defineProperty(globalThis,'document',old):delete globalThis.document);
  globalThis.document={createElement(type){
    assert.equal(type,'canvas');
    return {getContext(){const canvas=this;return {
      createLinearGradient(){return {addColorStop(){}};},measureText(){return {width:50};},
      beginPath(){},lineTo(){},stroke(){},fill(){},arc(){},save(){},restore(){},translate(){},scale(){},
      fillRect(){},strokeRect(){},fillText(){},drawImage(...args){draws.set(canvas,args);}
    };}};
  }};
  return draws;
}

for(const [id,index,x,y,w,h] of [
  ['rs_1038_2',22,887,107,39,18],
  ['rs_2794_0',10,41,1364,65,47],
  ['rs_2202_1_upper',7,1388,1625,113,104],
  ['rs_2202_1_lower',7,1388,1737,112,31],
  ['rs_2381_22',6,1123,289,115,202],
  ['rs_4711_1',7,1830,1397,138,35],
  ['rs_4605_16',7,1737,836,117,115]
]){
  const url='/textures/scan-atlases/atlas_'+index+'.jpg?v=32';
  test(id+' · atlas panel uses only the sign rectangle',async t=>{
    const draws=watchCrops(t);
    const {tour,face,images}=openTour(t);
    await tour.ready;
    const sources=images.filter(img=>img.src===url);
    assert.equal(sources.length,1);
    const [atlas]=sources;
    atlas.naturalWidth=atlas.naturalHeight=2048;
    atlas.onload();
    assert.ok(face(id)?.userData.vacant);
    assert.equal(draws.size,index===7?4:1);
    assert.ok(face(id).material.map?.isCanvasTexture);
    assert.deepEqual(draws.get(face(id).material.map.image),[atlas,x,y,w,h,0,0,w,h]);
  });

  test(id+' · custom panel replaces the atlas',async t=>{
    const imageData='data:image/png;base64,ZW1wdHk=';
    const draws=watchCrops(t);
    const next=openTour(t,{local:[{id,mode:'image',imageData}]});
    await next.tour.ready;
    const custom=next.images.find(img=>img.src===imageData);
    assert.ok(custom);
    const siblings=next.images.filter(img=>img.src===url);
    assert.equal(siblings.length,index===7?1:0);
    custom.onload();
    for(const atlas of siblings){
      atlas.naturalWidth=atlas.naturalHeight=2048;
      atlas.onload();
      assert.equal(draws.size,3);
      assert.ok([...draws.values()].every(([,a,b])=>a!==x||b!==y));
    }
    assert.equal(next.face(id).material.map.image,custom);
  });
}

test('Mlynská 2171 · the original board covers only the two measured window axes',async t=>{
  const read=n=>JSON.parse(file(new URL('../public/data/'+n+'.json',import.meta.url)));
  const atlas=read('rs-scan-facades');
  assert.equal(atlas.atlases[10],'atlas_10.jpg');
  assert.deepEqual(atlas.facades['2794_0'],[10,.00171,.24487,.25122,.36597]);
  const b=read('rs-buildings-3d').find(b=>b.i===2794);
  const dem=new DemField(read('rimavska-sobota-dem'));
  const [x,z]=b.p[0],[a,c]=b.p[1],len=Math.hypot(a-x,c-z),dx=(a-x)/len,dz=(c-z)/len;
  const {tour,face}=openTour(t);
  await tour.ready;
  const panel=face('rs_2794_0');
  assert.ok(panel?.userData.vacant);
  const {position:p,rotation:r}=panel.parent;
  assert.ok(Math.abs(r.y-Math.atan2(-dz,dx))<1e-5);
  const u=(p.x-x)*dx+(p.z-z)*dz,depth=(p.z-z)*dx-(p.x-x)*dz;
  const y=dem.heightAt(p.x,p.z)+p.y-3-b.yg-.14;
  assert.ok(Math.abs(u-8.24)<.001&&Math.abs(depth-.16)<.001&&Math.abs(y-7.98)<.001);
  const {width:w,height:h}=panel.geometry.parameters;
  assert.deepEqual([w,h],[8,2.56]);
  assert.ok(u-w/2>2.20+.735&&u+w/2<14.20-.735);
  assert.ok(y-h/2>6.36&&y+h/2<9.67);
});

test('Mlynská · a dropped graphic replaces just one of the four window films',async t=>{
  const id=millFilms[1].id,imageData='data:image/png;base64,ZW1wdHk=';
  const {tour,face,images}=openTour(t,{published:[{id,mode:'image',imageData}]});
  await tour.ready;
  assert.equal(images.length,1);
  assert.equal(images[0].src,imageData);
  images[0].onload();
  assert.equal(face(id).material.map.image,images[0]);
  assert.equal(face(id).parent.children.length,1);
  assert.equal(face(millFilms[0].id).material.map,null);
});

test('Mlynská 2795 · the original photo stays visible under selectable artwork targets',async t=>{
  const {tour,face}=openTour(t);
  await tour.ready;
  for(let i=1;i<=14;i++){
    const mesh=face('rs_2795_3_'+i);
    assert.ok(mesh);
    assert.equal(mesh.parent.children.length,1);
    assert.equal(mesh.material.visible,false);
    assert.equal(mesh.userData.vacant,true);
    mesh.updateWorldMatrix(true,false);
    const normal=new THREE.Vector3(0,0,1).applyQuaternion(mesh.parent.quaternion);
    const origin=mesh.parent.position.clone().addScaledVector(normal,5);
    const ray=new THREE.Raycaster(origin,normal.negate());
    assert.ok(ray.intersectObject(mesh).length,'slot '+i);
  }
});

test('Mlynská 2795 · replacing a wide sign leaves the other thirteen in the original photo',async t=>{
  const id='rs_2795_3_10',imageData='data:image/png;base64,ZW1wdHk=';
  const {tour,face,images}=openTour(t,{published:[{id,mode:'image',imageData}]});
  await tour.ready;
  assert.equal(images.length,1);
  images[0].onload();
  assert.equal(face(id).material.map.image,images[0]);
  assert.ok(face(id).geometry.parameters.widthSegments>1);
  for(let i=1;i<=14;i++)assert.equal(face('rs_2795_3_'+i).material.visible,i===10);
});

test('2791 · the street sign and the empty parking-side frame accept separate artwork',async t=>{
  watchCrops(t);
  const {tour,face}=openTour(t);
  await tour.ready;
  const main=face('rs_2791_0'),side=face('rs_2791_1');
  assert.equal(main.material.map.image.width,900);
  assert.equal(main.material.map.image.height,292);
  assert.equal(main.parent.children.length,1);
  assert.equal(side.parent.children.length,1);
  assert.equal(main.userData.vacant,false);
  assert.equal(side.userData.vacant,true);
});

test('3131 · the ATHENA sign and four separate SFOS inserts are editable',async t=>{
  watchCrops(t);
  const {tour,face}=openTour(t);
  await tour.ready;
  for(const suffix of ['2','4_0','4_1','4_2','4_3']){
    const panel=face('rs_3131_'+suffix);
    assert.equal(panel.parent.children.length,1);
    assert.equal(panel.userData.vacant,suffix==='4_1');
    if(suffix==='4_1')continue;
    assert.equal(panel.material.map.image.width,852);
    assert.equal(panel.material.map.image.height,240);
  }
});

test('2629 · the painted name has no backing, an upload replaces the entire lettering',async t=>{
  const id='rs_2629_16';
  watchCrops(t);
  const {tour,face}=openTour(t);
  await tour.ready;
  const sign=face(id);
  assert.equal(sign.parent.children.length,1);
  assert.equal(sign.material.map.image.width,740);
  assert.equal(sign.material.alphaTest,.35);
  const imageData='data:image/png;base64,ZW1wdHk=';
  const custom=openTour(t,{local:[{id,mode:'image',imageData}]});
  await custom.tour.ready;
  const image=custom.images.find(img=>img.src===imageData);
  image.onload();
  assert.equal(custom.face(id).material.map.image,image);
  assert.equal(custom.face(id).material.alphaTest,0);
});
