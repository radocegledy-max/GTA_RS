// node bury.mjs ROOT out.bin — ground-hugging flat surfaces of the whole city vs the rendered terrain mesh
import {readFileSync,writeFileSync} from 'node:fs';
const R=process.argv[2].replace(/\/?$/,'/');
const THREE=await import(R+'node_modules/three/build/three.module.js');
const {buildRimavskaSobotaCity}=await import(R+'src/engine/city.js');
const {DemField}=await import(R+'src/engine/dem.js');
const {useAerialGround}=await import(R+'src/engine/aerialGround.js');
const {addOutbuildings}=await import(R+'src/engine/outbuildings.js');
const read=n=>JSON.parse(readFileSync(R+`public/data/${n}.json`));
const osm=read('rimavska-sobota-osm'),dem=new DemField(read('rimavska-sobota-dem')),models=read('rs-buildings-3d');
const cl=console.log;console.error=console.log=console.warn=()=>{};
const I=async(f)=>import(R+'src/engine/'+f);const J=f=>JSON.parse(readFileSync(R+f));
const westRoads=J('src/data/sobotka-roads.json');
for(const {id,p} of westRoads.adjustments)osm.roads[id].p=p;osm.roads.push(...westRoads.roads);(await I('roadFits.js')).applyRoadFits(osm);osm.waterways.push(...westRoads.waterways);osm.walks=westRoads.walks;(await I('rsPaths.js')).addRsPaths(osm);
const scanFacades=read('rs-scan-facades'),survey=read('rs-bu'),estimates=read('rs-height-estimates');
const {applyHeights}=await I('heights.js');const {OROL_ID,OROL_EAVE}=await I('ciernyOrol.js');const {HEKSCHOV_EAVE}=await I('hekschov.js');const {churchTips,civicTops}=await I('landmarks.js');
applyHeights([{i:2351,h:survey[2351]?.h??5},{i:2182,h:HEKSCHOV_EAVE},{i:OROL_ID,h:OROL_EAVE},...Object.entries(churchTips).map(([id,h])=>({i:Number(id),h})),...Object.entries(civicTops).map(([id,h])=>({i:Number(id),h}))]);
addOutbuildings(models,osm.buildings,dem);(await I('surveyHeights.js')).useMeasuredHeights(models,survey,scanFacades?.facades,estimates);applyHeights(models);
useAerialGround(dem,models);(await I('aerialBuildings.js')).useAerialBuildings(models);
try{(await I('roofFixes53.js')).useRoofFixes53(models);cl('roof fixes 53 applied');}catch(e){cl('no roofFixes53')}
const mats=new Proxy({}, {get(t,k){return t[k]??=new THREE.MeshBasicMaterial({name:String(k)})}});
const grad={addColorStop(){}},ctx=new Proxy({},{get:(t,k)=>k==='canvas'?cv:/Gradient|Pattern/.test(k)?()=>grad:k==='measureText'?()=>({width:1}):/ImageData/.test(k)?()=>({data:new Uint8ClampedArray(64*64*4),width:64,height:64}):()=>{},set:()=>true});
const cv={getContext:()=>ctx,width:64,height:64,style:{},toDataURL:()=>''};
const el=()=>({...cv,addEventListener(){},removeEventListener(){},setAttribute(){}});globalThis.document={createElement:el,createElementNS:el};
const {cityRoot}=buildRimavskaSobotaCity(new THREE.Scene(),osm,dem,mats,undefined,models,null,null,null);
console.log=cl;for(const [k,v] of Object.entries(mats))if(v?.isMaterial&&!v.name)v.name=k==="rimavaFlow"?"riverSurface":k==="rimavaBank"?"riverMargin":k;
const X0=-1750,Z0=-1550,NX=3300*2,NZ=2900*2,G=new Float32Array(NX*NZ).fill(-1e9);
const ter=cityRoot.children.find(m=>m.material===mats.terrainOrtho).geometry,p=ter.attributes.position,ix=ter.index.array;
for(let j=0;j<ix.length;j+=3){const a=ix[j],b=ix[j+1],c=ix[j+2];
 const ax=p.getX(a),az=p.getZ(a),ay=p.getY(a),bx=p.getX(b),bz=p.getZ(b),by=p.getY(b),cx=p.getX(c),cz=p.getZ(c),cy=p.getY(c);
 const x0=Math.max(0,Math.ceil((Math.min(ax,bx,cx)-X0)*2)),x1=Math.min(NX-1,Math.floor((Math.max(ax,bx,cx)-X0)*2)),z0=Math.max(0,Math.ceil((Math.min(az,bz,cz)-Z0)*2)),z1=Math.min(NZ-1,Math.floor((Math.max(az,bz,cz)-Z0)*2));
 const d=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);if(!d)continue;
 for(let v=z0;v<=z1;v++)for(let u=x0;u<=x1;u++){const x=X0+u/2,z=Z0+v/2,l1=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/d,l2=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/d,l3=1-l1-l2;
  if(l1<-1e-6||l2<-1e-6||l3<-1e-6)continue;const y=l1*ay+l2*by+l3*cy;if(y>G[v*NX+u])G[v*NX+u]=y;}}
