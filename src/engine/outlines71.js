// v71: plans that miss a part of the house, carry a part that does not
// exist or lie beside it. Every plan of the town was compared with the roof
// seen by the state airborne scan (DMP 1.0 / DMR 5.0, ÚGKK SR, CC BY 4.0,
// flown 2019-2020) and looked at on the 2024 orthophoto (GKÚ Bratislava,
// NLC). Every entry of outlines71.json was derived for that one building.
//   p, f   the new plan and its wall flags. Walls that stay keep their
//          number (keep), so that everything measured on them (openings,
//          paint, gates) follows; unused numbers are corners of no length
//   o      first corner and number of corners of the plan it replaces
//   d      the plan was only moved, by [dx, dz] metres
//   en     wall with the entrance where the former one is gone
//   r      the roof over the new plan: planes of the scan, in the format of
//          roof-fixes67b.json (keep: the measured wall head stays)
//   lidar  area in m2 on the wrong side of the outline: was, now
// Regenerate with scripts/outlines71/.
import data from '../data/outlines71.json' with {type:'json'};

export const outlines71=data.plans;

// Everything keyed by the edge of the plan.
const edgeKeys=['gateCounts','surveyGates','photoGates','photoGateSpans','sectionPaint','sectionWindows','homeDoors'];
// Flags of earlier renderers that drew a roof over the old plan.
const oldRoofs=['roof46','cloudRoof90','airborneRoof','roofMesh44','roofMesh45','roofFix53','garageGable'];

// Just before useRoofFixes67(): heights, openings and the ground were read
// and guarded on the old plan and stay as they are.
let used=false;
export function useOutlines71(models){
  let n=0;
  for(const b of models){
    const e=data.plans[b.i];
    if(!e||b.outline71||b.partOf!=null||b.surveyWings||b.p?.length!==e.o[2])continue;
    if(Math.hypot(b.p[0][0]-e.o[0],b.p[0][1]-e.o[1])>.02)continue;
    b.outline71=e;
    b.p=e.p.map(q=>[...q]);
    b.f=[...e.f];
    delete b.ho;
    for(const key of oldRoofs)delete b[key];
    const stays=new Set(e.keep);
    for(const key of edgeKeys){
      const old=b[key];
      if(!old||typeof old!=='object')continue;
      const next={};
      for(const j of stays)if(old[j]!=null)next[j]=old[j];
      if(key==='sectionPaint'){
        const tones=Object.values(old),common=tones.sort((a,c)=>tones.filter(t=>t===c).length-tones.filter(t=>t===a).length)[0];
        b.p.forEach((_,j)=>{next[j]??=common;});
      }
      if(Object.keys(next).length)b[key]=next;else delete b[key];
    }
    if(e.en!=null){
      delete b.garageEntries;
      if(b.c==='garage')b.garageEntry=e.en;else b.houseEntry=e.en;
    }
    n++;
  }
  used||=n>0;
  return n;
}

// Plain bodies that stood in for a missing part of a house. What a new plan
// now covers is cut away, the rest of the body stays.
export function shellsLeft71(shells){
  if(!used)return shells;
  return shells.flatMap((s,j)=>{
    const e=data.shells[j];
    if(!e||Math.hypot(s.p[0][0]-e.o[0],s.p[0][1]-e.o[1])>.02)return [s];
    return e.b.map(q=>({...s,...q}));
  });
}

// Fences [x, z, x, z, ...] end at the wall of a house with a new plan.
export function fencesOutside71(fences){
  if(!used)return fences;
  const cells=new Map(),S=40,key=(i,j)=>i*4096+j;
  for(const e of Object.values(data.plans)){
    const xs=e.p.map(q=>q[0]),zs=e.p.map(q=>q[1]);
    for(let i=Math.floor(Math.min(...xs)/S);i<=Math.floor(Math.max(...xs)/S);i++)
      for(let j=Math.floor(Math.min(...zs)/S);j<=Math.floor(Math.max(...zs)/S);j++){
        const k=key(i,j);if(!cells.has(k))cells.set(k,new Set());cells.get(k).add(e.p);
      }
  }
  const inside=(p,x,z)=>{
    let hit=false;
    for(let a=0,c=p.length-1;a<p.length;c=a++){
      const [xa,za]=p[a],[xc,zc]=p[c];
      if((za>z)!==(zc>z)&&x<(xc-xa)*(z-za)/(zc-za)+xa)hit=!hit;
    }
    return hit;
  };
  return fences.flatMap(f=>{
    const [x,z,a,c]=f,near=new Set();
    for(let i=Math.floor(Math.min(x,a)/S);i<=Math.floor(Math.max(x,a)/S);i++)
      for(let j=Math.floor(Math.min(z,c)/S);j<=Math.floor(Math.max(z,c)/S);j++)
        for(const p of cells.get(key(i,j))??[])near.add(p);
    if(!near.size)return [f];
    const cuts=[0,1],dx=a-x,dz=c-z,len=Math.hypot(dx,dz);
    for(const p of near)for(let i=0;i<p.length;i++){
      const [px,pz]=p[i],[qx,qz]=p[(i+1)%p.length],ex=qx-px,ez=qz-pz,d=dx*ez-dz*ex;
      if(Math.abs(d)<1e-9)continue;
      const t=((px-x)*ez-(pz-z)*ex)/d,u=((px-x)*dz-(pz-z)*dx)/d;
      if(t>0&&t<1&&u>=0&&u<=1)cuts.push(t);
    }
    if(cuts.length===2&&![...near].some(p=>inside(p,x+dx/2,z+dz/2)))return [f];
    cuts.sort((m,n)=>m-n);
    const out=[];
    for(let i=1;i<cuts.length;i++){
      const s=cuts[i-1],t=cuts[i],m=(s+t)/2;
      if((t-s)*len<.3||[...near].some(p=>inside(p,x+dx*m,z+dz*m)))continue;
      out.push([x+dx*s,z+dz*s,x+dx*t,z+dz*t,...f.slice(4)]);
    }
    return out;
  });
}

// Points of the scan taken for trees that lie on a roof now drawn.
export const treeOnRoof71=(x,z)=>used&&data.trees.some(t=>t[0]===x&&t[1]===z);
