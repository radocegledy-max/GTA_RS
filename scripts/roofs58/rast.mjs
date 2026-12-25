// node rast.mjs ROOT OUT.f32 [models.json] – top surface of all building meshes on the 0.5 m lidar grid, without a browser
import {readFileSync as file,writeFileSync,existsSync} from 'node:fs';
const R=process.argv[2],imp=p=>import(R+'/src/engine/'+p);
const THREE=await import(R+'/node_modules/three/build/three.module.js');
const get=k=>JSON.parse(file(R+'/public/data/'+k+'.json'));
const {buildLoD3Buildings}=await imp('buildings3d.js'),{DemField}=await imp('dem.js'),{useMeasuredHeights}=await imp('surveyHeights.js'),{addOutbuildings}=await imp('outbuildings.js');
const models=get('rs-buildings-3d'),atlas=get('rs-scan-facades'),dem=new DemField(get('rimavska-sobota-dem'));
addOutbuildings(models,get('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,get('rs-bu'),atlas.facades,get('rs-height-estimates'));
(await imp('aerialGround.js')).useAerialGround(dem,models);(await imp('aerialBuildings.js')).useAerialBuildings(models);
if(!process.env.NOFIX){console.log("fixes",(await imp("roofFixes53.js")).useRoofFixes53(models));if(existsSync(R+"/src/engine/roofFixes54.js"))console.log("fixes54",(await imp("roofFixes54.js")).useRoofFixes54(models));}
if(!process.env.NOFIX&&!process.env.NO56&&existsSync(R+"/src/engine/handModels56.js"))console.log("hand56",(await imp("handModels56.js")).useHandModels56(models));
if(!process.env.NOFIX&&!process.env.NO58&&existsSync(R+"/src/engine/roofFixes58.js"))console.log("fixes58",(await imp("roofFixes58.js")).useRoofFixes58(models));
const mats=new Proxy({},{get:(c,k)=>c[k]??=new THREE.MeshStandardMaterial({name:String(k)})});
const X0=-3300,Z0=-2060,NC=11264,NR=9216,top=new Float32Array(NC*NR).fill(NaN);let n=0;
const tri=(a,b,c)=>{n++;
  const ax=(a[0]-X0)*2-.5,az=(a[2]-Z0)*2-.5,bx=(b[0]-X0)*2-.5,bz=(b[2]-Z0)*2-.5,cx=(c[0]-X0)*2-.5,cz=(c[2]-Z0)*2-.5;
  const d=(bx-ax)*(cz-az)-(cx-ax)*(bz-az);if(Math.abs(d)<1e-6)return;
  const i0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),i1=Math.min(NC-1,Math.floor(Math.max(ax,bx,cx))),j0=Math.max(0,Math.ceil(Math.min(az,bz,cz))),j1=Math.min(NR-1,Math.floor(Math.max(az,bz,cz)));
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
    const u=((bx-i)*(cz-j)-(cx-i)*(bz-j))/d,v=((cx-i)*(az-j)-(ax-i)*(cz-j))/d,w=1-u-v;
    if(u<-1e-6||v<-1e-6||w<-1e-6)continue;
    const y=u*a[1]+v*b[1]+w*c[1],k=j*NC+i;if(!(top[k]>=y))top[k]=y;}};
const builder=new Proxy({},{get:(_,m)=>m==='addTri'?(k,a,b,c)=>tri(a,b,c):m==='addQuad'?(k,a,b,c,d)=>{tri(a,b,c);tri(a,c,d)}:()=>{}});
const grid=new Proxy({},{get:()=>()=>{}});
buildLoD3Buildings(models,dem,mats,builder,grid,atlas);
writeFileSync(process.argv[3],Buffer.from(top.buffer));
const {roofTint}=await imp('roofTint.js');const tint=b=>{const f=b.hallFinish53??b.roofFinish44;return b.photoRoof??(f&&f.key===b.r?f.rgb:roofTint(b.partOf?{...b,i:b.partOf}:b))};
const keys=b=>Object.keys(b).filter(k=>!'i c h yg y0 p s f x'.split(' ').includes(k)).sort().join(',');
if(process.argv[4])writeFileSync(process.argv[4],JSON.stringify(models.map(b=>({i:b.i,c:b.c,h:b.h,yg:b.yg,y0:b.y0,rise:b.rise,m:b.rf?.m,r:b.r,x:b.x,p:b.p,orr:b.originalRoof,es:b.estimate?.source,cal:b.calibrated,rh:b.referenceHeight,swTop:b.sectionWindows?Math.max(0,...Object.values(b.sectionWindows).flatMap(v=>[v?.[0]??0,...(v?.[1]??[]).map(w=>w?.[3]??0)])):undefined,ph:b.photoRoof,tint:tint(b),sr:b.surveyRidge,se:b.sectionEave,partOf:b.partOf,west:b.west?1:0,k:keys(b),wings:b.surveyWings?.map(w=>({i:w.i,p:w.p,h:w.h,m:w.rf?.m,sr:w.surveyRidge}))}))));
console.log(models.length,'tris',n);
