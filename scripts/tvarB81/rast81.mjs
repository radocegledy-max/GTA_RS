// Copy of strechy77/rast77.mjs with the later steps of src/main.js and useRoofs81b() (NO81=1: without).
// meshes, and argument 7 receives every steep face [id, material, ax,ay,az, bx,by,bz, cx,cy,cz] over the plans.
// Copy of roofs67/rast67.mjs with the plans of round 71 (NO71=1: without) and the wall details [x, y, z, kind].
// node rast71.mjs ROOT OUT.f32 [models.json] – top surface of all building meshes on the 0.5 m lidar grid,
// prepared in the order of src/main.js, without a browser. NO67=1 leaves roofFixes67 out (the state before).
import {readFileSync as file,writeFileSync,existsSync} from 'node:fs';
const R=process.argv[2],imp=p=>import(R+'/src/engine/'+p);
const THREE=await import(R+'/node_modules/three/build/three.module.js');
const get=k=>JSON.parse(file(R+'/public/data/'+k+'.json'));
const {buildLoD3Buildings}=await imp('buildings3d.js'),{DemField}=await imp('dem.js'),{useMeasuredHeights}=await imp('surveyHeights.js'),{addOutbuildings}=await imp('outbuildings.js');
const models=get('rs-buildings-3d'),atlas=get('rs-scan-facades'),dem=new DemField(get('rimavska-sobota-dem'));
(await imp('footprintShifts54.js')).applyFootprintShifts54(models,dem);
addOutbuildings(models,get('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,get('rs-bu'),atlas.facades,get('rs-height-estimates'));
(await imp('aerialGround.js')).useAerialGround(dem,models);(await imp('aerialBuildings.js')).useAerialBuildings(models);
(await imp('roofFixes53.js')).useRoofFixes53(models);(await imp('roofFixes54.js')).useRoofFixes54(models);
(await imp('handModels56.js')).useHandModels56(models);(await imp('roofFixes58.js')).useRoofFixes58(models);
(await imp('depot63.js')).useDepot63(models);(await imp('gymnasium60.js')).useGymnasium60(models);(await imp('house1635_60.js')).useHouse1635(models);
if(!process.env.NO71&&existsSync(R+'/src/engine/outlines71.js'))console.log('outlines71',(await imp('outlines71.js')).useOutlines71(models));
if(!process.env.NO67&&existsSync(R+'/src/engine/roofFixes67.js'))console.log('fixes67',(await imp('roofFixes67.js')).useRoofFixes67(models));
if(!process.env.NO73)console.log('floors73',(await imp('floors73.js')).useFloors73(models));
if(!process.env.NO77&&existsSync(R+'/src/engine/roofs77.js'))console.log('roofs77',(await imp('roofs77.js')).useRoofs77(models));
if(!process.env.NO81&&existsSync(R+'/src/engine/roofs81b.js'))console.log('roofs81b',(await imp('roofs81b.js')).useRoofs81b(models));
(await imp('halls79.js')).useHalls79(models);(await imp('overhang80.js')).useFinish80(models);
(await imp('garages78.js')).useGarages78(models);
const mats=new Proxy({},{get:(c,k)=>c[k]??=new THREE.MeshStandardMaterial({name:String(k)})});
const X0=-3300,Z0=-2060,NC=11264,NR=9216,top=new Float32Array(NC*NR).fill(NaN);let n=0,calls=0;const perKey={};
const tri=(a,b,c)=>{n++;
  const ax=(a[0]-X0)*2-.5,az=(a[2]-Z0)*2-.5,bx=(b[0]-X0)*2-.5,bz=(b[2]-Z0)*2-.5,cx=(c[0]-X0)*2-.5,cz=(c[2]-Z0)*2-.5;
  const d=(bx-ax)*(cz-az)-(cx-ax)*(bz-az);if(Math.abs(d)<1e-6)return;
  const i0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),i1=Math.min(NC-1,Math.floor(Math.max(ax,bx,cx))),j0=Math.max(0,Math.ceil(Math.min(az,bz,cz))),j1=Math.min(NR-1,Math.floor(Math.max(az,bz,cz)));
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
    const u=((bx-i)*(cz-j)-(cx-i)*(bz-j))/d,v=((cx-i)*(az-j)-(ax-i)*(cz-j))/d,w=1-u-v;
    if(u<-1e-6||v<-1e-6||w<-1e-6)continue;
    const y=u*a[1]+v*b[1]+w*c[1],k=j*NC+i;if(!(top[k]>=y))top[k]=y;}};
// triangles per building and material: owner = the plan within 1.5 m of the centre of the triangle
const lab=new Int32Array(NC*NR).fill(-1),per={};
for(const b of models){
  const p=b.p;if(!p||p.length<3)continue;
  let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const [x,z] of p){x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z)}
  const i0=Math.max(0,Math.floor((x0-1.5-X0)*2)),i1=Math.min(NC-1,Math.ceil((x1+1.5-X0)*2)),j0=Math.max(0,Math.floor((z0-1.5-Z0)*2)),j1=Math.min(NR-1,Math.ceil((z1+1.5-Z0)*2));
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
    const x=X0+(i+.5)/2,z=Z0+(j+.5)/2;let inside=false,near=false;
    for(let a=0,c=p.length-1;a<p.length;c=a++){
      const [xa,za]=p[a],[xc,zc]=p[c];
      if((za>z)!==(zc>z)&&x<(xc-xa)*(z-za)/(zc-za)+xa)inside=!inside;
      const dx=xc-xa,dz=zc-za,t=Math.max(0,Math.min(1,((x-xa)*dx+(z-za)*dz)/(dx*dx+dz*dz||1)));
      if(Math.hypot(x-xa-t*dx,z-za-t*dz)<1.5)near=true;
    }
    if(inside||(near&&lab[j*NC+i]<0))lab[j*NC+i]=b.partOf??b.i;
  }
}
const wallsOut=[];
const steepFace=(k,a,b,c)=>{const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=Math.hypot(nx,ny,nz);if(l<.02||Math.abs(ny)/l>.2)return;if(Math.max(a[1],b[1],c[1])-Math.min(a[1],b[1],c[1])<.25)return;
  const i=Math.floor(((a[0]+b[0]+c[0])/3-X0)*2),j=Math.floor(((a[2]+b[2]+c[2])/3-Z0)*2),id=i>=0&&j>=0&&i<NC&&j<NR?lab[j*NC+i]:-1;if(id>=0)wallsOut.push([id,k,...[a,b,c].flat().map(q=>+q.toFixed(3))]);};
