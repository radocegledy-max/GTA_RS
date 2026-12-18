import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// St John the Baptist, Hlavné námestie. Metres in the registered survey
// frame (x across the facade, v from the tower towards the sanctuary).
// y=0 is the same terrain datum used by the street and airborne inspectors.
export const CATHOLIC_TIP=45.05;
const angle=Math.atan2(-21.6,11.8),co=Math.cos(angle),si=Math.sin(angle);
const world=([x,v])=>[-334.95+co*x-si*v,-95.69-si*x-co*v];
const ox=-.23,ov=.25;
// [left, right, front, back] from street wall lines and airborne sections.
// The lower lean-to under the north slope is separate from the chancel.
const nave=[-9.48,8.42,2.1,24.16],choir=[-7.15,5.25,24.16,36.16];
const vestry=[-12.72,-7.15,24.16,36.16],tower=[-3.49,3.03,-3.01,3.51];
const porch=[-3.39,2.93,-5.24,-3.01];
export const catholicParts=[nave,choir,vestry,tower,porch].map(([l,r,f,b])=>
  [(l+r)/2,15-(f+b)/2,(r-l)/2,(b-f)/2]);
export const catholicPlan=[
  [-9.48,24.16],[-9.48,2.1],[-3.49,2.1],[-3.49,-3.01],[-3.39,-3.01],
  [-3.39,-5.24],[2.93,-5.24],[2.93,-3.01],[3.03,-3.01],[3.03,2.1],
  [8.42,2.1],[8.42,24.16],[5.25,24.16],[5.25,36.16],[-12.72,36.16],[-12.72,24.16]
].map(world);

// Measured main ridge, back hip and lower five-metre-wide shed. The two
// eaves of the nave extend about 0.9 m beyond the plaster line. End walls
// are shortened under the hips so that masonry never pierces roof tiles.
export const catholicSlopes=[
  [[-10.1,1.3,13.23],[-.31,1.3,22.43],[-.56,18.3,22.79],[-10.58,25.55,13.75]],
  [[-.31,1.3,22.43],[9.58,1.3,13.32],[9.3,25.55,13.74],[-.56,18.3,22.79]],
  [[-10.58,25.55,13.75],[-.56,18.3,22.79],[9.3,25.55,13.74]],
  [[-8.06,20.55,13.78],[-.55,20.55,20.25],[-.91,30.18,20.52],[-8.23,37.31,14.18]],
  [[-.55,20.55,20.25],[6.79,20.55,13.76],[6.1,37.31,14.26],[-.91,30.18,20.52]],
  [[-8.23,37.31,14.18],[-.91,30.18,20.52],[6.1,37.31,14.26]],
  [[-12.99,23.98,5.13],[-6.98,23.98,9.1],[-6.98,36.52,9.1],[-12.99,36.52,5.13]]
];

