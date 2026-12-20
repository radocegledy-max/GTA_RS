import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// SRF1 profiles in local wall coordinates. The Hostinského scans use a
// different ground datum from the DEM at these anchors. The pavement strips
// at the two shops are +2.6..2.8 and +2.9..3.1 m and the bottom of the
// Záboj entrance is at +5 m. Use the local door pavement for dimensions.
// ZBGIS HRES 2024 confirms the three flat plans and the stepped rear terrace.
export const civicSurveyTops={2133:7.8,3213:19.2,4049:46.94};

function finish(tint,type='plaster'){
  const metal=type==='metal';
  return new THREE.MeshStandardMaterial({name:'CO_'+type+'_'+tint,color:parseInt(tint,16),
    roughness:metal ? .43 : .76,metalness:metal ? .42 : .01});
}

// Merge trim in local space. Keep the original root, editable height,
// material names, normals and UVs for the city and the Blender export.
function batch(root){
  const parts=new Map();
  root.updateMatrixWorld(true);
  const local=root.matrixWorld.clone().invert();
  root.traverse(o=>{
    if(!o.isMesh)return;
    const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(local,o.matrixWorld));
    if(!parts.has(o.material))parts.set(o.material,[]);
    parts.get(o.material).push(g);
  });
  root.clear();
  for(const [mat,pieces] of parts){
    const mesh=new THREE.Mesh(mergeGeometries(pieces),mat);
    mesh.castShadow=mesh.receiveShadow=true;
    root.add(mesh);
  }
  return root;
}

function kit(dem,x,z,rotation){
  const root=new THREE.Group();
  root.position.set(x,dem.heightAt(x,z),z);
  root.rotation.y=rotation;
  function put(g,m,u,h,v){
    const mesh=new THREE.Mesh(g,m);
    mesh.position.set(u,h,v);
    root.add(mesh);
    return mesh;
  }
  const box=(m,u,h,v,w,t,d)=>put(new THREE.BoxGeometry(w,t,d),m,u,h,v);
  const post=(m,u,v,y0,y1,r)=>put(new THREE.CylinderGeometry(r,r,y1-y0,10),m,u,(y0+y1)/2,v);
  return {root,put,box,post};
}

function dish(k,m,u,v,y0,peak,r){
  const metal=m.anthraciteMetal;
  const centre=peak-r*Math.cos(.3);
  k.post(metal,u,v,y0,centre,.045);
  const bowl=k.put(new THREE.SphereGeometry(r,16,8),m.churchWhite,u,centre,v);
  bowl.scale.z=.23;
  bowl.rotation.x=-.3;
  k.box(metal,u,centre-.19,v+.22,.04,.05,.51);
  k.box(metal,u,centre-.14,v+.47,.12,.17,.12);
}

