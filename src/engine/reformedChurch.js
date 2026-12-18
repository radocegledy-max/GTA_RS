import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Local origin at the steeple axis. +Z runs down the nave towards the SW.
// Ground contour from the street scan, including the angled entrance wall
// on the square and the party wall with 2020 on the opposite side.
export const REFORMED_TIP = 52.73;
const angle = Math.atan2(-16.8,14);
const ox = -352.07, oz = -26.67;
const sin = Math.sin(angle), cos = Math.cos(angle);
const outline = [
  [-3.73,-4.12],[-3.73,4.35],[-9.48,4.35],[-9.48,40.86],
  [9.4,40.86],[9.4,2.85],[7.28,2.85],[7.28,1.26],
  [4.93,-1.02],[3.41,-1.02],[3.41,-4.12]
];
export const reformedPlan = outline.map(([x,z]) => [ox + x*cos + z*sin, oz - x*sin + z*cos]);

// Keep the pavement clear around the chamfer and the narrow tower.
export const reformedColliders = [
  [-9.48,9.4,4.35,40.86],[-3.73,3.41,-4.12,4.35],
  [3.41,9.4,2.85,4.35],[3.41,9.06,1.26,2.85],
  [3.41,5.25,-1.02,-.26],[3.41,6,-.26,.5],[3.41,6.83,.5,1.26]
].map(([l,r,f,b]) => [(l+r)/2,(f+b)/2-18,(r-l)/2,(b-f)/2]);

const pi = Math.PI;
const vertical = new THREE.Vector3(0,1,0);

