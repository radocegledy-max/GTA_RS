// Orthographic diagnostic images for comparing architectural openings with
// registered survey crops. Flat colours identify materials. These images do
// not replace reference textures and cannot certify a match by themselves.
// Usage: node scripts/project_facades.mjs /tmp/walls
// --reviews uses the calibrated camera for every frame in wall-reviews.
// --issues restricts either batch to open measurement findings.
// --photos restricts the atlas batch to photo-backed surfaces.
import {wallCamera,captureWallPlans} from '../src/engine/wallComparison.js';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {BucketBuilder} from '../src/engine/city.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {fitFronts} from '../src/engine/photoGeometry.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {surveyedPanels} from '../src/engine/adstudio.js';
const out=process.argv[2];
if(!out)throw Error('Choose an output directory for the review images.');
mkdirSync(out,{recursive:true});
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const dem=new DemField(read('rimavska-sobota-dem'));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
const plan=captureWallPlans(models);
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
captureWallPlans(models,plan);
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const scan=fitFronts(models,atlas,()=>{});
const ctx=new Proxy({measureText:()=>({width:90})},{get:(t,k)=>t[k]??(()=>{})});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k,map:new THREE.Texture()})});
const grid={addPolygon(){},addOrientedBox(){},addCeiling(){}};
const groups=new Map();
const cuts=process.argv.includes('--reviews')
  ? JSON.parse(readFileSync(new URL('../src/data/wall-reviews.json',import.meta.url))) : null;
if(cuts)Object.assign(cuts,JSON.parse(readFileSync(new URL('../src/data/wall-blends.json',import.meta.url))));
const issues=process.argv.includes('--issues') ?
  new Set(read('rs-city-audit').buildings.filter(r=>r.status==='review').map(r=>r.id)):null;
