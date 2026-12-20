import {clementisaCourt126} from './clementisaCourt126.js';
import {schoolSurface} from './schoolTracks122.js';

// GKÚ Bratislava / NLC Ortofotomozaika SR. The west oval continues
// from the stepped hard courts at Clementisa. The older school field
// behind Hostinského has short, flattened bends and a worn perimeter.
const west={x:-1496.832,z:-4.283,a:44.017,L:30.385,U:25.90,V:25.90,
  width:4.62,start:-59.3,stop:55.70,goals:[[-29.18,.08],[38.54,-.17]],mouth:7.32,height:2.44};
const east={x:-73.03,z:637.25,a:53.98,L:37.48,U:13.41,V:26.20,
  width:4.40,start:-59.2,stop:45.2,goals:[[-35.18,.35],[36.69,.98]],mouth:5,height:2};
const up=[0,1,0];
const warm=[.63,.47,.302],edge=[.432,.304,.193];
const worn=[.247,.182,.128],ash=[.156,.156,.151];

// Ground is a triangulated grid in city.js. The difference between the
// bilinear DEM and that mesh exceeds 5 cm under the west field. Clip
// each convex panel to the grid lines and the i00–i11 diagonals, then
// lift it on the actual triangle. This avoids holes without floating
// the whole stadium higher or tessellating it every few centimetres.
function draped(builder,dem){
  const step=dem.span/(dem.res-1)/2;
  if(!Number.isFinite(step)||step<=0)return builder;
  const axis=[p=>p[0]+dem.half,p=>p[2]+dem.half,p=>p[0]-p[2]];
  const rel=([x,y,z],[u,v])=>[x,y-dem.heightAt(x,z),z,u,v];
  function lift([x,h,z,u,v]){
    const a=Math.floor((x+dem.half)/step)*step-dem.half;
    const b=Math.floor((z+dem.half)/step)*step-dem.half;
    const r=(x-a)/step,t=(z-b)/step;
    const y=dem.heightAt(a,b)*(1-Math.max(r,t))+dem.heightAt(a+step,b+step)*Math.min(r,t)
      +Math.abs(r-t)*dem.heightAt(a+(r>t?step:0),b+(r>t?0:step));
    return [[x,y+h,z],[u,v]];
  }
  function emit(mat,poly,normal,color){
    for(const coord of axis){
      const values=poly.map(coord);
      const cut=(Math.floor((Math.min(...values)+1e-7)/step)+1)*step;
      if(cut>=Math.max(...values)-1e-7)continue;
      const lo=[],hi=[];
      for(let j=0;j<poly.length;j++){
        const k=(j+1)%poly.length,a=values[j]-cut,b=values[k]-cut,p=poly[j];
        if(a<=0)lo.push(p);
        if(a>=0)hi.push(p);
        if(a*b<0){
          const q=p.map((v,i)=>v+(poly[k][i]-v)*a/(a-b));
          lo.push(q);hi.push(q);
        }
      }
      emit(mat,lo,normal,color);
      emit(mat,hi,normal,color);
      return;
    }
    const [a,...rest]=poly.map(lift);
    for(let i=1;i<rest.length;i++){
      const b=rest[i-1],c=rest[i];
      builder.addTri(mat,a[0],b[0],c[0],a[1],b[1],c[1],normal,color);
    }
  }
  return {
    addTri:(m,a,b,c,u,v,w,n,t)=>emit(m,[rel(a,u),rel(b,v),rel(c,w)],n,t),
    addQuad:(m,a,b,c,d,u,v,w,q,n,t)=>emit(m,[rel(a,u),rel(b,v),rel(c,w),rel(d,q)],n,t),
  };
}

function local(site,builder,dem,grid,addBox){
  const c=Math.cos(site.a*Math.PI/180),s=Math.sin(site.a*Math.PI/180);
  function point(u,v,h=0){
    const x=site.x+u*c-v*s,z=site.z+u*s+v*c;
    return [x,dem.heightAt(x,z)+h,z];
  }
  function frame(u,v,width,height){
    const [,base]=point(u,v,.034),tube=width>5?.108:.083;
    // The white crossbars fix the plan positions and widths. The
    // heights and tube sections follow common field dimensions.
    function bar(U,V,b,t,w,d){
      const [x,,z]=point(U,V);
      addBox(builder,'plasterClean',x,z,base+b,base+t,w,d,c,s,-s,c,[.71,.735,.676]);
    }
    for(const side of [-1,1]){
      const V=v+side*(width+tube)*.5;
      bar(u,V,-.19,height,tube,tube);
      const [x,,z]=point(u,V);
      grid?.addCircle(x,z,tube*.8);
    }
    bar(u,v,height,height+tube,tube,width+tube*2);
  }
  return {point,frame};
}

