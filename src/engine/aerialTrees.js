// Trees seen by the state airborne scan (DMP 1.0 over DMR 5.0, ÚGKK SR,
// CC BY 4.0) and still green on the 2024 orthophoto (GKÚ, NLC).
// Position, height and crown width are measured. Species are not known, so
// all of them use the neutral broadleaf crown. Regenerate with
// scripts/aerial/.
import * as THREE from 'three';
import {treeOnRoof71} from './outlines71.js';
import data from '../data/aerial-trees.json' with {type:'json'};
import {dropped58} from './treeDrops58.js';

const heights=new Map();
for(let i=0;i<data.heights.length;i+=3)heights.set(data.heights[i]+','+data.heights[i+1],data.heights[i+2]/10);

// Earlier trees keep their place. The scan only corrects a height that is
// more than 3 m short or 4 m too tall.
export function scannedHeight(x,z,h){
  return heights.get(Math.round(x*10)+','+Math.round(z*10))??h;
}

const CELL=200,NEAR=420,KEEP=520,CARDS=8,FAR_CARDS=3;
const palette=[0xe0ead0,0xcbdcb8,0xeae5be,0xc7d6b4,0xd4e2be].map(c=>new THREE.Color(c));

export function treeCells(flat=data.trees){
  const cells=new Map();
  for(let i=0;i<flat.length;i+=4){
    if(flat===data.trees&&(dropped58(flat[i],flat[i+1])||treeOnRoof71(flat[i],flat[i+1])))continue;
    const x=flat[i]/10,z=flat[i+1]/10,key=Math.floor(x/CELL)+','+Math.floor(z/CELL);
    let c=cells.get(key);
    if(!c)cells.set(key,c={x:(Math.floor(x/CELL)+.5)*CELL,z:(Math.floor(z/CELL)+.5)*CELL,trees:[]});
    c.trees.push([x,z,flat[i+2]/10,flat[i+3]/20]);
  }
  return [...cells.values()];
}

function random(x,z){
  let s=(Math.round(x*10)*73856093^Math.round(z*10)*19349663)>>>0;
  s=s%2147483646+1;
  return ()=>{s=(s*16807)%2147483647;return (s-1)/2147483646;};
}

export function addAerialTrees(root,dem,mats,cells=treeCells(),name='AerialTrees'){
  const group=new THREE.Group();group.name=name;
  const plane=new THREE.PlaneGeometry(1,1);
  const trunk=new THREE.CylinderGeometry(.14,.27,1,5,1,true);trunk.translate(0,.5,0);
  const o=new THREE.Object3D(),col=new THREE.Color();

  function crown(mesh,k,[x,z,h,w],y,n,rand,tone){
    // The top of the crown sits at the scanned height.
    const R=.38*h*w,V=.36*h,cy=y+h*.62;
    for(let c=0;c<n;c++){
      const far=n===FAR_CARDS,layer=far?0:c<4?0:c<7?1:2;
      const ang=c/(far?3:layer===0?4:3)*Math.PI*(far?1:2)+layer*.72+(rand()-.5)*.35;
      const rad=far?0:R*(layer===2?.14:layer===0?.44:.3);
      const dy=far?0:V*(layer===0?-.12:layer===1?.1:.34);
      const s=far?2.25:(layer===2?1.55:1.8)*(.9+rand()*.2);
      o.position.set(x+Math.cos(ang)*rad,cy+dy,z+Math.sin(ang)*rad);
      o.rotation.set(far?.12:(layer===2?.92:layer===1?.46:.32)+(rand()-.5)*.2,ang+Math.PI*.5,(rand()-.5)*.25);
      o.scale.set(R*s,V*s,1);o.updateMatrix();mesh.setMatrixAt(k,o.matrix);
      col.copy(palette[(tone+c)%palette.length]).multiplyScalar(layer===2?1.12:layer===0&&!far?.88:1);
      mesh.setColorAt(k++,col);
    }
    return k;
  }
  const tone=([x,z])=>Math.abs(Math.round(x*7+z*13))%palette.length;
  const baseY=([x,z])=>dem.heightAt(x,z)+(dem.channelDepth?.(x,z)??0)-.14;

  for(const cell of cells){
    const far=cell.far=new THREE.InstancedMesh(plane,mats.treeLeafCard,cell.trees.length*FAR_CARDS);
    let k=0;
    for(const t of cell.trees)k=crown(far,k,t,baseY(t),FAR_CARDS,random(t[0],t[1]),tone(t));
    far.computeBoundingSphere();group.add(far);
  }

  function build(cell){
    const n=cell.trees.length,leaves=new THREE.InstancedMesh(plane,mats.treeLeafCard,n*CARDS);
    const trunks=new THREE.InstancedMesh(trunk,mats.treeBark,n);
    let k=0;
    cell.trees.forEach((t,i)=>{
      const [x,z,h]=t,y=baseY(t),rand=random(x,z),r=Math.min(1.4,Math.max(.35,h/11));
      o.position.set(x,y,z);o.rotation.set((rand()-.5)*.05,rand()*6.28,(rand()-.5)*.05);o.scale.set(r,h*.6,r);
      o.updateMatrix();trunks.setMatrixAt(i,o.matrix);
      k=crown(leaves,k,t,y,CARDS,rand,tone(t));
    });
    for(const m of [leaves,trunks]){m.castShadow=m.receiveShadow=true;m.computeBoundingSphere();group.add(m);}
    cell.near=[leaves,trunks];cell.far.visible=false;
  }
  function drop(cell){
    for(const m of cell.near){group.remove(m);m.dispose();}
    cell.near=null;cell.far.visible=true;
  }
  // Detailed crowns only around the camera, at most two cells per call.
  let lx=Infinity,lz=Infinity;
  function update(x,z,limit=2){
    if(limit===2&&Math.hypot(x-lx,z-lz)<12)return;
    let left=limit;
    for(const cell of cells){
      const d=Math.hypot(cell.x-x,cell.z-z);
      if(!cell.near&&d<NEAR){if(left-->0)build(cell);}
      else if(cell.near&&d>KEEP)drop(cell);
    }
    if(left>=0){lx=x;lz=z;}
  }
  const probe=new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(9),3)),
    new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false,depthTest:false}));
  probe.frustumCulled=false;
  const at=new THREE.Vector3();
  probe.onBeforeRender=(_r,_s,camera)=>{at.setFromMatrixPosition(camera.matrixWorld);queueMicrotask(()=>update(at.x,at.z));};
  group.add(probe);
  group.userData.update=update;
  root.add(group);
  return group;
}