const own=(k,a,b,c,w)=>{const i=Math.floor(((a[0]+b[0]+c[0])/3-X0)*2),j=Math.floor(((a[2]+b[2]+c[2])/3-Z0)*2);
  const id=i>=0&&j>=0&&i<NC&&j<NR?lab[j*NC+i]:-1;const o=per[id]??={};o[k]=(o[k]??0)+w;};
const glass=(k,a,b,c)=>{if(/^(winGlass|sash|door|shop|gate|garage|scanAtlas)/.test(k))feat.push([+((a[0]+b[0]+c[0])/3).toFixed(2),+((a[1]+b[1]+c[1])/3).toFixed(2),+((a[2]+b[2]+c[2])/3).toFixed(2),k])};
// DRY=1: only the prepared models
const {roofTint}=await imp('roofTint.js');const tint=b=>{const f=b.hallFinish53??b.roofFinish44;return b.photoRoof??(f&&f.key===b.r?f.rgb:roofTint(b.partOf?{...b,i:b.partOf}:b))};
const keys=b=>Object.keys(b).filter(k=>!'i c h yg y0 p s f x'.split(' ').includes(k)).sort().join(',');
if(process.argv[4])writeFileSync(process.argv[4],JSON.stringify(models.map(b=>({i:b.i,c:b.c,h:b.h,yg:b.yg,y0:b.y0,rise:b.rise,m:b.rf?.m,r:b.r,x:b.x,p:b.p,f:b.f,orr:b.originalRoof,es:b.estimate?.source,sw:b.sectionWindows,ph:b.photoRoof,tint:tint(b),sr:b.surveyRidge,se:b.sectionEave,partOf:b.partOf,west:b.west?1:0,k:keys(b),fix:b.roofFix67?1:0,keep:b.roofFix67?.keep?1:0,o71:b.outline71?1:0,f73:b.floors73,body73:b.body73?1:0,mesh:b.roofMesh53,q:b.roofFix53?.q,wings:b.surveyWings?.map(w=>({i:w.i,p:w.p,h:w.h,m:w.rf?.m,sr:w.surveyRidge}))}))));
if(process.env.DRY)process.exit(0);
const cols=[],feat=[];
const builder=new Proxy({},{get:(_,m)=>m==='addTri'?(k,a,b,c)=>{perKey[k]=(perKey[k]??0)+1;own(k,a,b,c,1);glass(k,a,b,c);steepFace(k,a,b,c);tri(a,b,c)}:m==='addQuad'?(k,a,b,c,d)=>{perKey[k]=(perKey[k]??0)+2;own(k,a,b,c,2);glass(k,a,b,c);steepFace(k,a,b,c);steepFace(k,a,c,d);tri(a,b,c);tri(a,c,d)}:()=>{calls++}});
const grid=new Proxy({},{get:()=>()=>{}});
const grid2=new Proxy({},{get:(_,k)=>k==='addPolygon'?p=>{cols.push(p)}:()=>{}});
const root=buildLoD3Buildings(models,dem,mats,builder,grid2,atlas);
{const m=new THREE.Matrix4();root?.traverse?.(o=>{if(!o.isInstancedMesh)return;for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);const e=m.elements;feat.push([+e[12].toFixed(2),+e[13].toFixed(2),+e[14].toFixed(2),o.material?.name??'?'])}});}
if(process.argv[6]){
  const {default:wd}=await import(R+'/src/data/rs-wall-details.json',{with:{type:'json'}});const {default:de}=await import(R+'/src/data/rs-door-edges90.json',{with:{type:'json'}});
  const K=['sectionWindows','homeDoors','surveyGates','photoGates','photoGateSpans','gateCounts','surveyOpenings','westGates'],ep={},en={};
  for(const b of models){if(b.partOf!=null)continue;const s=new Set();for(const k of K)if(b[k]&&typeof b[k]==='object')for(const e of Object.keys(b[k]))if(/^\d+$/.test(e)&&b[k][e]!=null)s.add(+e);
    if(s.size)ep[b.i]=[...s];const e=b.garageEntries??b.garageEntry??b.houseEntry??wd.entrances[b.i]??de[b.i];if(e!=null)en[b.i]=e;}
  writeFileSync(process.argv[6],JSON.stringify({ep,en,feat,cols}));
}
if(process.argv[7])writeFileSync(process.argv[7],JSON.stringify(wallsOut));
writeFileSync(process.argv[3],Buffer.from(top.buffer));
if(process.argv[5])writeFileSync(process.argv[5],JSON.stringify(per));
console.log(models.length,'tris',n,'other builder calls',calls,JSON.stringify(Object.fromEntries(Object.entries(perKey).sort((a,b)=>b[1]-a[1]).slice(0,12))));
