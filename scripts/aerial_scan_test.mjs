// Run with node scripts/aerial_scan_test.mjs.
import assert from 'node:assert/strict';
import {gzipSync} from 'node:zlib';
import {readFileSync,existsSync} from 'node:fs';
import * as THREE from 'three';
import {decodeAerialScan,intersectsAerialRegion,validateAerialIndex} from '../src/engine/aerialScan.js';
import {aerialPoints,installScanInspector} from '../src/engine/inspectScan.js';

const rectangle=(x,z,w,h)=>[[x,z],[x+w,z],[x+w,z+h],[x,z+h]];
const index={file:'centre.bin.gz',step:.01,origin:[-550,-30,-260],
  count:4,groundCount:1,region:rectangle(-510,-210,20,20)};
const packed=new ArrayBuffer(index.count*7);
const view=new DataView(packed);
for(const [i,[x,y,z,cls]] of [[-505,-1,-205,2],[-503,51.25,-201,1],
                            [-500,2,-200,1],[-498,4,-202,1]].entries()){
  for(const [j,value] of [x,y,z].entries())view.setUint16(7*i+2*j,Math.round((value-index.origin[j])/index.step),true);
  view.setUint8(7*i+6,cls);
}
const gzip=await new Response(gzipSync(new Uint8Array(packed))).arrayBuffer();
const decoded=await decodeAerialScan(packed,index);
assert.deepEqual(await decodeAerialScan(gzip,index),decoded);
assert.deepEqual([...decoded.positions],[-505,-1,-205,-503,51.25,-201,-500,2,-200,-498,4,-202]);
assert.deepEqual([...decoded.classes],[2,1,1,1]);
await assert.rejects(decodeAerialScan(packed.slice(1),index),/point count/);
await assert.rejects(decodeAerialScan(packed,{...index,groundCount:0}),/ground count/);
await assert.rejects(decodeAerialScan(packed,index,AbortSignal.abort()),{name:'AbortError'});
assert.throws(()=>validateAerialIndex({...index,file:'../bad.bin.gz'}));
assert.throws(()=>validateAerialIndex({...index,stride:8}));
const lot={p:rectangle(-506,-206,9,10),ho:[rectangle(-501.5,-201.5,3,3)],i:7,h:4,yg:0};
const away={...lot,p:rectangle(0,0,9,10),ho:[],i:8};
assert(intersectsAerialRegion(lot,index.region));
assert(!intersectsAerialRegion(away,index.region));
assert(intersectsAerialRegion(lot,rectangle(-505,-205,2,2)));
assert(intersectsAerialRegion(lot,rectangle(-515,-202,30,1)));
assert(!intersectsAerialRegion(lot,rectangle(-501,-201,2,2)));
assert(!intersectsAerialRegion({p:rectangle(8,8,1,1)},[[0,0],[10,0],[0,10]]));

