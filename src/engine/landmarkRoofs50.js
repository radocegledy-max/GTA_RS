import * as THREE from 'three';
import {squareMesh} from './squareRoofMesh.js';

// Plan coordinates are local to each landmark. A plane is [m,n,h] for
// y = mx + nz + h. Transform the planes, not the street mesh, into the
// existing polygon clipper's coordinate system (U along edge 0, V inward).
// Edges are returned subdivided at changes of slope to seal the gables.
export function landmarkEnvelope(p,floor,wings,patch,wall){
  const [[x,z],[a,b]]=p,L=Math.hypot(a-x,b-z),dx=(a-x)/L,dz=(b-z)/L;
  const local=wings.map(slopes=>slopes.map(([m,n,h])=>[m*dx+n*dz,m*dz-n*dx,h+x*m+z*n]));
  const {cells,outer}=squareMesh({p},{edge:0,eave:floor,wings:local});
  for(const [poly,[m,n,h]] of cells){
    const points=poly.map(([u,v])=>[x+dx*u+dz*v,m*u+n*v+h,z+dz*u-dx*v]);
    const pitch=Math.hypot(m,n);
    const uv=poly.map(([u,v])=>pitch<.02?[u/3.2,v/3.2]:
      [(n*u-m*v)/pitch/3.2,(m*u+n*v)*Math.hypot(pitch,1)/pitch/3.2]);
    for(let i=2;i<points.length;i++){
      const [a,b,c]=[poly[0],poly[i-1],poly[i]];
      if(Math.abs((b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]))<1e-8)continue;
      patch([points[0],points[i-1],points[i]],[uv[0],uv[i-1],uv[i]],pitch);
    }
    for(const [i,[u,v]] of poly.entries()){
      const j=(i+1)%poly.length,[s,t]=poly[j];
      if(Math.hypot(u-s,v-t)<1e-6)continue;
      for(const [k,[U,V]] of outer.entries()){
        const [S,T]=outer[(k+1)%outer.length],A=S-U,B=T-V;
        if(Math.abs((u-U)*B-(v-V)*A)+Math.abs((s-U)*B-(t-V)*A)>1e-6*Math.hypot(A,B))continue;
        if((u-U)*(u-S)+(v-V)*(v-T)>1e-5 || (s-U)*(s-S)+(t-V)*(t-T)>1e-5)continue;
        wall(k,points[i],points[j]);
        break;
      }
    }
  }
}

// Collect coplanar pieces by finish. Each triangle has separate normals at
// the crease, and texture coordinates are in metres, not bounding-box UVs.
export function roofFaces(){
  const xyz=[],uv=[];
  function face(points,coords,normal=[0,1,0]){
    const A=new THREE.Vector3().fromArray(points[0]);
    for(let i=2;i<points.length;i++){
      const n=new THREE.Vector3().fromArray(points[i-1]).sub(A)
        .cross(new THREE.Vector3().fromArray(points[i]).sub(A));
      if(n.lengthSq()<1e-14)continue;
      const flip=n.x*normal[0]+n.y*normal[1]+n.z*normal[2]<0;
      for(const j of flip?[0,i,i-1]:[0,i-1,i]){
        xyz.push(...points[j]);
        uv.push(...coords[j]);
      }
    }
  }
  function edge(a,b,base,normal){
    const x=Math.hypot(b[0]-a[0],b[2]-a[2])/3;
    face([[a[0],base,a[2]],[b[0],base,b[2]],b,a],
      [[0,0],[x,0],[x,(b[1]-base)/3],[0,(a[1]-base)/3]],normal);
  }
  function finish(){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.computeVertexNormals();
    return g;
  }
  return {face,edge,finish};
}