// per 0.5 m cell: lowest top of a flat surface lying within ±0.6 m of the terrain, and its material
const S=new Float32Array(NX*NZ).fill(1e9),Mk=new Uint8Array(NX*NZ),names=[''];
cityRoot.traverse(m=>{if(!m.geometry||!m.material||m.material===mats.terrainOrtho||m.isInstancedMesh)return;const k=m.material.name;
 if(/water|rimava|glass|leaf|tree|crown|roof/i.test(k))return;
 const q=m.geometry.attributes.position,id=m.geometry.index?.array;if(!q)return;const tri=id?id.length/3:q.count/3;let ki=names.indexOf(k);if(ki<0){names.push(k);ki=names.length-1;}
 for(let t=0;t<tri;t++){const [a,b,c]=id?[id[3*t],id[3*t+1],id[3*t+2]]:[3*t,3*t+1,3*t+2];
  const ax=q.getX(a),az=q.getZ(a),ay=q.getY(a),bx=q.getX(b),bz=q.getZ(b),by=q.getY(b),cx=q.getX(c),cz=q.getZ(c),cy=q.getY(c);
  const d=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);if(Math.abs(d)<.02)continue;
  // steepness: skip walls
  const ux=bx-ax,uy=by-ay,uz=bz-az,vx=cx-ax,vy=cy-ay,vz=cz-az,ny=Math.abs(uz*vx-ux*vz),nl=Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx);if(ny<.8*nl)continue;
  const x0=Math.max(0,Math.ceil((Math.min(ax,bx,cx)-X0)*2)),x1=Math.min(NX-1,Math.floor((Math.max(ax,bx,cx)-X0)*2)),z0=Math.max(0,Math.ceil((Math.min(az,bz,cz)-Z0)*2)),z1=Math.min(NZ-1,Math.floor((Math.max(az,bz,cz)-Z0)*2));
  for(let v=z0;v<=z1;v++)for(let u=x0;u<=x1;u++){const x=X0+u/2,z=Z0+v/2,l1=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/d,l2=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/d,l3=1-l1-l2;
   if(l1<-1e-6||l2<-1e-6||l3<-1e-6)continue;const y=l1*ay+l2*by+l3*cy,g=G[v*NX+u];if(Math.abs(y-g)>3||!/sidewalk|parkingLot/.test(k))continue;
   // keep the highest ground-hugging surface: that is the one seen from above
   const n=v*NX+u;if(S[n]>1e8||y>S[n]){S[n]=y;Mk[n]=ki;}}}});
const D=new Float32Array(NX*NZ);for(let n=0;n<NX*NZ;n++)D[n]=S[n]>1e8?NaN:G[n]-S[n];
writeFileSync(process.argv[3],Buffer.from(D.buffer));writeFileSync(process.argv[3]+'.mat',Buffer.from(Mk.buffer));writeFileSync(process.argv[3]+'.names',JSON.stringify(names));
let n=0,b=0;for(const d of D){if(d===d){n++;if(d>.02)b++;}}console.log('surface cells',n,'m2',n/4,'buried >2cm m2',b/4);