// Test the inspector's real Three.js buffers with only the DOM and network stubbed.
const saved={fetch:globalThis.fetch,document:globalThis.document};
function element(){
  return {style:{},setAttribute(name,value){this[name]=value;},replaceChildren(...args){this.children=args;}};
}
try{
  globalThis.document={createElement:element};
  const requests=[];
  let delayed;
  globalThis.fetch=async (url,{signal})=>{
    requests.push(url);
    if(url==='/airborne/index.json')return Response.json(index);
    if(url==='/airborne/centre.bin.gz'){
      if(!delayed){
        delayed=signal;
        return new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason)));
      }
      return new Response(gzip);
    }
    if(url==='/scan-tiles/index.json?v=32')return Response.json({tileSize:80,tiles:[]});
    throw Error('Unexpected request '+url);
  };
  const host=element(),scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(36,.62,.1,5000);
  camera.position.set(-500,2,-176);
  const original=camera.position.clone();
  const controls={target:new THREE.Vector3(-500,0,-200),
    update(){camera.lookAt(this.target);camera.updateMatrixWorld();}};
  const planes=[new THREE.Plane()];
  const renderer={clippingPlanes:planes};
  const inspect=installScanInspector({scene,camera,controls,renderer,host,draw(){}});
  const [model,street,air,legend,note]=host.children;
  const root=new THREE.Group();
  inspect(lot,root);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(air.hidden,false);
  assert.deepEqual(requests,['/airborne/index.json']);
  const pending=air.onclick();
  inspect(away,root);
  await pending;
  assert(delayed.aborted && root.visible && air.hidden);
  assert.equal(scene.children.length,0);
  inspect(lot,root);
  await air.onclick();
  assert(!root.visible && !legend.hidden);
  assert.deepEqual(renderer.clippingPlanes,[]);
  assert.match(note.textContent,/3 bodov/);
  const geometry=scene.children[0].children[0].geometry;
  assert.deepEqual([...geometry.attributes.position.array],[-505,-1,-205,-503,51.25,-201,-498,4,-202]);
  for(let i=0;i<3;i++){
    const p=new THREE.Vector3().fromBufferAttribute(geometry.attributes.position,i).project(camera);
    assert(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<=1,'Aerial peak clipped');
  }
  await model.onclick();
  assert(root.visible && legend.hidden);
  assert.equal(renderer.clippingPlanes,planes);
  assert.deepEqual(camera.position,original);
  await street.onclick();
  assert.match(note.textContent,/nad terénom/);
  let disposed=false;
  geometry.addEventListener('dispose',()=>{disposed=true;});
  inspect({...lot,i:9},root);
  assert(disposed && scene.children.length===0);
  await air.onclick();
  assert.equal(requests.filter(path=>path.endsWith('.bin.gz')).length,2,'Re-fetched cached scan');
  globalThis.fetch=async()=>new Response('Unavailable',{status:404});
  const other=element();
  installScanInspector({scene,host:other,draw(){}})(away,new THREE.Group());
  await new Promise(resolve=>setImmediate(resolve));
  assert(other.children[2].hidden);
} finally {
  Object.assign(globalThis,saved);
}

const folder=new URL('../public/airborne/',import.meta.url);
if(existsSync(new URL('index.json',folder))){
  const metadata=JSON.parse(readFileSync(new URL('index.json',folder)));
  const points=await decodeAerialScan(await new Response(readFileSync(new URL(metadata.file,folder))).arrayBuffer(),metadata);
  const audit=JSON.parse(readFileSync(new URL('../data/rs-city-audit.json',folder)));
  const covered=audit.buildings.filter(b=>intersectsAerialRegion(b,metadata.region));
  assert.deepEqual(covered.map(b=>b.id),audit.buildings.filter(b=>b.aerial).map(b=>b.id));
  for(const b of covered){
    assert(aerialPoints({...b,i:b.id},points).positions.length>0,"Empty aerial scan at "+b.id);
  }
  const {createCatholicChurch,createReformedChurch}=await import('../src/engine/landmarks.js');
  const dem={heightAt:()=>0};
  const roots={2165:createCatholicChurch(dem,{}),2099:createReformedChurch(dem,{})};
  for(const [id,minPeak] of [[2165,45],[2099,50],[2182,16],[3124,16]]){
    const b=audit.buildings[id];
    assert(intersectsAerialRegion(b,metadata.region));
    const cloud=aerialPoints({...b,i:id,h:1},points,roots[id]);
    let peak=-Infinity;
    for(let i=1;i<cloud.positions.length;i+=3)peak=Math.max(peak,cloud.positions[i]);
    assert(peak>minPeak,'Missing peak on '+id);
    console.log({id,count:cloud.positions.length/3,peak});
  }
  console.log('Airborne scan',points.classes.length,'points, ground',metadata.groundCount);
}
console.log('Aerial decoder, coverage, height framing, cancellation, cleanup and cache OK');