function stadium(site,builder,dem,grid,addBox){
  const {point,frame}=local(site,builder,dem,grid,addBox);
  const {L,U,V,width,start,stop}=site;
  const half=width*.5,old=site===east;
  function grass(a,b,c,d){
    const uv=q=>[q[0]/8,q[2]/8];
    builder.addQuad('parkLawn',a,b,c,d,uv(a),uv(b),uv(c),uv(d),up);
  }
  const center=(i,j)=>point(i*L,j*(V-half+.17),.019);
  grass(center(-1,-1),center(1,-1),center(1,1),center(-1,1));

  const bands=[[-half-.17,-half],[-half,-half+.46],[-half+.46,0],
    [0,half-.46],[half-.46,half],[half,half+.17]];
  function ribbon(at,n,blue){
    for(let i=0;i<n;i++)for(const [lo,hi] of bands){
      const t=i/n,s=(i+1)/n;
      const A=at(t,lo),B=at(s,lo),C=at(s,hi),D=at(t,hi);
      const uv=q=>[q[0]/3,q[2]/3];
      const shoulder=lo<=-half||hi>=half;
      const tint=old ? (blue(t)?ash:shoulder?[.207,.156,.115]:worn) : shoulder?edge:warm;
      builder.addQuad('plasterClean',A,B,C,D,uv(A),uv(B),uv(C),uv(D),up,tint);
    }
  }
  const level=r=>Math.abs(r)>half?-.049:.047;
  for(const sign of [-1,1]){
    ribbon((t,r)=>point((2*t-1)*L,sign*(V+r),level(r)),12,t=>sign<0&&t>.67);
    function arc(t,r,h){
      return point(sign*(L+(U+r)*Math.sin(t*Math.PI)),(V+r)*Math.cos(t*Math.PI),h);
    }
    ribbon((t,r)=>arc(t,r,level(r)),42,t=>sign<0&&t>.07&&t<.62);
    const f=t=>arc(t,-half+.17,.019);
    const A=point(sign*L,0,.019);
    for(let i=0;i<42;i++){
      const B=f(i/42),C=f((i+1)/42);
      const uv=q=>[q[0]/8,q[2]/8];
      builder.addTri('parkLawn',A,B,C,uv(A),uv(B),uv(C),up);
    }
  }
  // The straight along the school / river extends past each tangent.
  for(const [a,b] of [[start,-L],[L,stop]]){
    const n=Math.ceil((b-a)/2);
    for(let i=0;i<n;i++)for(let j=0;j<2;j++){
      const p=(u,v)=>point(a+(b-a)*u/n,V+(v-1)*half,.068);
      builder.addQuad('plasterClean',p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1),
        [i*.5,j*.6],[(i+1)*.5,j*.6],[(i+1)*.5,(j+1)*.6],[i*.5,(j+1)*.6],up,old?worn:warm);
    }
  }
  for(const [u,v] of site.goals)frame(u,v,site.mouth,site.height);
}

// In the three surveys the former throwing sector is grass, while
// the narrow runway has an exposed, worn strip down the middle.
function patchGrass(pts,builder,dem,triangulate){
  const p=([x,z])=>[x,dem.heightAt(x,z)+.017,z],uv=([x,z])=>[x/8,z/8];
  for(const idx of triangulate(pts)){
    const [a,b,c]=idx.map(i=>pts[i]);
    builder.addTri('parkLawn',p(a),p(b),p(c),uv(a),uv(b),uv(c),up);
  }
}

export function schoolField125(cx,cz,pts,raw,dem,grid,box,triangulate){
  const builder=draped(raw,dem);
  // Rigid crossbars and posts must stay straight across the fall.
  const addBox=(_ground,...args)=>box(raw,...args);
  const is=(x,z,n)=>pts.length===n&&Math.hypot(cx-x,cz-z)<.7;
  if(is(-72.45,638.30,4)){
    stadium(east,builder,dem,grid,addBox);
    return true;
  }
  if(is(-121.80,585.45,4)){
    schoolSurface(builder,dem,-121.80,585.45,-48.902,-10.80,10.48,-5.75,6.43,[.512,.331,.192]);
    return true;
  }
  if(is(-1559.141,-57.159,22)){
    stadium(west,builder,dem,grid,addBox);
    // The yard to the north is a stepped series of slabs, not lawn.
    // The pale replacement section and two darker slabs share edges.
    const pad=(l,r,b,t,color)=>schoolSurface(builder,dem,-1550.55,-78.16,43.668,l,r,b,t,color);
    const slab=[.345,.361,.351];
    clementisaCourt126(builder,dem,grid);
    pad(-12.15,11.86,10.37,25.08,[.58,.605,.593]);
    pad(-2.39,21,25.08,34.03,slab);
    pad(11.86,21,22.26,25.08,slab);
    pad(-2.39,6.18,34.03,35.80,slab);
    return true;
  }
  if(is(-1580.89,-63.35,10)||is(-1580.212,-79.312,8)){
    patchGrass(pts,builder,dem,triangulate);
    if(pts.length===8)
      schoolSurface(builder,dem,-1550.55,-78.16,43.668,-24.60,-22.67,-9.6,36.42,[.316,.286,.187]);
    return true;
  }
  if(is(-1495.15,265.70,4)){
    schoolSurface(builder,dem,-1495.15,265.70,-47.015,-16.15,13.50,-7.65,9.82,[.159,.176,.182]);
    schoolSurface(builder,dem,-1495.15,265.70,-47.015,13.50,55.25,-7.16,6.81,[.63,.464,.297]);
    return true;
  }
  if(is(-1594.20,278.75,4)||is(-1569.775,302.65,4)){
    patchGrass(pts,builder,dem,triangulate);
    const site={x:-1569.775,z:302.65,a:44.011};
    const {frame}=local(site,builder,dem,grid,addBox);
    // One white frame is on either side of the OSM polygon split.
    frame(is(-1594.20,278.75,4)?-28.72:1.13,-1.62,3,2);
    return true;
  }
  return false;
}
