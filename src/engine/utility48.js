// SRF1 in the registered city frame. Both facilities had a low, generic
// building over their whole site. Preserve their original OSM selection IDs.
import earcut from 'earcut';
import {roofBox} from './rimava.js';

export function prepareUtility48(models){
  for(const b of models){
    if(b.i!==4137 && b.i!==3509)continue;
    b.c=b.i===3509?'utility':'industrial';
    b.h=b.i===3509?40.54:48.2;
    b.estimate={source:'scan',h:b.h};
    b.calibrated=false;
    b.r='roofBitumen';
    b.rf={m:'flat'};
    delete b.rise;
  }
}

const pale=[.68,.74,.73],shade=[.53,.61,.62];
function mesh(builder,base,f){
  const at=(u,v)=>[f.x+u*f.dx-v*f.dz,f.z+u*f.dz+v*f.dx];
  const box=(u,v,lo,hi,w,d,k,c)=>roofBox(builder,f,u,v,base+lo,base+hi,w,d,k,c);
  function prism(ring,lo,hi,mat,colour,cap='roofBitumen'){
    const a=ring.map(([x,z])=>[x,base+lo,z]),b=ring.map(([x,z])=>[x,base+hi,z]);
    // Clockwise in XZ, so that upward-facing caps have positive Y.
    const winding=ring.reduce((s,[x,z],i)=>{
      const [u,v]=ring[(i+1)%ring.length];return s+x*v-z*u;
    },0);
    if(winding>0){a.reverse();b.reverse();}
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length;
      const x=a[j][0]-a[i][0],z=a[j][2]-a[i][2],len=Math.hypot(x,z);
      const w=len/4,h=(hi-lo)/4;
      builder.addQuad(mat,a[i],a[j],b[j],b[i],[0,0],[w,0],[w,h],[0,h],[-z/len,0,x/len],colour);
    }
    const idx=earcut(b.flatMap(([x,,z])=>[x,z]));
    const uv=([x,,z])=>[x/5,z/5];
    for(let j=0;j<idx.length;j+=3){
      const p=b[idx[j]],q=b[idx[j+2]],r=b[idx[j+1]];
      builder.addTri(cap,p,q,r,uv(p),uv(q),uv(r),[0,1,0]);
    }
  }
  return {at,box,prism};
}

function mast(builder,base,grid){
  const f={x:739.817965,z:94.657858,dx:.238221528,dz:.971210844};
  const {at,box,prism}=mesh(builder,base,f);
  const rectangle=(l,r,a,b)=>[at(l,a),at(l,b),at(r,b),at(r,a)];
  // The equipment cabin at the south end terminates at 2.92 m.
  const pad=rectangle(.93,5.21,-2.61,-.04);
  grid.addPolygon(pad);
  prism(pad,-.6,.46,'plinthArch');
  prism(rectangle(1.02,5.12,-2.54,-.11),.46,2.77,'industrialWall',pale);
  box(3.07,-1.325,2.77,2.92,4.24,2.58,'anthraciteMetal');
  const centre=[-1.4,-.17];
  const ring=(r,n=20)=>Array.from({length:n},(_,i)=>{
    const a=-i*2*Math.PI/n;
    return at(centre[0]+r*Math.cos(a),centre[1]+r*Math.sin(a));
  });
  const footing=ring(.84);
  grid.addPolygon(footing);
  prism(footing,-.65,.61,'plinthArch');
  // Fitted transverse radii of the tapered steel shaft, from 2,968
  // returns in the 3–36 m band. The two maintenance decks sit above it.
  function shaft(lo,hi,r0,r1){
    const l=ring(r0),h=ring(r1),slope=(r0-r1)/(hi-lo);
    const p=(ring,j,y)=>[ring[j][0],base+y,ring[j][1]];
    for(let i=0;i<l.length;i++){
      const j=(i+1)%l.length,x=l[j][0]-l[i][0],z=l[j][1]-l[i][1],w=Math.hypot(x,z);
      const n=[-z/w,slope,x/w].map(v=>v/Math.hypot(1,slope));
      builder.addQuad('plasterClean',p(l,i,lo),p(l,j,lo),p(h,j,hi),p(h,i,hi),
        [0,0],[.1,0],[.1,(hi-lo)/4],[0,(hi-lo)/4],n,shade);
    }
  }
  shaft(.61,10,.73,.62);
  shaft(10,36.16,.62,.44);
  shaft(36.16,38.2,.44,.42);
  prism(ring(1.09),36.12,36.29,'anthraciteMetal');
  prism(ring(1.55),38.14,38.33,'anthraciteMetal');
  // Five clusters above 39.6 m. Panel thickness, struts and finishes
  // are approximate, the projected centroids are measured.
  for(const [u,v,w] of [[-2.68,1.17,.69],[-.42,.5,.75],[-3.34,.19,.41],[-1.22,-1.07,.63],[-2.38,-1.97,.45]]){
    const [x,z]=at(u,v),[x0,z0]=at(...centre),d=Math.hypot(x-x0,z-z0);
    const radial={x:x0,z:z0,dx:(x-x0)/d,dz:(z-z0)/d};
    roofBox(builder,radial,d/2,0,base+38.26,base+38.41,d,.13,'anthraciteMetal');
    roofBox(builder,radial,d,0,base+38.28,base+40.54,.21,w,'plasterClean',pale);
  }
  box(-1.4,-.17,38.33,39.96,.14,.14,'anthraciteMetal');
}