const keys=cuts ? Object.keys(cuts) : process.argv.includes('--photos') ? atlas.photoKeys : Object.keys(atlas.facades);
for(const key of keys){
  const [id,edge]=key.split('_').map(Number);
  if(issues&&!issues.has(id))continue;
  if(!groups.has(id))groups.set(id,[]);
  groups.get(id).push(edge);
}
function shade(key,c){
  if(/glass|pane|window|shutter|door|gate|glaz/i.test(key))return 0x30475d;
  if(/metal|gutter|iron/i.test(key))return 0x444749;
  if(/plinth|concrete/i.test(key))return 0x82878e;
  if(/roof/i.test(key))return 0x965c42;
  if(!c || c===0xffffff)return 0xf2f2ef;
  return c;
}
function extract(builder,group){
  const tri=[];
  const rgb=new THREE.Color();
  for(const [key,b] of builder.buckets){
    for(let i=0;i<b.idx.length;i+=3){
      const ia=b.idx[i]*3,ib=b.idx[i+1]*3,ic=b.idx[i+2]*3,p=b.pos;
      tri.push([p[ia],p[ia+1],p[ia+2],p[ib],p[ib+1],p[ib+2],p[ic],p[ic+1],p[ic+2],
        shade(key,rgb.fromArray(b.col,ia).getHex())]);
    }
  }
  group.updateMatrixWorld(true);
  const m=new THREE.Matrix4(),v=new THREE.Vector3();
  group.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const g=mesh.geometry,idx=g.index?.array;
    const count=mesh.isInstancedMesh?mesh.count:1;
    const col=shade(mesh.material.name,mesh.material.color?.getHex());
    for(let j=0;j<count;j++){
      if(mesh.isInstancedMesh){mesh.getMatrixAt(j,m);m.premultiply(mesh.matrixWorld);}
      else m.copy(mesh.matrixWorld);
      const points=[];
      for(let k=0;k<g.attributes.position.count;k++)
        points.push(v.fromBufferAttribute(g.attributes.position,k).applyMatrix4(m).toArray());
      for(let k=0;k<(idx?.length??points.length);k+=3)
        tri.push([...points[idx?.[k]??k],...points[idx?.[k+1]??k+1],...points[idx?.[k+2]??k+2],col]);
    }
  });
  return tri;
}
function render(b,edge,tri,crop){
  const [x,z]=b.p[edge],[u,v]=b.p[(edge+1)%b.p.length],len=Math.hypot(u-x,v-z);
  const view=crop?wallCamera(b,edge,crop):null;
  if(crop&&!view)throw Error('Missing projection '+crop.image);
  const W=crop?len*(crop.right-crop.left):len,H=crop?crop.top-crop.base:b.h;
  const scale=Math.min(crop?30:16,448/W,256/H),w=Math.max(1,Math.round(W*scale)),h=Math.max(1,Math.round(H*scale));
  const vp=view?new THREE.Matrix4().multiplyMatrices(view.camera.projectionMatrix,view.camera.matrixWorldInverse):null;
  const clip=new THREE.Vector4();
  const color=Buffer.alloc(w*h*3,151),d=new Float32Array(w*h).fill(-6);
  const tx=(u-x)/len,tz=(v-z)/len,top=b.yg+.14+b.h;
  const X=[],Y=[],D=[];
  // Clip before dividing by w. Adjacent walls and entrance overhangs
  // sometimes run behind the real camera. Never reflect those triangles.
  function* projected(t){
    if(!vp){yield t;return;}
    const points=[];
    for(let i=0;i<9;i+=3){
      clip.set(t[i],t[i+1],t[i+2],1).applyMatrix4(vp);
      points.push(clip.clone());
    }
    const front=[];
    let prev=points[2],p=prev.z+prev.w;
    for(const v of points){
      const q=v.z+v.w;
      if((q<0)!==(p<0))front.push(prev.clone().lerp(v,p/(p-q)));
      if(q>=0)front.push(v);
      p=q;prev=v;
    }
    for(const v of front)v.multiplyScalar(1/v.w);
    for(let i=2;i<front.length;i++){
      const a=front[0],b=front[i-1],c=front[i];
      yield [a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z,t[9]];
    }
  }
  for(const original of tri)for(const t of projected(original)){
    for(let i=0;i<3;i++){
      if(vp){
        X[i]=(.5+.5*t[i*3])*w-.5;
        Y[i]=(.5-.5*t[i*3+1])*h-.5;
        D[i]=-t[i*3+2];
        continue;
      }
      const a=t[i*3]-x,c=t[i*3+2]-z;
      X[i]=(a*tx+c*tz)*w/len-.5;
      Y[i]=(top-t[i*3+1])*h/b.h-.5;
      D[i]=c*tx-a*tz;
    }
    const l=Math.max(0,Math.ceil(Math.min(X[0],X[1],X[2]))),r=Math.min(w-1,Math.floor(Math.max(X[0],X[1],X[2])));
    const low=Math.max(0,Math.ceil(Math.min(Y[0],Y[1],Y[2]))),high=Math.min(h-1,Math.floor(Math.max(Y[0],Y[1],Y[2])));
    if(l>r||low>high)continue;
    const dx=X[1]-X[0],dy=Y[1]-Y[0],ex=X[2]-X[0],ey=Y[2]-Y[0],det=dx*ey-dy*ex;
    if(Math.abs(det)<.001)continue;
    for(let j=low;j<=high;j++)for(let i=l;i<=r;i++){
      const a=((i-X[0])*ey-(j-Y[0])*ex)/det,c=((j-Y[0])*dx-(i-X[0])*dy)/det;
      if(a<-.00001||c<-.00001||a+c>1.00001)continue;
      const k=j*w+i,depth=D[0]+a*(D[1]-D[0])+c*(D[2]-D[0]);
      if(depth<d[k]||depth>6||(vp&&depth< -1))continue;
      d[k]=depth;
      const rgb=t[9];
      color[3*k]=rgb>>16;color[3*k+1]=(rgb>>8)&255;color[3*k+2]=rgb&255;
    }
  }
  return Buffer.concat([Buffer.from('P6\n'+w+' '+h+'\n255\n'),color]);
}
let written=0;
for(const b of models){
  if(!groups.has(b.i))continue;
  const builder=new BucketBuilder();
  const g=buildLoD3Buildings([{...b,s:null}],dem,mats,builder,grid,scan);
  // The game mounts these signs in a separate layer. Use the same
  // world transform as the visible front plane of the default panel.
  for(const s of surveyedPanels(b.i)){
    const panel=new THREE.Mesh(new THREE.PlaneGeometry(s.w,s.h),new THREE.MeshBasicMaterial({color:s.bg}));
    panel.position.set(s.x,dem.heightAt(s.x,s.z)+s.yOff,s.z);
    panel.rotation.y=s.rotY;
    panel.translateZ(.035);
    g.add(panel);
  }
  const triangles=extract(builder,g);
  for(const edge of groups.get(b.i)){
    const ref=plan.get(b.i)??b;
    if(!ref.p[edge])continue;
    const key=b.i+'_'+edge;
    writeFileSync(join(out,key+'.ppm'),render(ref,edge,triangles,cuts?.[key]));
    written++;
  }
}
if(cuts&&written!==keys.filter(key=>!issues||issues.has(Number(key.split('_')[0]))).length)
  throw Error('Not every review had a source wall');
console.log({rendered:written,atlas:Object.keys(atlas.facades).length});
