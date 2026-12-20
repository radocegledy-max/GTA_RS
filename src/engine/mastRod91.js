import {Vector3} from 'three';

const material='anthraciteMetal';

export function rod(builder,a,b,gauge,colour){
  const u=new Vector3().subVectors(b,a),len=u.length();
  u.normalize();
  const v=new Vector3().crossVectors(u,Math.abs(u.y)<.9?new Vector3(0,1,0):new Vector3(1,0,0)).normalize();
  const w=new Vector3().crossVectors(u,v);
  const corners=p=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>
    p.clone().addScaledVector(v,i*gauge/2).addScaledVector(w,j*gauge/2).toArray());
  const near=corners(a),far=corners(b);
  function face(p,q,r,s,n,h){
    builder.addQuad(material,p,q,r,s,[0,0],[gauge,0],[gauge,h],[0,h],n.toArray(),colour);
  }
  const normals=[w.clone().negate(),v,w,v.clone().negate()];
  for(let i=0;i<4;i++){
    const j=(i+1)%4;
    face(near[i],near[j],far[j],far[i],normals[i],len);
  }
  face(...near.reverse(),u.clone().negate(),gauge);
  face(...far,u,gauge);
}
