import sections from '../data/small-roofs50.json' with {type:'json'};
import {roofBox} from './rimava.js';
import {Color} from 'three';

// The transverse planes were fitted against registered SRF1 returns, then
// intersected with the source outlines. Unseen return slopes are estimates.
// Heights use the very same street datum as the photographed wall openings.
const facades={
  // The atlas clips the glass of the stairwell above the entrance canopy.
  3925:{1:[7.23,[[.27,1.90,.94,3.68],[4.42,1.90,5.08,3.68]],2.56,'photo+SRF1']},
  // Kraskova. The attic skirt starts at 5.73, well above the crop.
  4388:{0:[5.73,[[3.48,1.38,5.43,2.56]],null,'photo+SRF1'],
        1:[5.73,[[2.9,1.52,4.92,2.66]],null,'photo+SRF1']},
  5136:{0:[3.31,[[.53,2.37,1.33,2.86],[4.01,2.37,4.85,2.86],
    [7.89,2.37,8.67,2.86],[10.04,2.37,10.76,2.86]],null,'photo+SRF1']},
};
export function prepareSmallRoofs50(models){
  for(const b of models){
    const s=sections[b.i];
    if(!s || b.c!=='house'||b.zbgis||b.square||b.sectionEave||b.roof46||
       b.roofMesh44||b.roofMesh45||b.airborneRoof||b.ringHeights||b.ho?.length||
       !b.p.every(([x,z])=>s.v.some(([u,v])=>Math.hypot(u-x,v-z)<.00001)))continue;
    if(b.h!==s.h){
      b.h=s.h;
      b.estimate={source:'scan',h:s.h};
      b.calibrated=false;
    }
    if(facades[b.i])b.sectionWindows={...b.sectionWindows,...facades[b.i]};
    b.sectionEave=b.h;
    b.rf={m:'hip',e:b.p};
    b.surveyRidge=s.crest;
    b.rise=s.crest-b.h;
    if(s.material)b.r=s.material;
    if(s.sides)b.separate50=s;
    else b.roof46=s;
  }
}

function detail(b,builder,base){
  const along=(edge)=>{
    const [x,z]=b.p[edge],[a,c]=b.p[(edge+1)%b.p.length];
    const len=Math.hypot(a-x,c-z);
    const frame={x,z,dx:(a-x)/len,dz:(c-z)/len};
    return (u,v,lo,hi,w,d,key,rgb)=>roofBox(builder,frame,u,v,base+lo,base+hi,w,d,key,rgb);
  };
  if(b.i===3925){
    const box=along(1),red=[.35,.037,.036];
    box(2.55,.46,3.88,4.13,3.54,.98,'plasterClean',[.76,.75,.70]);
    for(const [x,w,n] of [[2.56,2.46,3],[4.81,.58,1]]){
      box(x,.04,4.48,8.72,w,.07,'winGlassModern');
      for(let j=0;j<=n;j++)box(x+(j/n-.5)*w,.09,4.45,8.75,.051,.041,'anthraciteMetal',red);
      for(let j=0;j<=5;j++)box(x,.09,4.46+j*.85,4.51+j*.85,w+.04,.045,'anthraciteMetal',red);
    }
  }
  if(b.i===4388){
    for(const [edge,x] of [[0,4.44],[1,3.67]]){
      const box=along(edge);
      box(x,.29,5.74,8.52,1.88,.59,'anthraciteMetal',[.22,.14,.12]);
      box(x,.598,5.91,8.12,1.59,.05,'winGlassModern');
      box(x,.65,5.88,8.14,.065,.044,'trimWhite');
      box(x,.64,5.84,5.92,1.75,.16,'trimWhite');
    }
  }
}