const xyz=([x,v,h])=>[x,h,15-v];
const HALF=Math.PI/2;
export function buildCatholicChurch(dem,m,height,clockTexture){
  const root=new THREE.Group();
  root.name='Landmark_CatholicChurch';
  root.rotation.y=angle;
  const [x0,z0]=world([0,15]);
  root.position.set(x0,dem.heightAt(-322,-104.5),z0);
  root.scale.y=height/CATHOLIC_TIP;
  const cream=m.churchPlaster,white=m.churchWhite,stone=m.stonePlinth,
    gold=m.goldCross,oak=m.darkOak,iron=m.darkSpireMetal,metal=m.burgundyRoof,
    glass=m.cathedralGlass,roof=m.roofChurchTerra,ochre=m.museumOchre;
  // Keep the five principal wall solids separate for the footprint audit.
  // Bake fine profiles into per-material buffers instead of hundreds of
  // separate draw calls for slats, arch stones and standing seams.
  const batches=new Map();
  function attach(g,mat,name){
    const obj=new THREE.Mesh(g,mat);
    obj.name=name;
    obj.castShadow=obj.receiveShadow=true;
    root.add(obj);
    return obj;
  }
  function emit(g,mat){
    const raw=g.index ? g.toNonIndexed() : g;
    raw.clearGroups();
    if(!batches.has(mat))batches.set(mat,[]);
    batches.get(mat).push(raw);
  }
  function block(mat,x,v,h,w,d,t,ry=0){
    emit(new THREE.BoxGeometry(w,t,d).rotateY(ry).translate(x,h,15-v),mat);
  }
  function body(rect,top,mat,name,base=.67){
    const [l,r,f,b]=rect,w=r-l,d=b-f,x=(l+r)/2,v=(f+b)/2;
    const g=attach(new THREE.BoxGeometry(w,top-base,d),mat,name);
    g.position.set(x,(base+top)/2,15-v);
    block(stone,x,v,(base-2)/2,w+.15,d+.15,base+2);
    block(white,x,v,base+.073,w+.22,d+.22,.146);
  }
  function cornice(rect,y,depth=.46){
    const [l,r,f,b]=rect;
    for(const [dy,h,n,mat] of [[-.61,.105,.38,white],[-.46,.2,.29,cream],[-.29,.14,.56,white],[-.15,.12,.76,stone],[-.04,.115,1,white]]) {
      block(mat,(l+r)/2,(f+b)/2,y+dy,r-l+2*n*depth,b-f+2*n*depth,h);
    }
  }
  function rod(a,b,r,mat,sides=8){
    const p=new THREE.Vector3(...a),d=new THREE.Vector3(...b).sub(p);
    const geo=new THREE.CylinderGeometry(r,r,d.length(),sides);
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()));
    geo.translate((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);
    emit(geo,mat);
  }
  function panel(points,mat,normal){
    const geom=new THREE.BufferGeometry(),pos=[],tex=[];
    const p=points.map(a=>new THREE.Vector3(...xyz(a)));
    for(let i=2;i<p.length;i++){
      const a=p[0],b=p[i-1],c=p[i];
      const n=b.clone().sub(a).cross(c.clone().sub(a)).normalize();
      const direction=new THREE.Vector3(n.z,0,-n.x).normalize();
      const up=n.clone().cross(direction).normalize();
      if(up.y<0)up.negate();
      if(direction.x<0)direction.negate();
      const t=n.dot(new THREE.Vector3(...normal))<0?[a,c,b]:[a,b,c];
      for(const q of t){
        pos.push(...q.toArray());
        tex.push(q.dot(direction)/3.2,q.dot(up)/3.2);
      }
    }
    geom.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geom.setAttribute('uv',new THREE.Float32BufferAttribute(tex,2));
    geom.computeVertexNormals();emit(geom,mat);
  }

  function face(x,v,angle){
    const s=Math.sin(angle),c=Math.cos(angle);
    const pt=(u,h,d)=>[x+c*u+s*d,h,15-v-s*u+c*d];
    const box=(mat,u,h,d,w,t,b)=>{
      const [a,y,z]=pt(u,h,d);block(mat,a,15-z,y,w,b,t,angle);
    };
    function arch(y,w,h,kind){
      const r=w/2,k=h-r;
      const shape=(offset,mat,d,z)=>{
        const sh=new THREE.Shape(),a=r+offset;
        sh.moveTo(-a,-offset);sh.lineTo(a,-offset);sh.lineTo(a,k);
        sh.absarc(0,k,a,0,Math.PI,false);sh.closePath();
        emit(new THREE.ExtrudeGeometry(sh,{depth:z,bevelEnabled:false,curveSegments:12})
          .rotateY(angle).translate(...pt(0,y,d)),mat);
      };
      shape(.225,white,-.055,.23);
      shape(.10,stone,.174,.046);
      shape(.03,iron,.217,.024);
      shape(0,kind==='door'?oak:kind==='bell'?iron:glass,.24,.02);
      box(white,0,y-.20,.15,w+.73,.18,.43);
      box(white,0,y+h+.15,.23,.32,.41,.13);
      for(const sign of [-1,1])box(white,sign*(r+.128),y+k,.22,.46,.115,.22);
      if(kind==='bell'){
        for(let q=.12;q<h-.03;q+=.195){
          const half=Math.sqrt(Math.max(0,r*r-Math.max(0,q-k)**2));
          box(oak,0,y+q,.29,half*1.98,.11,.095);
        }
      } else if(kind==='door'){
        for(const sign of [-1,1]){
          for(const j of [.28,.78])box(m.darkOak,sign*w*.235,y+k*j,.29,w*.38,k*.35,.055);
          box(gold,sign*.15,y+1.23,.33,.06,.33,.08);
        }
        box(iron,0,y+k/2,.27,.055,k,.05);
      } else {
        for(const u of [-.5,0,.5]){
          const high=k+r*Math.sqrt(1-u*u);
          box(iron,u*r,y+high/2,.28,.052,high,.055);
        }
        for(const q of [.25,.5,.75,1])box(iron,0,y+k*q,.28,w,.05,.055);
        for(const sign of [-1,1])rod(pt(0,y+k,.284),pt(sign*r*.72,y+k+.69*r,.284),.027,iron);
      }
    }
    function pilaster(u,b,t,w=.57){
      box(white,u,(t+b)/2,.092,w,t-b,.24);
      box(cream,u,(t+b)/2,.219,w*.67,t-b-.92,.04);
      for(const [y,h,scale] of [[b+.185,.37,1.4],[b+.45,.15,1.22],[t-.44,.09,1.21],[t-.28,.21,1.43],[t-.08,.16,1.66]])
        box(white,u,y,.19,w*scale,h,.32);
    }
    return {pt,box,arch,pilaster};
  }
  body(nave,13.42,cream,'Loď');
  body(choir,14.18,cream,'Svätyňa');
  body(vestry,5.25,cream,'Sakristia');
  body(tower,30.01,white,'Veža');
  body(porch,6.53,ochre,'Predsieň');
  cornice(nave,13.38,.68);
  cornice(choir,14.14,.55);
  cornice(vestry,5.23,.29);
  cornice(porch,6.51,.35);
  for(const p of catholicSlopes)panel(p,roof,[0,1,0]);
  // The actual eaves slope gently along the masonry. Close each overhang
  // against its cornice, including the two hip ends and the vestry verge.
  function soffit(points,y){
    const foot=points.map(([x,v])=>[x,v,y]);
    panel(foot,white,[0,-1,0]);
    for(let i=0;i<points.length;i++){
      const j=(i+1)%points.length;
      const [x,v]=points[i],[u,w]=points[j];
      panel([foot[i],foot[j],points[j],points[i]],cream,[w-v,0,u-x]);
      rod(xyz(points[i]),xyz(points[j]),.061,metal);
    }
  }
  for(const [k,h] of [[0,13.21],[3,13.77]]){
    const left=catholicSlopes[k],right=catholicSlopes[k+1];
    soffit([left[0],left[1],right[1],right[2],left[3]],h);
  }
  soffit(catholicSlopes[6],5.12);
  const ridge=(a,b)=>rod(xyz(a),xyz(b),.105,metal,12);
  for(const [j,l,r] of [[0,1,2],[0,2,3],[1,2,3],[3,1,2],[3,2,3],[4,2,3]])
    ridge(catholicSlopes[j][l],catholicSlopes[j][r]);
  // Short sloped cover over the projecting entry.
  panel([[-3.72,-5.7,6.52],[3.26,-5.7,6.52],[3.26,-2.99,8.05],[-3.72,-2.99,8.05]],roof,[0,1,0]);
  for(const sign of [-1,1]){
    const x=sign>0?8.42:-9.48;
    const elevation=face(x,0,sign*HALF);
    for(const v of [2.65,7.88,13.12,18.33,23.61])elevation.pilaster(v*sign,.88,12.79);
    // The clearest side aperture is at 19 m. Continue the inter-pier
    // spacing in occluded bays. The sanctuary has a separate lower arch.
    for(const v of [5.26,10.5,15.72,20.97])face(x,v,sign*HALF).arch(6.23,2.34,5.12);
    const edge=sign>0?5.25:-7.15;
    for(const v of [24.74,35.63])face(edge,v,sign*HALF).pilaster(0,sign>0?.92:9.28,13.53);
    if(sign>0)face(edge,30.33,HALF).arch(5.43,2.68,5.1);
    const front=face(sign>0?5.68:-6.29,2.1,0);
    for(const j of [-2,2])front.pilaster(j,.94,12.69,.67);
    for(const v of [3.3,23.34])block(iron,x+sign*.25,v,6.67,.124,.14,12.91);
    const side=sign>0?2.93:-3.39;
    panel([[side,-5.24,6.46],[side,-3,6.46],[side,-3,8.05],[side,-5.24,6.77]],ochre,[sign,0,0]);
  }
  const entrance=face(ox,-5.24,0);
  entrance.arch(.35,2.69,4.24,'door');
  for(const sign of [-1,1]){
    entrance.pilaster(sign*2.64,.52,5.91,.54);
    entrance.pilaster(sign*1.89,.5,5.26,.36);
  }
  for(const i of [0,1,2])block(stone,ox,-5.6-i*.26,.16-i*.12,4.5+.24*i,.55,.3);
  entrance.box(white,0,5.17,.23,4.54,.18,.58);
  const front=face(ox,-3.01,0);
  front.arch(8.35,1.91,2.58);
  cornice(tower,13.78,.52);
  cornice(tower,21.23,.37);
  cornice(tower,30.03,.72);
  const dial=typeof document==='undefined'?white:new THREE.MeshStandardMaterial({map:clockTexture(),roughness:.5});
  for(const j of [0,1,2,3]){
    const a=HALF*j;
    const f=face(ox+3.26*Math.sin(a),ov-3.26*Math.cos(a),a);
    for(const sign of [-1,1]){
      f.pilaster(sign*2.67,13.89,20.62,.65);
      f.pilaster(sign*2.67,21.29,29.42,.65);
      f.box(cream,sign*1.93,24.98,.03,.5,6.4,.087);
    }
    if(!j)f.arch(15.91,1.5,3.04,'bell');
    f.arch(22.36,1.86,4.23,'bell');
    emit(new THREE.CylinderGeometry(1.34,1.34,.83,48).rotateX(HALF)
      .rotateY(a).translate(...f.pt(0,28.76,.394)),white);
    emit(new THREE.CircleGeometry(1.09,48).rotateY(a).translate(...f.pt(0,28.76,.828)),dial);
    for(const [r,t,mat] of [[1.14,.088,iron],[1.23,.061,gold],[1.36,.097,white]])
      emit(new THREE.TorusGeometry(r,t,8,48).rotateY(a).translate(...f.pt(0,28.76,.8)),mat);
  }
  // Square-to-octagonal Baroque helm. The 30 m clock cornice, 34 m
  // canopy, 37.2 m lantern cap and spherical finial are separate returns.
  const profile=[[4.02,29.94],[3.56,30.31],[2.66,30.88],[2.42,31.43],
    [2.45,31.95],[2.82,32.85],[2.89,33.66],[3.19,34.01],[3.03,34.29],
    [2.35,34.6],[1.96,34.95],[1.54,35.6],[1.45,36.07]];
  function helm(rings,mat,segments=8){
    const strips=rings.map(([r,y])=>Array.from({length:segments},(_,j)=>{
      const a=2*Math.PI*(j+.5)/segments;
      return [ox+r*Math.sin(a),ov-r*Math.cos(a),y];
    }));
    for(let i=1;i<strips.length;i++)for(let j=0;j<segments;j++){
      const n=(j+1)%segments,a=strips[i-1][j],b=strips[i-1][n],c=strips[i][n],d=strips[i][j];
      const normal=[(a[0]+b[0])/2-ox,0,ov-(a[1]+b[1])/2];
      panel([a,b,c,d],mat,normal);
      if(mat===metal)rod(xyz(a),xyz(d),.028,iron,6);
    }
  }
  helm([[5.52,29.98],[4.86,30.38],[3.72,30.86]],metal,4);
  block(metal,ox,ov,30.81,5.37,5.37,.11);
  helm(profile,metal);
  helm([[1.46,36.02],[1.44,37.13]],iron);
  for(let j=0;j<8;j++){
    const a=(j+.5)*Math.PI/4;
    block(metal,ox+1.46*Math.sin(a),ov-1.46*Math.cos(a),36.56,.19,.16,1.18,a);
  }
  helm([[1.73,37.05],[1.54,37.25],[.92,37.61],[.64,38.32],[.41,39.17],[.15,41.72]],metal);
  emit(new THREE.SphereGeometry(.496,20,14).translate(ox,41.89,15-ov),gold);
  block(gold,ox,ov,41.97,.28,.28,1.31);
  block(gold,ox,ov,43.46,.118,.145,3.18);
  block(gold,ox,ov,44.58,1.9,.13,.116);
  for(const [mat,parts] of batches){
    const g=mergeGeometries(parts,false);
    attach(g,mat,'Kostol sv. Jána Krstiteľa');
    for(const p of parts)p.dispose();
  }
  return root;
}