// Teátrium and Správcovia. Retain the registered plans. Directly place
// the colour patches and panes visible in the SRF1 wall projections.
export function hostinskehoShop(id,dem,m,sign,colliders=[]){
  const tea=id===2351;
  const k=tea?kit(dem,-102.23,422.05,.975):kit(dem,-112.47,436.27,.970);
  const {root,box}=k, w=tea?12.43:12.7,d=tea?21.73:23;
  const f=d/2,s=w/2, cap=tea?5.42:5.3, fascia=tea?4.13:4.08;
  const panel=finish('f3f4f4'),metal=finish('494d55','metal'),seam=finish('cbd1d7','metal');
  const pink=finish('d87ba9'),blue=finish('26a6db'),lilac=finish('9fa6cb');
  const green=finish('85b95c'),gold=finish('f1b949'),red=finish('d3574f');
  box(m.stonePlinth,0,-.32,0,w+.08,1.08,d+.08);
  const shell=box(panel,0,fascia/2+.08,0,w,fascia-.16,d);
  box(metal,0,(cap+fascia)/2-.04,0,w+.12,cap-fascia-.08,d+.12);
  box(tea?metal:m.roofFlatWhite,0,cap-.13,0,w-.12,.12,d-.12);
  for(const side of [-1,1]){
    box(seam,0,cap-.045,side*f,w+.18,.09,.16);
    box(seam,side*s,cap-.045,0,.16,.09,d-.16);
    for(let i=1;i<15;i++)box(seam,side*(s+.004),2.13,d*(i/15-.5),.016,3.8,.019);
    for(let row=1;row<=3;row++)box(seam,side*(s+.004),row+.14,0,.016,.018,d);
  }
  for(let i=1;i<10;i++)box(seam,w*(i/10-.5),2.13,f+.004,.019,3.8,.016);
  for(let row=1;row<=3;row++)box(seam,0,row+.14,f+.004,w,.018,.016);
  // Facade-local axis a runs to the right on the front and along Z on the sides.
  function wall(side,a,y,width,height,depth,thickness,mat){
    return side?box(mat,side*(s+depth),y,a,thickness,height,width)
      :box(mat,a,y,f+depth,width,height,thickness);
  }
  function opening(side,a,y,width,height,bars){
    wall(side,a,y,width,height,.07,.134,metal);
    wall(side,a,y,width-.16,height-.16,.144,.034,m.glassCurtain);
    for(let j=1;j<bars;j++)wall(side,a+width*(j/bars-.5),y,.065,height,.173,.042,metal);
    wall(side,a,y+height*.21,width,.074,.172,.042,metal);
    wall(side,a,y-height/2,width+.08,.08,.102,.23,seam);
  }
  if(tea){
    for(const [a,y,mat] of [[-5.06,3.62,gold],[-4.29,1.55,blue],[-2.2,2.4,pink],[2,3.75,blue],[5.53,3.66,gold]]){
      wall(0,a,y,.88,.65,.025,.02,mat);
    }
    opening(0,-.13,1.93,2.72,2.96,3);
    opening(0,3.22,1.93,2.79,2.96,3);
    // Four glazed bays from the parking lot, not five identical apertures.
    for(const [a,mat] of [[-4.8,red],[-.56,gold],[3.57,green],[7.56,blue]]){
      opening(1,a,2.02,2.99,2.63,3);
      wall(1,a,2.04,2.87,.52,.205,.03,panel);
      wall(1,a+.89,2.04,1.03,.52,.228,.026,mat);
    }
    for(const [a,y,mat] of [[-8.54,3.47,blue],[-8.52,.98,red],[-9.5,2.17,gold],[-6.94,2.19,green],[-5.7,3.64,gold],[2.67,3.78,red],[7.06,3.71,gold],[9.81,3.69,green]]){
      wall(1,a,y,.92,.6,.025,.02,mat);
    }
    // Street-facing side (-1, P. Hostinského): one real service/side entrance door + matching colorful panel squares across the entire wall (verified in SRF1 side=-1 projection!)
    opening(-1,1.8,1.38,1.56,2.44,2);
    wall(-1,1.8,2.72,1.88,.11,.36,.72,metal);
    for(const [a,y,mat] of [
      [-9.6,3.52,blue],[-8.4,2.18,gold],[-7.2,3.48,pink],[-5.8,1.45,red],[-4.4,3.55,green],
      [-2.9,2.35,blue],[-1.4,3.52,gold],[0.1,1.62,green],[3.9,3.55,red],[5.4,2.24,blue],
      [6.8,3.48,gold],[8.2,1.48,pink],[9.5,3.52,green],
    ]){
      wall(-1,a,y,.92,.62,.025,.02,mat);
    }
    // Rear wall (-f): matching panel seams and colorful squares wrapping the entire building
    for(let i=1;i<10;i++)box(seam,w*(i/10-.5),2.13,-f-.004,.019,3.8,.016);
    for(let row=1;row<=3;row++)box(seam,0,row+.14,-f-.004,w,.018,.016);
    for(const [a,y,mat] of [[-4.8,3.55,red],[-3.1,2.22,blue],[-1.2,3.58,gold],[1.1,1.62,green],[2.9,3.52,pink],[4.7,2.35,blue]]){
      box(mat,a,y,-f-.025,.88,.62,.02);
    }
    // Latest scan resolves one dish at X=-4.3 and the narrow mast
    // beside it (Y=12.65 minus the measured pavement), not two dishes.
    dish(k,m,-4.32,1.27,5.25,7.36,.63);
    k.post(seam,-2.93,1.62,5.24,9.65,.06);
    for(const y of [6.24,7.4])box(seam,-2.93,y,1.62,.49,.055,.085);
    const blade=sign('TEÁTRIUM','','#3f434a','#ffffff',3.31,.79,'#8dc63f');
    blade.rotation.z=Math.PI/2;
    blade.position.set(-5.59,1.97,f+.14);
    root.add(blade);
    const plaque=sign('RSNET  •  TeatrO','Optický internet & digitálna TV • P. Hostinského 2593','#2d3138','#8dc63f',3.6,.56,'#8dc63f');
    plaque.position.set(.13,3.78,f+.13);
    root.add(plaque);
  }else{
    for(const [a,y,mat] of [[-5.75,1.66,lilac],[-1.96,2.22,lilac],[-.38,3.38,pink],[1.76,2.16,pink],[5.98,2.51,pink]]){
      wall(0,a,y,.72,.6,.025,.02,mat);
    }
    // Window ribbon with an interrupted band at the side door.
    opening(-1,-8.32,2.33,4.35,.76,4);
    opening(-1,-3.85,1.39,2.84,2.56,3);
    opening(-1,.11,2.33,4.12,.76,4);
    opening(-1,6.94,2.33,7.22,.76,6);
    opening(1,-8.18,2.31,4.53,.73,4);
    opening(1,8.98,2.31,4.58,.73,4);
    for(const [a,y,mat] of [[-9.16,3.3,pink],[-8.1,3.3,lilac],[-6.3,3.3,lilac],[-4.05,3.3,pink],[1.65,3.3,lilac],[5.62,3.3,pink],[7,3.3,pink],[9.8,3.3,lilac]]){
      wall(-1,a,y,1.09,.77,.024,.021,mat);
    }
    const label=sign('◎ SPRÁVCOVIA','','#454950','#ffffff',6.2,.72,null);
    label.position.set(2.4,4.66,f+.17);
    root.add(label);
    // Six short returns and a taller seventh on the same roof line.
    for(const v of [-6.31,-4.28,-1.98,.11,2.21,4.15,8.09]){
      dish(k,m,2.3,v,5.12,v===4.15?7.8:6.81,v===4.15 ? .69 : .56);
    }
    colliders.push({type:'obox',cx:root.position.x,cz:root.position.z,rotY:root.rotation.y,hw:s+.05,hd:f+.05});
  }
  // Retain a BoxGeometry for the plan extractor, especially the
  // surveyed 12.43 × 21.73 m footprint of Teátrium.
  root.remove(shell);
  shell.castShadow=shell.receiveShadow=true;
  batch(root);
  root.add(shell);
  return root;
}

