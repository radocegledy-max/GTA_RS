// Geometry half of airborne_audit.py. stdin: [{id,baseY}]. stdout: binary
// Float64 records [id,x0,y0,z0,x1,y1,z1,x2,y2,z2] in local world metres.
import {readFileSync} from 'node:fs';
import {once} from 'node:events';
import * as THREE from 'three';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {buildRimavskaSobotaLandmarks,createCatholicChurch,createReformedChurch,createCivicBuilding} from '../src/engine/landmarks.js';
import {createHekschov} from '../src/engine/hekschov.js';
import {createOrolModel,OROL_ID} from '../src/engine/ciernyOrol.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {fitFronts} from '../src/engine/photoGeometry.js';

const requested=JSON.parse(readFileSync(0,'utf8'));
const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const dem=new DemField(read('rimavska-sobota-dem'));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const scan=fitFronts(models,atlas,()=>{});
const byId=new Map(models.map(b=>[b.i,b]));
// Text artwork is irrelevant to surface position.
const ctx=new Proxy({measureText:()=>({width:90})},{get:(target,key)=>target[key]??(()=>{})});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const mats=new Proxy({}, {get:(target,key)=>target[key]??=new THREE.MeshStandardMaterial({name:key,map:new THREE.Texture()})});
// Local scene anchors for landmarks outside the flight swath. Other models
// use their usual constructors above or the batched LoD3 pipeline below.
const anchor={2046:[-40,-166],2166:[-165,102],4049:[-658,-350],2351:[-102,422],
  2133:[-112,436],3213:[-62,445],3897:[877,926],3868:[820,685]};
let special;
function geometry(id){
  if(anchor[id]){
    const [x,z]=anchor[id];
    special??=buildRimavskaSobotaLandmarks(new THREE.Scene(),dem,mats,null,read('rs-bu')[2351]?.h??5).root;
    const matches=special.children.filter(o=>o.isGroup && Math.hypot(o.position.x-x,o.position.z-z)<2);
    if(matches.length!==1)throw Error('Missing or ambiguous landmark '+id);
    return matches[0];
  }
  // Use the same entry points and default heights as the live landmark
  // group, so object identity is independent of name, location or order.
  if(id===2165)return createCatholicChurch(dem,mats);
  if(id===2099)return createReformedChurch(dem,mats);
  if(id===2182)return createHekschov(dem,mats);
  if(id===OROL_ID)return createOrolModel(dem,mats);
  if(id===2168||id===3055)return createCivicBuilding(id,dem,mats);
  const model=byId.get(id);
  if(!model)throw Error('Missing model '+id);
  const builder=new BucketBuilder();
  const root=buildLoD3Buildings([{...model,s:null}],dem,mats,builder,new SpatialCollisionGrid(),scan);
  root.add(builder.buildMeshes(mats));
  return root;
}

function triangles(id,baseY,minimumHeight=1.5){
  const root=geometry(id),out=[];
  root.updateMatrixWorld(true);
  root.traverseVisible(mesh=>{
    if(!mesh.isMesh||mesh.material?.visible===false)return;
    const {index,attributes:{position:p},drawRange}=mesh.geometry;
    const end=Math.min(index?.count??p.count,drawRange.start+drawRange.count);
    const world=new THREE.Matrix4(),v=new THREE.Vector3();
    const vertices=new Float64Array(3*p.count);
    for(let i=0;i<(mesh.isInstancedMesh?mesh.count:1);i++){
      if(mesh.isInstancedMesh){
        mesh.getMatrixAt(i,world);
        world.premultiply(mesh.matrixWorld);
      }else world.copy(mesh.matrixWorld);
      for(let j=0;j<p.count;j++)v.fromBufferAttribute(p,j).applyMatrix4(world).toArray(vertices,3*j);
      const at=j=>3*(index?index.getX(j):j);
      for(let j=drawRange.start;j+2<end;j+=3){
        const a=at(j),b=at(j+1),c=at(j+2),q=vertices;
        if(!Number.isFinite(q[a]+q[a+1]+q[a+2]+q[b]+q[b+1]+q[b+2]+q[c]+q[c+1]+q[c+2]))
          throw Error('Non-finite mesh '+id);
        // Keep both windings. The upper envelope includes dormers, towers,
        // parapets, roof equipment and the real shapes of sloping surfaces.
        if(Math.max(q[a+1],q[b+1],q[c+1])<baseY+minimumHeight)continue;
        const area2=(q[b]-q[a])*(q[c+2]-q[a+2])-(q[c]-q[a])*(q[b+2]-q[a+2]);
        if(Math.abs(area2)<1e-7)continue;
        out.push(id,q[a],q[a+1],q[a+2],q[b],q[b+1],q[b+2],q[c],q[c+1],q[c+2]);
      }
    }
  });
  if(!out.length)throw Error('No geometry for '+id);
  return Buffer.from(new Float64Array(out).buffer);
}
for(const {id,baseY,minimumHeight} of requested){
  if(!process.stdout.write(triangles(id,baseY,minimumHeight)))await once(process.stdout,'drain');
}
