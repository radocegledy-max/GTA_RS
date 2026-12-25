// node poke.mjs ROOT out.json — where does the terrain mesh stand above the road / pavement surface?
import {readFileSync,writeFileSync} from 'node:fs';
const R=process.argv[2].replace(/\/?$/,'/');
const THREE=await import(R+'node_modules/three/build/three.module.js');
const {buildRimavskaSobotaCity}=await import(R+'src/engine/city.js');
const {DemField}=await import(R+'src/engine/dem.js');
const {useAerialGround}=await import(R+'src/engine/aerialGround.js');
const {addOutbuildings}=await import(R+'src/engine/outbuildings.js');
const read=n=>JSON.parse(readFileSync(R+`public/data/${n}.json`));
const osm=read('rimavska-sobota-osm'),dem=new DemField(read('rimavska-sobota-dem')),models=read('rs-buildings-3d');
const ce=console.error,cl=console.log;console.error=console.log=()=>{};
try{addOutbuildings(models,osm.buildings,dem);}catch(e){}
useAerialGround(dem,models);
const mats=new Proxy({}, {get(t,k){return t[k]??=new THREE.MeshBasicMaterial({name:String(k)})}});
globalThis.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})};
const {cityRoot}=buildRimavskaSobotaCity(new THREE.Scene(),{...osm,buildings:[]},dem,mats);
console.log=cl;
const X0=-1750,Z0=-1550,NX=3300*2,NZ=2900*2,G=new Float32Array(NX*NZ).fill(-1e9);
const ter=cityRoot.children.find(m=>m.material===mats.terrainOrtho).geometry,p=ter.attributes.position,ix=ter.index.array;
for(let j=0;j<ix.length;j+=3){const a=ix[j],b=ix[j+1],c=ix[j+2];
 const ax=p.getX(a),az=p.getZ(a),ay=p.getY(a),bx=p.getX(b),bz=p.getZ(b),by=p.getY(b),cx=p.getX(c),cz=p.getZ(c),cy=p.getY(c);
 const x0=Math.max(0,Math.ceil((Math.min(ax,bx,cx)-X0)*2)),x1=Math.min(NX-1,Math.floor((Math.max(ax,bx,cx)-X0)*2)),z0=Math.max(0,Math.ceil((Math.min(az,bz,cz)-Z0)*2)),z1=Math.min(NZ-1,Math.floor((Math.max(az,bz,cz)-Z0)*2));
 const d=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);if(!d)continue;
 for(let v=z0;v<=z1;v++)for(let u=x0;u<=x1;u++){const x=X0+u/2,z=Z0+v/2,l1=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/d,l2=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/d,l3=1-l1-l2;
  if(l1<-1e-6||l2<-1e-6||l3<-1e-6)continue;const y=l1*ay+l2*by+l3*cy;if(y>G[v*NX+u])G[v*NX+u]=y;}}
const keys=['roadPlain','roadMarked','sidewalk','parkingLot','cobble','roadCycle','hlavneRoadGranite','hlavnePlazaGranite'];
const hits=[];let n=0;const seen=new Set();
cityRoot.traverse(m=>{const k=m.material?.name;if(!m.geometry||!m.material||m.material===mats.terrainOrtho)return;
 if(!/road|sidewalk|parking|cobble|Granite|path|cycle/i.test(k))return;seen.add(k);
 const q=m.geometry.attributes.position,id=m.geometry.index?.array;const tri=id?id.length/3:q.count/3;
 for(let t=0;t<tri;t++){const [a,b,c]=id?[id[3*t],id[3*t+1],id[3*t+2]]:[3*t,3*t+1,3*t+2];
  for(const [wa,wb,wc] of [[1/3,1/3,1/3],[.6,.2,.2],[.2,.6,.2],[.2,.2,.6]]){
   const x=wa*q.getX(a)+wb*q.getX(b)+wc*q.getX(c),z=wa*q.getZ(a)+wb*q.getZ(b)+wc*q.getZ(c),y=wa*q.getY(a)+wb*q.getY(b)+wc*q.getY(c);
   const u=Math.round((x-X0)*2),v=Math.round((z-Z0)*2);if(u<0||v<0||u>=NX||v>=NZ)continue;n++;
   const g=G[v*NX+u];if(g>y+.03)hits.push([+x.toFixed(1),+z.toFixed(1),+(g-y).toFixed(2),k]);}}});
writeFileSync(process.argv[3],JSON.stringify(hits));
console.log('materials',[...seen].join(','),'samples',n,'terrain above surface >3 cm:',hits.length,'>10 cm:',hits.filter(h=>h[2]>.1).length,'>30 cm:',hits.filter(h=>h[2]>.3).length);
