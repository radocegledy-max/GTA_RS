// node scripts/nalezy63/probe.mjs ID X Z [R] — which code draws the wall faces of building ID within R metres of X,Z.
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {prepare} from './prep.mjs';
import {buildLoD3Buildings} from '../../src/engine/buildings3d.js';
const [id,X,Z,R=1.2]=process.argv.slice(2).map(Number);
const {models,dem}=prepare();
const scan=JSON.parse(readFileSync(new URL('../../public/data/rs-scan-facades.json',import.meta.url)));
const b=models.find(m=>m.i===id);
const mats=new Proxy({},{get:(c,k)=>c[k]??=new THREE.MeshStandardMaterial({name:String(k)})});
const seen=new Map();
const note=(k,pts)=>{
  const cx=pts.reduce((s,p)=>s+p[0],0)/pts.length,cz=pts.reduce((s,p)=>s+p[2],0)/pts.length;
  if(Math.hypot(cx-X,cz-Z)>R)return;
  const st=new Error().stack.split('\n').slice(3,8).filter(l=>!/node:internal|probe\.mjs/.test(l)).map(l=>l.replace(/.*\/src\/engine\//,'').replace(/\)$/,'').trim()).join(' < ');
  const key=k+' | '+st;const ys=pts.map(p=>p[1]);
  const e=seen.get(key)??{n:0,y0:1e9,y1:-1e9};e.n++;e.y0=Math.min(e.y0,...ys);e.y1=Math.max(e.y1,...ys);seen.set(key,e);
};
const builder={addPanel(k,...r){const pts=r.filter(v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite));if(pts.length>=3)note('panel:'+k,pts);},addQuad(k,a,c,d,e){note(k,[a,c,d,e]);},addTri(k,a,c,d){note(k,[a,c,d]);}};
const grid={addPolygon(){},addCeiling(){},addSegment(){},addBox(){}};
const g=buildLoD3Buildings([b],dem,mats,builder,new Proxy(grid,{get:(t,k)=>t[k]??(()=>{})}),scan);
console.log('building',id,b.c,'h',b.h,'yg',b.yg,'wings',(b.surveyWings??[]).map(w=>w.i).join(','));
for(const [k,e] of seen)console.log(e.n,k,'y',e.y0.toFixed(2),e.y1.toFixed(2));
// Instanced boxes (glass, frames, doors, gates) near the spot.
g.traverse(o=>{
  if(!o.isInstancedMesh)return;
  const m=new THREE.Matrix4(),p=new THREE.Vector3(),q=new THREE.Quaternion(),s=new THREE.Vector3();let rows=[];
  for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);m.decompose(p,q,s);if(Math.hypot(p.x-X,p.z-Z)<=R)rows.push(`[${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)} ${s.x.toFixed(2)}x${s.y.toFixed(2)}x${s.z.toFixed(2)}]`);}
  if(rows.length)console.log('pool',o.material?.name||o.name,rows.length,rows.slice(0,8).join(' '));
});