export function reformedChurch(dem,m,height) {
  const root = new THREE.Group();
  root.name = 'Landmark_ReformedChurch';
  root.rotation.y = angle;
  root.position.set(ox+18*sin,dem.heightAt(-362.7,-14.8),oz+18*cos);
  root.scale.y = height / REFORMED_TIP;
  const {churchWhite:white,churchPlaster:plaster,stonePlinth:stone,cathedralGlass:glass,
    darkOak:oak,darkSpireMetal:metal,burgundyRoof:red,goldCross:gold,roofChurchTerra:tile}=m;
  // Components use tower-relative coordinates. Batch mouldings by material
  // so window grille detail doesn't add a draw call per bar.
  const bins = new Map();
  function emit(mat,g) {
    if(!bins.has(mat)) bins.set(mat,[]);
    const mesh = g.index ? g.toNonIndexed() : g;
    mesh.clearGroups();
    bins.get(mat).push(mesh);
  }
  function box(mat,x,y,z,w,h,d,theta=0) {
    const g=new THREE.BoxGeometry(w,h,d);
    const {uv,normal}=g.attributes;
    for(let i=0;i<uv.count;i++){
      uv.setXY(i,uv.getX(i)*(normal.getX(i)?d:w)/4,uv.getY(i)*(normal.getY(i)?d:h)/4);
    }
    emit(mat,g.rotateY(theta).translate(x,y,z));
  }
  function beam(mat,a,b,r) {
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b);
    const geo=new THREE.CylinderGeometry(r,r,start.distanceTo(end),7);
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(vertical,end.clone().sub(start).normalize()));
    emit(mat,geo.translate(...start.lerp(end,.5).toArray()));
  }
  function band(x,z,w,d,y,depth) {
    for(const [dy,h,out,mat] of [[-.48,.1,.4,white],[-.32,.22,.28,plaster],
      [-.17,.08,.56,white],[-.1,.06,.65,stone],[0,.14,1,white]]) {
      box(mat,x,y+dy,z,w+2*out*depth,h,d+2*out*depth);
    }
  }
  function extrusion(mat,points,x,y,z,theta,d) {
    const shape=new THREE.Shape(points.map(([a,b])=>new THREE.Vector2(a,b)));
    emit(mat,new THREE.ExtrudeGeometry(shape,{depth:d,bevelEnabled:false}).rotateY(theta).translate(x,y,z));
  }
  function opening(x,z,theta,y,w,h,type) {
    const door=type==='door', arch=type!=='lower', r=w/2;
    const rise=arch?r:0,straight=h-rise;
    function frame(mat,u,v,out,b,t,d) {
      box(mat,x+u*Math.cos(theta)+out*Math.sin(theta),y+v,
        z-u*Math.sin(theta)+out*Math.cos(theta),b,t,d,theta);
    }
    function pane(mat,margin,out,depth) {
      const points=[[-r-margin,-margin],[r+margin,-margin]];
      if(arch) for(let j=0;j<=16;j++) {
        const a=j*pi/16;
        points.push([(r+margin)*Math.cos(a),straight+(r+margin)*Math.sin(a)]);
      }
      else points.push([r+margin,h+margin],[-r-margin,h+margin]);
      extrusion(mat,points,x+out*Math.sin(theta),y,z+out*Math.cos(theta),theta,depth);
    }
    pane(white,door?.32:.18,-.02,.16);
    pane(stone,.078,.135,.04);
    pane(door?red:glass,0,.17,.025);
    frame(white,0,-.08,.14,w+(door?.86:.56),.15,.42);
    frame(stone,0,-.19,.08,w+.32,.08,.21);
    if(door){
      for(const s of [-1,1]) {
        frame(stone,s*(r+.24),straight/2,.22,.27,straight,.24);
        frame(white,s*(r+.24),straight,.24,.43,.15,.37);
        frame(white,s*(r+.24),.2,.22,.4,.4,.38);
        for(let i=0;i<3;i++) {
          frame(oak,s*r/2,(i+.5)*straight/3,.2,r-.11,straight/3-.11,.037);
          frame(red,s*r/2,(i+.5)*straight/3,.23,r-.18,straight/3-.2,.04);
        }
        frame(gold,s*.08,1.12,.28,.05,.27,.055);
      }
      frame(oak,0,straight/2,.224,.036,straight,.048);
      frame(oak,0,straight,.23,w,.09,.06);
    } else {
      for(const i of [-1,0,1]) {
        const top=straight+rise*Math.sqrt(1-i*i*.25);
        frame(stone,i*r/2,top/2,.213,i===0?.054:.026,top,.032);
      }
      const n=Math.ceil(straight/.54);
      for(let j=1;j<=n;j++) frame(stone,0,j*straight/n,.212,w,.036,.03);
    }
    if(arch)frame(white,0,h+.075,.18,.24,.31,.16);
  }

  // The NW lower wall stops against RS_2020. Above its roof the gable
  // runs unbroken all the way to the steeple.
  box(plaster,-.04,7.17,22.605,18.88,12.5,36.51);
  box(stone,-.04,-.31,22.605,18.97,2.52,36.6);
  box(white,-.04,1,22.605,19.1,.15,36.7);
  box(plaster,2.835,5.78,3.6,13.13,15.2,1.52);
  box(plaster,-6.61,12.92,3.6,5.74,.94,1.52);
  band(-.04,21.88,18.88,38.04,13.29,.55);
  // Four arched lights measured at 8.5,17.4,26.2,34.9. The portal
  // occupies the second lower bay facing the square (positive X).
  for(const s of [-1,1]) {
    const x=s>0?9.4:-9.48,theta=s*pi/2;
    for(const z of [8.5,17.4,26.2,34.9]) {
      opening(x,z,theta,7.8,1.46,3.1,'arched');
      if(s===1 && z===17.4) {
        opening(x,z,theta,.79,1.78,2.95,'door');
        // The small gable projects 1.45 m out from the plaster, with
        // a pair of brackets at ±1.8 m from the side entrance.
        extrusion(white,[[-2,3.76],[2,3.76],[0,4.54]],x,0,z,theta,1.36);
        for(const q of [-1,1]){
          const end=z+2.09*q;
          face([[x,4.76,z],[x+1.47,4.76,z],[x+1.47,3.96,end],[x,3.96,end]],true);
          beam(tile,[x+1.42,4.67,z],[x+1.42,3.87,end],.126);
          beam(white,[x,2.99,z+1.81*q],[x+1.3,3.77,z+1.81*q],.118);
        }
      } else opening(x,z,theta,3.07,1.29,1.32,'lower');
    }
    for(const z of [4.67,12.94,21.79,30.56,40.43]){
      box(white,x,6.95,z,.24,11.86,.52);
      for(const y of [1.31,12.51]) box(white,x,y,z,.39,.33,.81);
    }
    for(const z of [5.17,22.26,39.89]) beam(metal,[x+s*.21,.92,z],[x+s*.21,13.15,z],.069);
  }
  opening(0,40.86,0,.84,1.68,3.04,'door');
  for(const x of [-9.13,-2.16,2.16,9.03]) box(white,x,6.96,40.91,.54,11.9,.18);

  // The front gable is clipped beside the tower. The rear roof has a
  // steep hip and a second shallower slope towards the gutter. Coordinates
  // are [x,height,z] from the registered LAZ, including the flared eaves.
  const ridge=[0,24.34,6.73],hip=[0,24.34,33.66];
  function face(points,across=false) {
    const pos=[],uv=[];
    for(let j=2;j<points.length;j++) {
      const [a,b,c]=[points[0],points[j-1],points[j]];
      const up=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2])>0;
      for(const p of up?[a,b,c]:[a,c,b]) {
        pos.push(...p);
        uv.push((across?p[0]:p[2])/3.6,p[1]/2.55);
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.computeVertexNormals();
    emit(tile,g);
  }
  for(const s of [-1,1]){
    const f=[s*3.03,20.86,3.10],a=[s*6.92,16.29,3.10],b=[s*6.92,16.29,38.78],
      c=[s*10.08,13.39,3.10],d=[s*10.08,13.39,41.49];
    face([f,ridge,hip,b,a]);
    face([a,b,d,c]);
    beam(tile,hip,b,.12);beam(tile,b,d,.12);
    beam(metal,c,d,.088);
    // The raised front parapet follows its own straight line on both
    // sides of the tower (LAZ and street SRF1, local z=2.74..3.56).
    // It overlaps the lower neighbouring flower shop in plan only.
    // The visible trim thickness and colour are estimates.
    extrusion(plaster,[[0,13.2],[s*9.97,13.2],[s*9.97,13.52],
      [s*4.24,20.81],[0,20.81]],0,0,2.975,0,.46);
    const coping=(mat,z,depth,lo,hi)=>extrusion(mat,[
      [s*2.89,20.90+lo],[s*4.24,20.90+lo],[s*10.08,13.47+lo],
      [s*10.08,13.47+hi],[s*4.24,20.90+hi],[s*2.89,20.90+hi]
    ],0,0,z,0,depth);
    coping(white,2.835,.63,-.26,-.1);
    coping(red,2.74,.82,-.1,0);
    // Inner solid gable closes the underside of the overhanging hips.
    extrusion(plaster,[[0,13.22],[s*9.38,13.22],[s*6.75,16],[0,23.86]],0,0,6.92,0,26.63);
  }
  face([[-3.03,20.86,3.10],ridge,[3.03,20.86,3.10]],true);
  face([[-6.92,16.29,38.78],hip,[6.92,16.29,38.78]],true);
  face([[-6.92,16.29,38.78],[6.92,16.29,38.78],[10.08,13.39,41.49],[-10.08,13.39,41.49]],true);
  beam(tile,ridge,hip,.127);

  // Chamfered side vestibule, within the measured SE corner.
  const annex=outline.slice(6,10).concat([[3.35,2.85]]);
  for(let i=0;i<annex.length;i++){
    const [x,z]=annex[i],[u,v]=annex[(i+1)%annex.length];
    const a=12.98-.72*x,b=12.98-.72*u;
    extrusion(plaster,[[0,-1],[Math.hypot(u-x,v-z),-1],[Math.hypot(u-x,v-z),b],[0,a]],
      x,0,z,Math.atan2(z-v,u-x),.075);
    beam(white,[x,a,z],[u,b,v],.11);
  }
  face(annex.map(([x,z])=>[x,13.04-.72*x,z]));
  box(plaster,8.17,1.69,2.06,1.78,5.8,1.64);
  box(stone,8.17,4.62,2.06,1.99,.2,1.88);
  opening(9.06,2.06,pi/2,.84,.97,2.31,'door');

  // Three measured tower stages. Only the bottom of the bell stage has
  // paired narrow openings. Above them the street scan shows plain stucco.
  for(const [z,y0,y1,w,d] of [[.11,-1,7.66,7.14,8.46],[-.08,7.65,20.72,6.82,6.77],[-.07,20.7,34.94,6.24,6.14]]) {
    box(plaster,-.16,(y0+y1)/2,z,w,y1-y0,d);
    band(-.16,z,w,d,y1,.38);
    for(const sx of [-1,1])for(const sz of [-1,1]){
      const x=-.16+sx*(w/2-.24),p=z+sz*(d/2-.24);
      box(white,x,(y0+y1)/2,p,.73,y1-y0,.73);
      box(white,x,y1-.73,p,.9,.42,.9);
      box(white,x,y0+.26,p,.89,.53,.89);
    }
  }
  opening(-.16,-4.12,pi,.76,1.76,3.01,'door');
  for(const s of [-1,1]){
    box(white,-.16+s*2.52,4.02,-4.17,.43,6.41,.4);
    box(white,-.16+s*2.52,6.92,-4.17,.69,.36,.72);
    opening(-.16+s*.49,-3.14,pi,21.68,.64,2.88,'arched');
    for(const q of [-1,1]) opening(-.16+q*3.12,-.07+s*.49,q*pi/2,21.68,.64,2.88,'arched');
  }
  opening(-.16,-3.465,pi,15.92,.93,3.09,'arched');

  function drum(mat,x,z,y0,y1,r0,r1) {
    emit(mat,new THREE.CylinderGeometry(r1,r0,y1-y0,8).rotateY(pi/8).translate(x,(y0+y1)/2,z));
  }
  // Returns at 35–38.3m locate the four corner turrets. The octagonal
  // spire changes slope at 37.7 and 41.7m before narrowing to the staff.
  for(const x of [-2.64,2.47])for(const z of [-2.61,2.48]){
    drum(white,x,z,34.95,36.74,.51,.48);
    drum(white,x,z,36.66,36.87,.59,.59);
    drum(metal,x,z,36.87,38.2,.59,.052);
    drum(gold,x,z,38.2,38.34,.075,.05);
  }
  const rings=[[34.98,3.36],[35.6,2.86],[36.33,2.26],[37.74,1.78],[40.97,1.78],
    [41.39,1.94],[41.72,1.7],[42.28,1.32],[44.86,.73],[46.92,.37],[49.71,.096]];
  for(let i=1;i<rings.length;i++){
    const [y0,r0]=rings[i-1],[y1,r1]=rings[i];
    drum(metal,-.07,-.06,y0,y1,r0,r1);
    for(let j=0;j<8;j++){
      const a=pi*(j+.5)/4,point=(r,y)=>[r*Math.cos(a)-.07,y,r*Math.sin(a)-.06];
      beam(metal,point(r0,y0),point(r1,y1),.027);
    }
  }
  drum(gold,-.07,-.06,49.68,REFORMED_TIP,.046,.032);
  emit(gold,new THREE.SphereGeometry(.4,16,10).translate(-.07,50.9,-.06));
  for(const [mat,parts] of bins){
    const obj=new THREE.Mesh(mergeGeometries(parts,false),mat);
    obj.name=mat===tile?'ReformedRoof':'ReformedDetail';
    obj.position.z=-18;
    obj.castShadow=obj.receiveShadow=true;
    root.add(obj);
  }
  return root;
}
