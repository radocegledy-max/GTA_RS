// node scripts/nalezy68/dump.mjs OUT.bin — every triangle and every instanced box the building pass draws, for audit.mjs.
import {writeFileSync} from 'node:fs';
import * as THREE from 'three';
import {prepare} from './prep.mjs';
import {fitFronts} from '../../src/engine/photoGeometry.js';
import {createPhotoWalls} from '../../src/engine/photoWalls.js';
import {wallColors54} from '../../src/engine/wallColors54.js';
import {wallColors57} from '../../src/engine/wallColors57.js';
import {read} from './prep.mjs';
import {buildLoD3Buildings} from '../../src/engine/buildings3d.js';
const out=process.argv[2];
if(process.env.NOFITS)globalThis.__noFits68=true;   // the windows where their lists put them
const {models,dem,scan}=prepare();
const mats=new Proxy({},{get:(c,k)=>typeof k==='symbol'?undefined:(c[k]??=new THREE.MeshStandardMaterial({name:String(k)}))});
const keys=new Map(),kid=k=>{if(!keys.has(k))keys.set(k,keys.size);return keys.get(k);};
let buf=new Float32Array(10*4e6),n=0;
const tri=(k,a,b,c,want)=>{
  if(![a,b,c].every(v=>Array.isArray(v)&&v.length>=3&&v.every(Number.isFinite)))return;
  if(n*10+10>buf.length){const g=new Float32Array(buf.length*2);g.set(buf);buf=g;}
  if(want){const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];
    if((u[1]*v[2]-u[2]*v[1])*want[0]+(u[2]*v[0]-u[0]*v[2])*want[1]+(u[0]*v[1]-u[1]*v[0])*want[2]<0)[b,c]=[c,b];}
  buf.set([kid(k),...a.slice(0,3),...b.slice(0,3),...c.slice(0,3)],n*10);n++;
};
const builder={
  addTri(k,a,b,c,_u,_v,_w,want){tri(k,a,b,c,want);},
  addQuad(k,a,b,c,d,_s,_t,_u,_v,want){tri(k,a,b,c,want);tri(k,a,c,d,want);},
  addPanel(k,pos,uv,index){for(let i=0;i+2<index.length;i+=3)tri(k,pos[index[i]],pos[index[i+1]],pos[index[i+2]]);},
  buckets:new Map(),
};
const grid=new Proxy({},{get:()=>()=>{}});
// photoBuildings.js only adds a texture to what fitFronts returns (and imports an image node cannot load).
const facades=fitFronts(models,scan,()=>{});
// the survey pictures stay unloaded (a promise that never settles): only their placement matters here
const photoWalls=createPhotoWalls(wallColors57(wallColors54(read('rs-photo-walls'))),mats,()=>new Promise(()=>{}),12);
const g=buildLoD3Buildings(models,dem,mats,new Proxy(builder,{get:(t,k)=>t[k]??(()=>{})}),grid,facades,photoWalls);
const boxes=[];
const m=new THREE.Matrix4(),p=new THREE.Vector3(),q=new THREE.Quaternion(),s=new THREE.Vector3(),e=new THREE.Euler();
g.traverse(o=>{
  if(!o.isInstancedMesh)return;
  for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);m.decompose(p,q,s);e.setFromQuaternion(q,'YXZ');boxes.push([o.material?.name||'?',p.x,p.y,p.z,s.x,s.y,s.z,e.y]);}
});
writeFileSync(out,Buffer.from(buf.buffer,0,n*40));
writeFileSync(out+'.json',JSON.stringify({keys:[...keys.keys()],boxes,n,plans:models.map(b=>({i:b.i,p:b.p,partOf:b.partOf}))}));
console.log('tris',n,'keys',keys.size,'boxes',boxes.length);
