import * as THREE from 'three';
import {landmarkEnvelope,roofFaces} from './landmarkRoofs50.js';

function attach(root,bucket,material){
  const mesh=new THREE.Mesh(bucket.finish(),material);
  mesh.castShadow=mesh.receiveShadow=true;
  root.add(mesh);
}

// SLSP, Jánošíkova. The OSM ring expressed in the existing model frame
// extends from -9.91 to 8.80 and -14.01 to 5.42. SRF1 places the two
// street façades at Z=5.25 and X=8.6. Keep the existing shop details
// together and fit the block between those walls and the rear cornice.
export const bankTop=15.78;
export function bankRoof50(root,shop,mats,box,colliders){
  const c=Math.cos(.6909),s=Math.sin(.6909);
  shop.scale.set(.9,1,19.18/15.6);
  shop.position.set(-.79,0,-4.34);
  root.add(shop);
  // One flat terrace at each of two levels and three distinct 39°
  // pitches. The dark edge of the inset meets the upper landing.
  const p=[[-9.88,-13.93],[-9.88,5.25],[8.57,5.25],[8.57,-13.93]];
  const slopes=[[-.8009,.0038,16.9533],[.0007,-.8026,14.3391],[0,.8,21.14]];
  const pitch=[...slopes,[-.0006,.003,15.2473]];
  const wings=[
    [...pitch,[-50,0,131]],
    [...pitch,[0,-50,34],[-50,0,312]],
    [...pitch,[0,-50,-46]],
    [[0,0,14.91],[48,0,412],[-48,0,-152],[0,48,54],[0,-48,199]],
    [[0,0,11.46],[45,0,-79],[0,45,65]]
  ];
  const slates=roofFaces(),flats=roofFaces(),walls=roofFaces();
  landmarkEnvelope(p,10.6,wings,(pts,uv,slope)=>{
    (slope>5?walls:slope<.05?flats:slates).face(pts,uv);
  },(i,a,b)=>{
    const [x,z]=p[i],[u,v]=p[(i+1)%p.length];
    walls.edge(a,b,10.58,[z-v,0,u-x]);
  });
  attach(root,slates,mats.roofSlate);
  attach(root,flats,mats.roofFlatWhite);
  attach(root,walls,mats.anthraciteMetal);
  // Raised dividing wall and the lower parapet resolved by the flight.
  box(root,mats.churchWhite,-9.69,15.43,-4.18,.38,.7,6.45);
  box(root,mats.churchWhite,5.3,11.87,5.28,6.72,.96,.28);
  box(root,mats.churchWhite,2.1,11.86,3.54,.26,.96,3.28);
  box(root,mats.churchWhite,8.56,11.87,1.98,.25,.96,6.65);
  box(root,mats.pavilionRoof,6.65,11.37,6.02,2.88,.18,1.63);
  // Flush skylights in the two rows seen in the 2024 orthophoto. Their
  // centre spacing is about two metres. The framing is approximate.
  const glass=roofFaces();
  function pane(x,z,w,d,m,n,h){
    const pts=[[-w,-d],[w,-d],[w,d],[-w,d]].map(([u,v])=>
      [x+u,m*(x+u)+n*(z+v)+h+.033,z+v]);
    glass.face(pts,[[0,0],[1,0],[1,1],[0,1]]);
  }
  for(const x of [-8.67,-6.69,-4.71,-2.73,-.75,1.23])pane(x,-10.65,.43,.59,...slopes[2]);
  for(const z of [-8.96,-6.96,-4.96,-2.96])pane(4.5,z,.62,.48,...slopes[0]);
  for(const x of [-2.64,-.72])pane(x,1.16,.52,.62,...slopes[1]);
  attach(root,glass,mats.glassCurtain);
  function obstacle(x,z,hw,hd){
    colliders.push({type:'obox',cx:root.position.x+c*x+s*z,cz:root.position.z-s*x+c*z,hw,hd,rotY:.6909});
  }
  obstacle(-.655,-4.34,9.225,9.59);
  obstacle(.47,6.3,1.89,.44);
  obstacle(-8.71,6.17,.65,.43);
}

// Sklenený pavilón. The low white slab at Y=3.79 is separate from the
// darker translucent vault. The surveyed vault's axis is rotated .281 rad
// relative to the main slab. Cut the uphill end back to the meeting line.
export const pavilionTop=4.64;
export function pavilionRoof50(pav,wing,mats,box,colliders){
  const c=Math.cos(.12),s=Math.sin(.12),C=Math.cos(.281),S=Math.sin(.281);
  const x=-9.58,z=.28;
  wing.position.set(x,0,z);
  wing.rotation.y=.281;
  const join=v=>(-3.85-x-v*S)/C;
  const left=-5.98,side=4.18;
  box(wing,mats.benchWood,-.05,.10,0,11.85,.20,8.34);
  for(const v of [-side,side]){
    const r=join(v);
    box(wing,mats.glassCurtain,(r+left)/2,1.73,v,r-left,3.06,.08,false);
    for(let i=0;i<6;i++)box(wing,mats.anthraciteMetal,left+i*(r-left)/5,1.75,v,.09,3.3,.09);
  }
  box(wing,mats.glassCurtain,left,1.8,0,.08,3.24,2*side,false);
  const ribs=roofFaces(),faces=roofFaces(),glass=roofFaces();
  const point=(u,v)=>[u,4.52+.015*u-.061*v*v,v];
  for(let i=0;i<18;i++){
    const a=side*(i/9-1),b=side*((i+1)/9-1);
    const A=point(left,a),B=point(join(a),a),D=point(left,b),E=point(join(b),b);
    faces.face([A,B,E,D],[[0,a/2],[6,a/2],[6,b/2],[0,b/2]]);
    glass.edge(A,D,3.23,[-1,0,0]);
    glass.edge(B,E,3.45,[1,0,0]);
    if(i%2===0)ribs.face([A,B,[B[0],B[1]+.045,a+.045],[A[0],A[1]+.045,a+.045]],
      [[0,0],[6,0],[6,.04],[0,.04]]);
  }
  // The secondary projection covers the descending access. The short
  // roof falls toward the low railing at the outside end. Keep the
  // entrance unobstructed. Frames and translucent finish are estimates.
  glass.face([[-2.65,3.54,4.14],[1.22,3.54,4.14],[1.22,3.89,6.37],[-2.65,3.89,6.37]],
    [[0,0],[1,0],[1,1],[0,1]]);
  glass.face([[-2.65,3.89,6.37],[1.22,3.89,6.37],[1.22,3.35,8.34],[-2.65,3.35,8.34]],
    [[0,0],[1,0],[1,1],[0,1]]);
  for(const u of [-2.65,1.22]){
    box(wing,mats.anthraciteMetal,u,1.66,8.34,.08,3.39,.08);
    box(wing,mats.anthraciteMetal,u,1.95,6.37,.08,3.94,.08);
    box(wing,mats.anthraciteMetal,u,1.27,6.25,.075,.075,4.18);
  }
  const cover=new THREE.MeshStandardMaterial({name:'CO_metal_626e78',color:0x626e78,roughness:.43,
    metalness:.16,side:THREE.DoubleSide});
  attach(wing,faces,cover);
  attach(wing,ribs,mats.anthraciteMetal);
  attach(wing,glass,mats.glassCurtain);
  function obstacle(u,v,hw,hd,rotY){
    colliders.push({type:'obox',cx:pav.position.x+c*u+s*v,cz:pav.position.z-s*u+c*v,hw,hd,rotY});
  }
  obstacle(-.4,0,3.66,10.53,.12);
  obstacle(x,z,6,4.2,.401);
}
