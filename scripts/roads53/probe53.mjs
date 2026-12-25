// node probe.mjs WORKTREE OUTPREFIX — headless build of the street layer; rasterises top road-ish surfaces at 0.5 m
import {readFileSync,writeFileSync} from 'node:fs';
const A=process.argv[2],out=process.argv[3];
const THREE=await import(A+'/node_modules/three/build/three.module.js').catch(()=>import('three'));
const imp=p=>import(A+'/src/'+p);
const {buildRimavskaSobotaCity}=await imp('engine/city.js');
const {DemField}=await imp('engine/dem.js');
const {applyRoadFits}=await imp('engine/roadFits.js');
const {useAerialGround}=await imp('engine/aerialGround.js');
const west=JSON.parse(readFileSync(A+'/src/data/sobotka-roads.json'));
const read=n=>JSON.parse(readFileSync(A+'/public/data/'+n+'.json'));
const osm=read('rimavska-sobota-osm');
for(const {id,p} of west.adjustments)osm.roads[id].p=p;
osm.roads.push(...west.roads);applyRoadFits(osm);osm.waterways.push(...west.waterways);osm.walks=west.walks;
const main=readFileSync(A+'/src/main.js','utf8');
const m=main.match(/import\s*\{[^}]*addRsPaths[^}]*\}\s*from\s*'\.\/([^']+)'/);
if(m){const {addRsPaths}=await imp(m[1]);addRsPaths(osm);}
writeFileSync(out+'_roads.json',JSON.stringify({roads:osm.roads.map(r=>({p:r.p,t:r.t,n:r.n,bridge:r.bridge,w:r.width??null,s:r.surface??null,k:Object.keys(r).filter(k=>!['p','t','n'].includes(k)).join(',')})),cycleways:osm.cycleways,walks:osm.walks}));
const dem=new DemField(read('rimavska-sobota-dem'));
const {addOutbuildings}=await imp('engine/outbuildings.js');const {useMeasuredHeights}=await imp('engine/surveyHeights.js');
const models=read('rs-buildings-3d');addOutbuildings(models,osm.buildings,dem);
useMeasuredHeights(models,read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates'));
console.log('insets',!!dem.kosickaPumpGround,!!dem.narcisovaGround,!!dem.westWorksGround);
console.log('aerial',useAerialGround(dem,models));
const ctx=new Proxy({measureText:()=>({width:90}),createRadialGradient:()=>({addColorStop(){}}),createLinearGradient:()=>({addColorStop(){}}),getImageData:()=>({data:new Uint8ClampedArray(4)})},{get:(t,k)=>t[k]??(()=>{})});
globalThis.document={createElement:()=>({getContext:()=>ctx,width:0,height:0,style:{}})};
const names=new Map();
const mats=new Proxy({}, {get:(t,k)=>{if(typeof k!=='string')return undefined;if(!t[k]){t[k]=new THREE.MeshStandardMaterial({name:k,map:new THREE.Texture()});names.set(t[k],k);}return t[k];}});
const scene=new THREE.Scene();
const city=buildRimavskaSobotaCity(scene,osm,dem,mats,[],null,null,null,null);
const X0=-2600,Z0=-1700,P=.5,NX=Math.round((1700-X0)/P),NZ=Math.round((1700-Z0)/P);
const H=new Float32Array(NX*NZ).fill(-999),M=new Uint8Array(NX*NZ);
const TH=new Float32Array(NX*NZ).fill(-999);
const ids=[''];const idOf=n=>{let i=ids.indexOf(n);if(i<0){i=ids.length;ids.push(n);}return i;};
const stats={};
city.cityRoot.updateMatrixWorld(true);
city.cityRoot.traverse(o=>{
  if(!o.isMesh||!o.geometry?.attributes?.position)return;
  const n=o.material?.name||names.get(o.material)||'?';
  const g=o.geometry,p=g.attributes.position,ix=g.index;const cnt=ix?ix.count:p.count;
  stats[n]=(stats[n]||0)+cnt/3;
  const terr=/terrain/i.test(n);
  const id=idOf(n);const v=[new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()];
  for(let i=0;i<cnt;i+=3){
    for(let j=0;j<3;j++){v[j].fromBufferAttribute(p,ix?ix.getX(i+j):i+j).applyMatrix4(o.matrixWorld);}
    const [a,b,c]=v;
    const nx=(b.y-a.y)*(c.z-a.z)-(b.z-a.z)*(c.y-a.y),ny=(b.z-a.z)*(c.x-a.x)-(b.x-a.x)*(c.z-a.z),nz=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
    const nl=Math.hypot(nx,ny,nz);if(nl<1e-9||Math.abs(ny)/nl<.5)continue; // only near-horizontal faces
    const lox=Math.max(0,Math.ceil((Math.min(a.x,b.x,c.x)-X0)/P)),hix=Math.min(NX-1,Math.floor((Math.max(a.x,b.x,c.x)-X0)/P));
    const loz=Math.max(0,Math.ceil((Math.min(a.z,b.z,c.z)-Z0)/P)),hiz=Math.min(NZ-1,Math.floor((Math.max(a.z,b.z,c.z)-Z0)/P));
    const den=(b.z-c.z)*(a.x-c.x)+(c.x-b.x)*(a.z-c.z);if(Math.abs(den)<1e-12)continue;
    for(let zi=loz;zi<=hiz;zi++)for(let xi=lox;xi<=hix;xi++){
      const x=X0+xi*P,z=Z0+zi*P;
      const w0=((b.z-c.z)*(x-c.x)+(c.x-b.x)*(z-c.z))/den,w1=((c.z-a.z)*(x-c.x)+(a.x-c.x)*(z-c.z))/den,w2=1-w0-w1;
      if(w0<-1e-6||w1<-1e-6||w2<-1e-6)continue;
      const y=w0*a.y+w1*b.y+w2*c.y,k=zi*NX+xi;
      if(terr){if(y>TH[k])TH[k]=y;}
      else if(y>H[k]){H[k]=y;M[k]=id;}
    }
  }
});
writeFileSync(out+'_h.f32',Buffer.from(H.buffer));writeFileSync(out+'_t.f32',Buffer.from(TH.buffer));writeFileSync(out+'_m.u8',Buffer.from(M.buffer));
writeFileSync(out+'_meta.json',JSON.stringify({X0,Z0,P,NX,NZ,ids,stats}));
console.log(ids.length,'materials');