// Záboj. Horizontal cuts at 5.0, 8.0, 11.0, 14.0, 17.0 m above the
// entrance show the same dark returns inset 17-28 cm on every storey.
// The upper setback is on the rear corners, not on the street frontage.
export function zaboj51(dem,m,colliders){
  const {root,box,post}=kit(dem,-62.45,445,-1.995);
  const chalk=finish('f3f5f6'),white=finish('e0e4e6'),rim=finish('b5bcc4','metal');
  const mullion=m.anthraciteMetal,glass=m.glassCurtain;
  const front=8.24;
  box(m.sidewalk,0,-.24,0,29.4,.74,16.9);
  box(mullion,0,1.71,-.86,16,3.2,7.6);
  for(const u of [-14.14,-10.04,-5.85,-1.99,2.1,5.92,10.05,14.05]){
    for(const v of [-7.17,7.2])post(white,u,v,.02,3.36,.27);
  }
  box(chalk,0,3.42,0,29.24,.24,16.48);
  box(chalk,0,9.23,4.18,29.2,11.58,8.12);
  box(chalk,0,9.23,-4.06,24.87,11.58,8.36);
  // Upper apartment level with inset corner loggias. The orthophoto
  // resolves the rectangular change in outline on both ends.
  box(chalk,0,16.93,4.07,29.2,3.86,8.34);
  box(chalk,0,16.93,-4.14,21.41,3.86,8.08);
  box(white,0,18.55,3.7,29.3,1.05,9.2);
  box(white,0,18.55,-4.52,21.58,1.05,7.38);
  for(const [z,d,w] of [[3.71,9.23,29.36],[-4.57,7.33,21.64]]){
    box(m.roofFlatWhite,0,19.12,z,w,.16,d);
  }
  function window(u,y,v,w,ht,out){
    const place=(mat,d,x,h,width,t,thickness)=>box(mat,x,h,v+out*d,width,t,thickness);
    place(white,.047,u,y,w+.19,ht+.19,.12);
    place(mullion,.11,u,y,w+.03,ht+.05,.06);
    place(glass,.155,u,y,w-.11,ht-.09,.06);
    place(white,.136,u,y-ht/2-.054,w+.26,.068,.25);
    if(w>1.3)place(white,.196,u,y,.068,ht,.044);
  }
  for(const y of [5.06,8.03,11.02,14,16.97]){
    for(const [a,w] of [[-12.31,2.03],[-8.53,.92],[-6.34,1.12],[-4.33,.84],[4.19,.88],[6.36,1.17],[8.65,1],[11.74,1.72]]){
      window(a,y,front,w,1.42,1);
    }
    const rear=y>16?-8.18:-8.24;
    for(const u of [-8.7,-5.56,-2,2,5.62,8.77])window(u,y,rear,1.86,1.69,-1);
  }
  // Continuous central stair glazing and overhead frame.
  box(mullion,0,9.07,front+.16,4.08,17.92,.34);
  for(const y of [1.73,4.73,7.73,10.73,13.73,16.65]){
    for(const u of [-1.46,-.49,.49,1.46]){
      box(glass,u,y,front+.37,.893,2.65,.098);
    }
    box(rim,0,y+.61,front+.46,3.94,.075,.08);
  }
  box(white,0,3.32,front+.56,4.38,.21,1.46);
  box(white,0,.2,front+.47,4.33,.24,1.13);
  for(const side of [-1,1]){
    for(const y of [3.38,6.17,9.15,12.12,15.1]){
      box(white,side*13.53,y,-4.14,2.29,.21,8.73);
      box(rim,side*14.61,y+.99,-4.14,.095,.075,8.67);
      box(glass,side*14.61,y+.52,-4.14,.072,.85,8.64);
      box(glass,side*13.47,y+.52,-8.49,2.27,.85,.085);
      box(white,side*12.49,y+1.3,-4.25,.12,2.39,3.72);
      box(glass,side*12.58,y+1.3,-4.25,.09,2.22,3.49);
      for(const v of [-8.44,-6.34,-4.17,-2.14,.13])box(rim,side*14.6,y+.58,v,.075,.95,.07);
    }
    for(const y of [6.15,9.18,12.15,15.12]){
      box(white,side*12.09,y,-8.7,5.28,.19,.99);
      box(glass,side*12.09,y+.56,-9.17,5.3,.91,.085);
      box(rim,side*12.09,y+1.04,-9.17,5.3,.073,.093);
    }
    box(chalk,side*14.55,9.11,-.26,.15,11.68,.64);
    box(chalk,side*14.55,9.11,-8.43,.15,11.68,.36);
  }
  // The projecting balcony stack on the right end reaches only the
  // fourth intermediate slab. Its outer rail is distinct in plan.
  for(const y of [6.17,9.15,12.12,15.1]){
    box(chalk,15.22,y,5.06,1.43,.2,3.86);
    box(glass,15.89,y+.58,5.06,.08,.92,3.85);
    for(const v of [3.12,6.97])box(glass,15.22,y+.58,v,1.41,.92,.07);
    box(rim,15.89,y+1.07,5.06,.09,.08,3.93);
  }
  colliders.push({type:'obox',cx:root.position.x,cz:root.position.z,rotY:root.rotation.y,hw:14.6,hd:8.3});
  return batch(root);
}