// The mansard skirt projects ~0.5 m at 5.73 m above the street, then
// returns over the masonry near 8.84 m. End the overhang at the party wall.
function skirt(b,builder,base,points,key,tint){
  const ring=b.p, N=ring.length;
  const edge=(i)=>{
    const [x,z]=ring[i],[u,v]=ring[(i+1)%N],l=Math.hypot(u-x,v-z);
    return [(z-v)/l,(u-x)/l];
  };
  const lip=ring.map(([x,z],i)=>{
    const [a,c]=edge((i+N-1)%N),[u,v]=edge(i);
    const f=i===2||i===3 ? 0 : .49/Math.max(.7,1+a*u+c*v);
    return [x+f*(a+u),base+5.73,z+f*(c+v)];
  });
  const upper=ring.map(([x,z])=>points.find(p=>p[0]===x&&p[2]===z));
  for(let i=0;i<N;i++){
    const j=(i+1)%N,a=lip[i],c=lip[j],d=upper[j],e=upper[i];
    const [nx,nz]=edge(i),length=Math.hypot(e[0]-d[0],e[2]-d[2])/3.2;
    const dy=(e[1]+d[1]-2*a[1])*.5;
    const slope=((a[0]+c[0]-d[0]-e[0])*nx+(a[2]+c[2]-d[2]-e[2])*nz)*.5/dy;
    const l=Math.hypot(1,slope);
    builder.addQuad(key,a,c,d,e,[0,0],[length,0],[length,(d[1]-c[1])/3.2],
      [0,(e[1]-a[1])/3.2],[nx/l,slope/l,nz/l],tint);
    if(i===2)continue;
    const A=[e[0],a[1],e[2]],C=[d[0],c[1],d[2]];
    if(i!==3)builder.addTri('plasterClean',a,c,A,[0,.15],[length,.15],[0,0],[0,-1,0]);
    if(i!==1)builder.addTri('plasterClean',c,C,A,[length,.15],[length,0],[0,0],[0,-1,0]);
  }
}

// The low and two-storey wings on Okružná have distinct eaves (3.05–3.53
// and 6.62–7.28 m). A single continuous roof cuts across the narrow wing.
// Close the internal step from the lower roof to the upper roof only.
export function renderSmallRoofs50(b,yTop,builder,key,rgb){
  const s=b.separate50;
  if(!s || !b.sectionEave || b.c!=='house')return false;
  const base=yTop-s.h,paint=new Color(b.x||'#dfdcd4').toArray();
  const vertices=s.v.map(([x,z,h])=>[x,base+h,z]);
  const uv=([x,,z])=>[x/3.2,z/3.2];
  for(const [i,j,k] of s.t){
    const a=vertices[i],c=vertices[j],d=vertices[k];
    builder.addTri(key,a,c,d,uv(a),uv(c),uv(d),[0,1,0],rgb,true);
  }
  if(b.i===4388){
    skirt(b,builder,base,vertices,key,rgb);
    detail(b,builder,base);
    return true;
  }
  const adjacent=new Map();
  const id=p=>p[0]+' '+p[2];
  for(const loop of s.sides)for(const [i,k] of loop.entries()){
    const a=vertices[k],c=vertices[loop[(i+1)%loop.length]];
    adjacent.set(id(a)+'/'+id(c),[a,c]);
  }
  for(const [a,c] of adjacent.values()){
    const [r,l]=adjacent.get(id(c)+'/'+id(a))??[];
    if(l && l[1]+r[1]>=a[1]+c[1])continue;
    const dx=c[0]-a[0],dz=c[2]-a[2],len=Math.hypot(dx,dz);
    const A=l??[a[0],yTop,a[2]],C=r??[c[0],yTop,c[2]];
    const n=[-dz/len,0,dx/len];
    const st=(p,u)=>[u/3.2,(p[1]-base)/3.2];
    if(c[1]>C[1]+1e-6)builder.addTri('plasterClean',A,C,c,st(A,0),st(C,len),st(c,len),n,paint);
    if(a[1]>A[1]+1e-6)builder.addTri('plasterClean',A,c,a,st(A,0),st(c,len),st(a,0),n,paint);
  }
  detail(b,builder,base);
  return true;
}
