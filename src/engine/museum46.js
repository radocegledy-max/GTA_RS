import * as THREE from 'three';

// Gemersko-malohontské múzeum, Nám. M. Tompu 14/5, RS_2046.
// The OSM ring already separates the short link to building 2124.
// Keep it as a separate building. Coordinates are also the collision outline.
export const museumPlan=[
  [-16.1,-149.1],[-33.3,-134.6],[-40.2,-143.1],[-37.3,-145.4],
  [-73,-187.8],[-57,-198.2],[-42.9,-181.3],[-42.7,-181.5],[-36.2,-173.7],
  [-29.7,-165.9],[-30,-165.8]
];
// Profiles in registered t_-1_-2 and t_-1_-3. The lower pavement returns
// vary from +1.00 in the NW to +1.55 in the SE relative to the old anchor.
// Use +1.33 m as a local datum. Fit steps to the actual in-game pavement.
const datum=1.33, eave=13.12-datum, ridge=19.32-datum;
export const museumTop=21.79-datum; // chimney cap, not the roof ridge
const dx=.64390637,dz=.76510487;
const northWest=[-33.63,-29.95,-26.32,-22.73,-19.09,-15.47];
const central=[-11.39,-7.87,.17,4.14];
const southEast=[7.91,11.38,15.15,18.75,22.26,25.89];