// Evanjelický a. v. kostol. OSM ring at the original anchor. The tower
// axis in 132 SRF1 returns above 44.4 m is (0.3,6.75), not (0,13.6).
// The ground profile and the front face at v=10.2 corroborate this shift.
export const evanjelickyPlan=[
  [-676,-360.1],[-676.2,-361.5],[-676.1,-363.1],[-675.6,-364.5],[-674.7,-366],[-673.4,-367.2],[-672,-367.9],[-670.4,-368.4],[-669.1,-368.4],[-667.8,-368.1],
  [-666.9,-369.1],[-651.2,-352.8],[-651.6,-352.4],[-648,-348.7],[-648.4,-348.3],[-648.7,-348.6],[-649.6,-347.6],[-649.5,-347],[-648.6,-346],[-648.9,-345.8],
  [-648.4,-345.3],[-649.5,-344.1],[-649.9,-344.6],[-650.5,-343.9],[-650.1,-343.6],[-651.6,-342.2],[-652,-342.6],[-652.6,-341.9],[-652.2,-341.6],[-653.3,-340.5],
  [-653.7,-340.8],[-653.9,-340.6],[-654.2,-340.8],[-654.4,-340.7],[-655.3,-341.6],[-655.8,-341.6],[-656.7,-340.6],[-656.5,-340.4],[-657.2,-339.7],[-660.8,-343.4],
  [-661.3,-343],[-677,-359.2]
];
export function evanjelicky51(dem,m,colliders,arch,gable){
  const {root,put,box,post}=kit(dem,-658.3,-350.1,.767);
  const chalk=m.churchWhite,wall=m.churchPlaster,base=m.stonePlinth,tile=m.roofChurchTerra;
  const glass=m.cathedralGlass,wood=finish('533123','wood'),steel=finish('b3bfca','metal');
  function arched(u,y,v,w,t,theta=0,inner=glass){
    const g=arch(w,t,.16,chalk,inner);
    g.position.set(u,y,v);
    g.rotation.y=theta;
    root.add(g);
  }
  box(base,0,-.12,-8.25,14.18,1.58,22.64);
  box(wall,0,5.63,-8.25,14.05,10.36,22.64);
  box(chalk,0,11,-8.25,14.32,.42,22.84);
  const roof=gable(14.03,22.64,5.51,tile,wall,.36);
  roof.position.set(0,11.07,-8.25);root.add(roof);
  // Only 3.3 m project past the back wall. Truncate the round chancel
  // with the nave instead of attaching a full cylinder beyond the ring.
  put(new THREE.CylinderGeometry(6.53,6.53,11.36,28),wall,0,5.39,-16.32);
  put(new THREE.CylinderGeometry(6.76,6.76,.34,28),chalk,0,10.92,-16.32);
  put(new THREE.ConeGeometry(6.89,4.27,28),tile,0,13.18,-16.32);
  for(const s of [-1,1]){
    for(const z of [-15.74,-11.03,-6.32,-1.61])arched(s*7,4.74,z,1.42,3.55,s*Math.PI/2);
    for(const z of [-18.94,-13.37,-8.66,-3.95,2.44])box(chalk,s*7.07,5.71,z,.18,10.19,.47);
  }
  // The narrower front bays have their own higher, shallow red roofs.
  box(base,0,-.05,5.51,13.02,1.58,5.3);
  box(wall,0,7.89,5.51,12.88,14.73,5.3);
  const porch=gable(12.88,5.32,1.56,tile,wall,.17);
  porch.position.set(0,15.18,5.5);root.add(porch);
  box(chalk,0,10.91,5.51,13.21,.47,5.67);
  for(const side of [-1,1]){
    arched(side*4.68,12.4,8.14,.91,1.65);
    arched(side*6.4,4.95,5.6,1.1,3.42,side*Math.PI/2);
    for(const z of [3.47,7.61])box(chalk,side*6.45,5.82,z,.36,9.78,.53);
    for(const x of [4,6.02])box(chalk,side*x,5.69,8.22,.44,9.86,.28);
  }
  const x=.3,z=6.76;
  function level(lo,hi,width,mat){
    box(mat,x,(lo+hi)/2,z,width,hi-lo,width);
  }
  level(-.78,.69,7.39,base);
  level(.62,16.91,7.03,wall);
  level(16.88,23.05,6.28,wall);
  level(23.01,30.41,5.68,wall);
  level(30.36,37.22,4.51,wall);
  // Window reveals, paired belfry apertures, pilasters and ledges at
  // the measured changes in shaft section.
  for(const [y,w,t] of [[4.83,7.49,.21],[9.46,7.54,.23],[10.27,7.8,.29],[10.87,8.25,.4],[16.91,7.29,.34],[17.52,7.03,.22],[21.98,6.63,.26],[22.99,6.96,.29],[24.46,6.1,.18],[29.58,6.09,.24],[30.45,6.34,.4],[32.54,4.99,.23],[33.5,4.95,.27],[36.3,4.86,.28],[37.1,5.34,.36]]){
    level(y-t/2,y+t/2,w,chalk);
  }
  arched(x,.51,10.29,1.97,3.32,0,wood);
  box(wood,x,1.68,10.51,.053,2.32,.075);
  arched(x,5.72,10.29,1.12,2.6);
  arched(x,18.86,9.87,.55,1.14);
  for(const side of [-1,1]){
    arched(x+side*1.36,5.84,10.28,.6,1.87);
    arched(x+side*.88,25.44,z+2.81,1.22,3.21,0,wood);
    arched(x+side*2.82,25.46,z,1.46,3.19,side*Math.PI/2,wood);
    for(const y of [25.84,26.24,26.64,27.04,27.44,27.84]){
      box(wood,x+side*.88,y,z+3.06,1.14,.11,.13);
      box(wood,x+side*3.06,y,z,.13,.11,1.43);
    }
    for(const a of [1.32,3.05])box(chalk,x+side*a,5.43,10.34,.45,9.58,.29);
    for(const [y,t,r] of [[14,5.36,3.24],[19.65,4.51,2.83],[26.64,6.31,2.53],[34.05,5.55,1.96]]){
      for(const q of [-1,1])box(chalk,x+side*r,y,z+q*r,.62,t,.62);
    }
  }
  // Triangular entrance pediment and the short gables below the helm.
  for(const [front,baseY,w,rise] of [[10.85,10.55,7.22,1.95],[9.08,36.4,4.78,.97]]){
    const cap=gable(w,.68,rise,steel,chalk,.08);
    cap.position.set(x,baseY,front-.22);
    root.add(cap);
  }
  const outline=[[2.77,37.13],[2.5,37.6],[1.84,38.67],[1.33,39.37],[.79,40.31],[.59,41.54],[.31,43.23],[.08,44.32]].map(([r,y])=>new THREE.Vector2(r,y));
  const helm=put(new THREE.LatheGeometry(outline,8),steel,x,0,z);
  helm.rotation.y=Math.PI/8;
  post(m.goldCross,x,z,44.19,46.94,.075);
  box(m.goldCross,x,45.89,z,.96,.135,.14);
  colliders.push({type:'poly',pts:evanjelickyPlan.map(p=>p.slice())});
  return batch(root);
}