function elevator(b,builder,base,grid){
  const f={x:-1214.06,z:-984.55,dx:.9983757,dz:.0569735};
  const {at,box,prism}=mesh(builder,base,f);
  grid.addPolygon(b.p);
  const concrete=[.72,.72,.69],concreteShade=[.62,.63,.60],concreteBand=[.58,.59,.57];
  const intakeClad=[.64,.66,.68],darkSteel=[.20,.23,.27],headConc=[.68,.69,.67];
  // 1. Upgraded lower intake hall (0.48..6.62 m): concrete plinth + cool-grey ribbed cladding + dark coping
  prism(b.p,-1.6,.52,'plinthArch');
  prism(b.p,.52,6.32,'plasterClean',intakeClad);
  prism(b.p,6.32,6.64,'anthraciteMetal');
  // High industrial clerestory ribbon & intake bay doors on north/south intake walls
  for(const [vSide,sign] of [[-9.25,-1],[9.25,1]]){
    box(-27.0,vSide,4.55,5.65,38.0,.12,'shopGlass');
    for(let u=-45;u<=-9;u+=3.0)box(u,vSide+sign*.04,4.50,5.70,.08,.10,'anthraciteMetal');
  }
  for(const du of [-42,-28,-14]){
    box(du,-9.24,.55,4.15,3.8,.16,'anthraciteMetal');
  }

  // 2. 8-bay fluted concrete cylindrical silo battery (6.6..44.35 m) with alternating cylinder shading!
  const south=Array.from({length:17},(_,j)=>[-49.62+2.735*j,j%2?9.16:6.87]);
  const north=Array.from({length:17},(_,j)=>[-4.45-2.88*j,j%2?-9.2:-6.94]);
  const outline=[...south,[-4.3,6.88],[-4.3,4.39],[-1.23,3.31],[-1.36,-.82],[-4.4,-2.44],...north,
    [-53.17,-4.32],[-53.17,4.9]].map(q=>at(...q));
  // Render sawtooth silo walls with alternating concrete cylinder depth shading so all 8 tube bays read crisply!
  const a=outline.map(([x,z])=>[x,base+6.6,z]),topRing=outline.map(([x,z])=>[x,base+44.35,z]);
  const winding=outline.reduce((s,[x,z],i)=>{
    const [u,v]=outline[(i+1)%outline.length];return s+x*v-z*u;
  },0);
  if(winding>0){a.reverse();topRing.reverse();}
  for(let i=0;i<a.length;i++){
    const j=(i+1)%a.length;
    const x=a[j][0]-a[i][0],z=a[j][2]-a[i][2],len=Math.hypot(x,z);
    const col=i%2?concrete:concreteShade;
    builder.addQuad('plasterClean',a[i],a[j],topRing[j],topRing[i],
      [0,0],[len/4,0],[len/4,37.75/4],[0,37.75/4],[-z/len,0,x/len],col);
  }
  const idxCap=earcut(topRing.flatMap(([x,,z])=>[x,z]));
  for(let j=0;j<idxCap.length;j+=3){
    const p=topRing[idxCap[j]],q=topRing[idxCap[j+2]],r=topRing[idxCap[j+1]];
    builder.addTri('roofBitumen',p,q,r,[p[0]/5,p[2]/5],[q[0]/5,q[2]/5],[r[0]/5,r[2]/5],[0,1,0]);
  }
  // Horizontal concrete slip-form pour rings every 6.0 m up the 38 m silo shaft
  for(const sy of [12.5,18.5,24.5,30.5,36.5,42.5]){
    prism(outline,sy,sy+.24,'plasterClean',concreteBand);
  }
  prism(outline,44.35,44.65,'anthraciteMetal');

  // 3. Upper conveyor headhouse gallery (44.6..48.2 m) with continuous dark industrial ribbon windows!
  const head=[[-52.22,5.98],[-4.3,5.98],[-4.3,4.39],[-1.23,3.31],[-1.36,-.82],[-4.4,-2.44],
    [-4.47,-5.75],[-52.22,-5.75]].map(q=>at(...q));
  prism(head,44.6,48.02,'plasterClean',headConc);
  prism(head,48.02,48.32,'anthraciteMetal');
  // Continuous conveyor-gallery ribbon windows along BOTH north (-5.80) and south (+6.03) sides
  for(const vWin of [-5.80,6.03]){
    box(-28.3,vWin,45.35,47.15,44.2,.14,'shopGlass');
    for(let u=-50.0;u<=-6.5;u+=2.9){
      box(u,vWin,45.30,47.20,.10,.18,'anthraciteMetal');
    }
  }
  // East elevator/stair shaft vertical industrial windows (y = 11..42 m)
  for(let wy=11.0;wy<=41.0;wy+=4.5){
    box(-2.8,-2.6,wy,wy+2.1,2.2,.24,'shopGlass');
    box(-2.8,3.9,wy,wy+2.1,2.2,.24,'shopGlass');
  }
  // Rooftop machinery penthouse & steel cyclone dust-collector exhaust stacks
  box(-36.1,-.28,48.19,49.45,5.2,4.2,'plasterClean',darkSteel);
  box(-12.5,.20,48.19,50.10,3.8,3.2,'plasterClean',darkSteel);
  for(const su of [-44,-22,-8]){
    box(su,-2.2,48.20,51.20,.72,.72,'anthraciteMetal');
  }
}

export function renderUtility48(b,builder,base,grid){
  if(b.i===3509) mast(builder,base,grid);
  else if(b.i===4137) elevator(b,builder,base,grid);
  else return false;
  return true;
}
