import * as THREE from 'three';

// A single material can span the whole map. Keep its GPU buffers shared,
// but let Three reject distant sectors separately for the driver and sun.
// Only immutable, opaque, indexed geometry made by BucketBuilder is split.
export function sectorMeshes(mesh,span=440){
  const g=mesh.geometry, pos=g?.attributes.position, ids=g?.index;
  if(!mesh.isMesh || mesh.isInstancedMesh || mesh.isSkinnedMesh || !ids || ids.count<90000 ||
    !pos || pos.isInterleavedBufferAttribute || pos.itemSize!==3 || mesh.children.length ||
    mesh.material.transparent || Array.isArray(mesh.material) || g.groups.length ||
    g.drawRange.start || g.drawRange.count!==Infinity || !mesh.frustumCulled)return;
  const p=pos.array,index=ids.array;
  const sectors=new Map();
  const keys=new Int32Array(index.length/3);
  for(let i=0;i<index.length;i+=3){
    const j=index[i]*3;
    const k=Math.floor(p[j]/span)*65536+Math.floor(p[j+2]/span);
    keys[i/3]=k;
    let sector=sectors.get(k);
    if(!sector){
      sector={count:0, min:[Infinity,Infinity,Infinity], max:[-Infinity,-Infinity,-Infinity]};
      sectors.set(k,sector);
    }
    sector.count+=3;
    for(let v=i;v<i+3;v++){
      const n=index[v]*3;
      for(let d=0;d<3;d++){
        const a=p[n+d];
        if(a<sector.min[d])sector.min[d]=a;
        if(a>sector.max[d])sector.max[d]=a;
      }
    }
  }
  if(sectors.size<2)return;
  const sorted=new index.constructor(index.length);
  const buffer=new THREE.BufferAttribute(sorted,1);
  let start=0;
  const batch=new THREE.Group();
  for(const s of sectors.values()){
    const part=new THREE.BufferGeometry();
    for(const [name,attr] of Object.entries(g.attributes))part.setAttribute(name,attr);
    part.setIndex(buffer);
    part.setDrawRange(start,s.count);
    part.boundingBox=new THREE.Box3(new THREE.Vector3(...s.min),new THREE.Vector3(...s.max));
    part.boundingSphere=part.boundingBox.getBoundingSphere(new THREE.Sphere());
    const child=mesh.clone(false);
    child.geometry=part;
    batch.add(child);
    s.next=start;
    start+=s.count;
  }
  for(let i=0;i<index.length;i+=3){
    const s=sectors.get(keys[i/3]);
    sorted[s.next++]=index[i];
    sorted[s.next++]=index[i+1];
    sorted[s.next++]=index[i+2];
  }
  return batch;
}

export function partitionDriveGeometry(cityRoot){
  for(const group of cityRoot.children){
    if(!group.isGroup)continue;
    for(const mesh of [...group.children]){
      const batch=sectorMeshes(mesh);
      if(batch)group.remove(mesh).add(batch);
    }
  }
}