export function createMuseum46(dem,mats,colliders=[]){
  const g=new THREE.Group(),mx=-39.9,mz=-166;
  g.position.set(mx,dem.heightAt(mx,mz),mz);
  g.rotation.y=-Math.atan2(dz,dx);
  colliders.push({type:'poly',pts:museumPlan.map(p=>p.slice())});
  // u increases towards the SE, v points into the square, opposite local Z.
  const p=museumPlan.map(([x,z])=>[(x-mx)*dx+(z-mz)*dz,(x-mx)*dz-(z-mz)*dx]);
  const finish=(hex,template=mats.plasterClean)=>{
    const mat=template.clone();
    mat.color.setHex(hex);
    mat.vertexColors=false;
    mat.name='CO_plaster_'+mat.color.getHexString();
    return mat;
  };
  const pink=finish(0xe4c3bb),ivory=finish(0xf1dfc7),skirt=finish(0x9c5e50);
  const ledge=finish(0xc0a188),oak=finish(0x50342e),inset=finish(0x382d30);
  const glass=finish(0x526372,mats.cathedralGlass);
  glass.transparent=false;glass.opacity=1;
  const batches=new Map(), surfaces=new Map();
  function box(mat,x,y,v,w,h,d,yaw=0){
    const t=new THREE.Matrix4().makeRotationY(yaw);
    t.scale(new THREE.Vector3(w,h,d)).setPosition(x,y,-v);
    if(!batches.has(mat))batches.set(mat,[]);
    batches.get(mat).push(t);
  }
  function face(mat,vertices,normal,roof=false){
    if(!surfaces.has(mat))surfaces.set(mat,{positions:[],uv:[]});
    const {positions,uv}=surfaces.get(mat);
    const points=vertices.map(([x,v,y])=>new THREE.Vector3(x,y,-v));
    const a=points[0],N=new THREE.Vector3(...normal);
    for(let i=1;i<points.length-1;i++){
      let b=points[i],c=points[i+1];
      const cross=new THREE.Vector3().crossVectors(b.clone().sub(a),c.clone().sub(a));
      if(cross.dot(N)<0)[b,c]=[c,b];
      for(const q of [a,b,c]){
        positions.push(...q.toArray());
        if(roof)uv.push(q.x/3,q.z/2.5);
        else uv.push((q.x*N.z-q.z*N.x)/3,q.y/3);
      }
    }
  }
  function side(A,B){
    const [x,v]=A,du=B[0]-x,dv=B[1]-v,L=Math.hypot(du,dv);
    const co=du/L,si=dv/L,yaw=Math.atan2(si,co),normal=[-si,0,-co];
    const point=(s,h,offset=0)=>[x+s*co-offset*si,v+s*si+offset*co,h];
    const band=(m,s,y,o,w,h,d)=>{
      const [u,q]=point(s,y,o);
      box(m,u,y,q,w,h,d,yaw);
    };
    function patch(l,r,b,t,m=pink){
      if(r<=l||t<=b)return;
      face(m,[point(l,b),point(r,b),point(r,t),point(l,t)],normal);
    }
    const cornice=(mat,y,h,d)=>band(mat,L/2,y,d*.5-.012,L+.035,h,d);
    return {L,point,patch,band,cornice,normal,at:u=>(u-x)/co};
  }

  // Open the actual plaster mesh on the measured facade. The unobserved
  // courtyard is deliberately plain. Sash profiles and mouldings are estimates.
  function window(s,x,b,t,w){
    const mid=(b+t)/2,h=t-b;
    s.band(inset,x,mid,-.097,w+.035,h+.035,.19);
    s.band(glass,x,mid,-.036,w-.11,h-.14,.036);
    for(const dir of [-1,1]){
      s.band(ivory,x+dir*(w+.13)/2,mid,.037,.17,h+.21,.16);
      s.band(ledge,x+dir*(w+.32)/2,mid,.024,.044,h+.14,.077);
    }
    s.band(ivory,x,mid,.013,.072,h,.088);
    s.band(ivory,x,t-.66,.02,w,.068,.084);
    s.band(ledge,x,b-.115,.085,w+.51,.16,.29);
    s.band(ivory,x,b-.015,.102,w+.62,.095,.35);
    s.band(ivory,x,t+.092,.056,w+.45,.205,.17);
    s.band(ledge,x,t+.22,.085,w+.57,.082,.23);
    s.band(ivory,x,t+.307,.11,w+.68,.098,.31);
  }
  const split=-3.50885, radius=1.47, spring=4.75-datum, landing=2.31-datum;
  function portal(s,left){
    const x=left?s.L:0,sgn=left?-1:1;
    const ring=(r,k,d)=>s.point(x+sgn*r*Math.cos(k),spring+r*Math.sin(k),d);
    const pi=Math.PI;
    for(let i=0;i<14;i++){
      const a=i*pi/28,b=(i+1)*pi/28;
      const A=ring(radius,a,0),B=ring(radius,b,0);
      face(pink,[A,B,[B[0],B[1],6.98-datum],[A[0],A[1],6.98-datum]],s.normal);
      face(i%2?ivory:ledge,[A,B,ring(1.78,b,0),ring(1.78,a,0)].map(([u,v,y])=>[u,v+.105,y]),s.normal);
      face(oak,[s.point(x,spring,-.041),ring(radius,a,-.041),ring(radius,b,-.041)],s.normal);
    }
    s.band(ivory,x+sgn*(radius+.145),spring/2,.081,.29,spring,.23);
    s.band(ivory,x+sgn*(radius+.145),spring,.115,.47,.21,.31);
    s.band(oak,x+sgn*radius/2,spring/2,-.12,radius,spring,.16);
    for(let i=0;i<7;i++)s.band(inset,x+sgn*(i+.1)*radius/7,spring/2,-.022,.025,spring,.032);
    for(const y of [landing+.13,spring-.08])s.band(inset,x+sgn*radius/2,y,-.014,radius,.1,.041);
    s.patch(left?s.L-radius:0,left?s.L:radius,-1.7,0,skirt);
  }
  const fronts={5:northWest,7:central.slice(0,2),8:central.slice(2),10:southEast};
  for(let i=0;i<p.length;i++){
    const s=side(p[i],p[(i+1)%p.length]),front=fronts[i];
    const middle=i===7||i===8;
    if(!front){
      s.patch(0,s.L,-1.7,1.28,skirt);
      s.patch(0,s.L,1.28,eave);
    }else{
      const sill=2.83-datum,belt=6.98-datum;
      const min=i===8?radius:0,max=i===7?s.L-radius:s.L;
      s.patch(min,max,-1.7,sill,skirt);
      s.band(ledge,(min+max)/2,sill-.085,.043,max-min,.16,.15);
      for(const upper of [false,true]){
        const bottom=upper?belt:sill,top=upper?eave:belt;
        const b=(upper?8.47:3.37)-datum,t=(upper?10.43:5.74)-datum;
        const holes=front.map(u=>[s.at(u),upper?1.27:1.24]);
        if(upper&&middle)holes.push([i===7?s.L-.69:.69,.96]);
        holes.sort((a,b)=>a[0]-b[0]);
        let l=upper?0:min;
        for(const [x,w] of holes){
          const a=x-w/2,c=x+w/2;
          s.patch(l,a,bottom,top);s.patch(a,c,bottom,b);s.patch(a,c,t,top);
          window(s,x,b,t,w);
          l=c;
        }
        s.patch(l,upper?s.L:max,bottom,top);
      }
      if(middle)portal(s,i===7);
      // The alternating low cellar grilles are visible below the two rows.
      for(const u of [-31.9,-24.4,-17.2,9.66,16.9,24.1]){
        const x=s.at(u);
        if(x<.9||x>s.L-.9)continue;
        s.band(inset,x,.68,.036,1.38,1.13,.089);
        for(let j=-3;j<=3;j++)s.band(mats.anthraciteMetal,x+j*.18,.68,.093,.028,1.12,.044);
        s.band(ledge,x,1.24,.099,1.6,.13,.21);
      }
    }
    if(s.L<.4)continue;
    s.cornice(ledge,5.51,.19,.16);
    s.cornice(ivory,5.68,.17,.265);
    s.cornice(ivory,5.97,.094,.155);
    s.cornice(ledge,eave-.57,.16,.23);
    s.cornice(ivory,eave-.39,.19,.31);
    s.cornice(ledge,eave-.205,.22,.38);
    s.cornice(ivory,eave-.068,.09,.43);
  }
  // Connect the threshold to the existing sloped pavement without touching terrain.
  const [pu,pv]=p[8], run=1.83;
  const px=mx+pu*dx+(pv+run)*dz,pz=mz+pu*dz-(pv+run)*dx;
  const low=Math.min(landing-.15,(dem.surfaceAt?.(px,pz)??dem.heightAt(px,pz))-g.position.y);
  const n=Math.max(2,Math.round((landing-low)/.17));
  for(let j=0;j<n;j++){
    const hi=landing-(landing-low)*j/n;
    box(mats.stonePlinth,split,(hi+low-.37)/2,pv+(j+.5)*run/n,3.98,hi-low+.37,run/n+.008,-.0048);
  }

  // GKÚ/NLC 2024 shows a hip at the NW end and a low perpendicular ridge
  // on the short SE extension. Ridge ties at the hidden joint are estimated.
  const eaves=p.map(([u,v])=>[u,v,eave]);
  const H=[-27.8,-1.76,ridge],K=[18.69,-1.76,ridge];
  const J=[22.78,-7.45,15.29],Q=[(p[1][0]+p[2][0])/2,(p[1][1]+p[2][1])/2,15.29];
  const tile=(...vertices)=>face(mats.roofTerra,vertices,[0,1,0],true);
  const [a,b,c,d,e,f]=eaves;
  tile(e,f,H);tile(e,H,K,d);tile(d,K,J);tile(d,J,Q,c);
  tile(a,b,Q,J);tile(a,J,K);
  // A station on the slightly projecting facade separates both long slopes.
  const R=[eaves[8][0],H[1],ridge];
  tile(H,f,R);tile(R,a,K);
  for(let j=5;j<11;j++)tile(eaves[j],eaves[(j+1)%11],R);
  face(pink,[b,c,Q],[0,0,1]);
  for(const [u,v,w,top] of [[-28.78,-1.19,1.08,20.78],[-14.18,-1.04,1.22,21.79],
    [5.38,-.82,1.17,21.53],[20.15,-1.63,.93,19.37]]){
    const h=top-datum;
    box(ivory,u,(h+15.2)/2,v,w,h-15.2,.83);
    box(ledge,u,h-.18,v,w+.15,.125,.96);
    box(mats.anthraciteMetal,u,h-.051,v,w+.215,.102,1.03);
  }
  for(const [mat,{positions,uv}] of surfaces){
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geometry.computeVertexNormals();
    const mesh=new THREE.Mesh(geometry,mat);
    mesh.castShadow=mesh.receiveShadow=true;
    g.add(mesh);
  }
  const unit=new THREE.BoxGeometry();
  for(const [mat,matrices] of batches){
    const mesh=new THREE.InstancedMesh(unit,mat,matrices.length);
    matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));
    mesh.castShadow=mesh.receiveShadow=true;
    g.add(mesh);
  }
  return g;
}
