// v77: plain roofs in place of roofs with steps that do not exist. Rounds
// 53, 67, 67b, 71 and 73 put a roof together from planes read one by one on
// the airborne scan. Two neighbouring planes seldom meet exactly on the line
// drawn between them, and a dormer, a stack or a branch became a plane of
// its own with cut faces around it: upright walls, half gables and boxes in
// the middle of a roof that the scan and the photographs show as a plain
// saddle or hip. Every entry of roofs77.json belongs to one building:
//   q      parts of the roof in the form of roof-fixes53.json. A cross wing
//          is cut off on the ridge of the main roof, below its slope, so
//          the slopes meet in valleys and no upright face is left; a cut
//          that stands free is a step the scan has as well. t:'p' is a group
//          of planes pl [height at o, slope x, slope z], the lowest counts
//   mesh   {v,t,n} instead of q: planes of the scan read anew, as in roof-fixes67b.json
//          (roofs that do step, with fewer false faces than before)
//   p0,np  first corner and number of corners of the plan it was fitted on
//   form   what the parts make together
//   was,now  median, 90th percentile and capped mean of the distance to the
//          scan in cm (0.5 m cells inside the plan, no trees), n cells
//   step   upright faces inside the plan in m2: before, now
//   h, kind, m, c  only where the building itself was wrong: wall head, class,
//          roofing and its colour (as in roof-fixes53.json)
//   src    why the roof was replaced and what it was checked on
// Wall heads, storeys, paint, roofing and stacks stay as they were.
// Regenerate with scripts/strechy77/. Scan: DMP 1.0 / DMR 5.0, ÚGKK SR,
// CC BY 4.0, flown 2019-2020.
import stored from '../data/roofs77.json' with {type:'json'};
import earcut from 'earcut';
import {roofMesh53} from './roofFixes53.js';
import {roofAt67} from './roofFixes67.js';
import {snap} from './floors73.js';

const data=()=>globalThis.__roofs77??stored;
export const roofs77=stored.roofs;

// Flags of earlier renderers that would draw their own roof.
export const dropped=['roof46','roofMesh44','roofMesh45','cloudRoof90','airborneRoof','garageGable','roofFix53','garageSlope','westRise','aerialShift','roof53','aerialRoof'];

// Just after useFloors73(). A building divided into bodies gets the one roof
// over all of them; each body keeps its own walls.
export function useRoofs77(models){
  let count=0;
  for(const b of models){
    const f=data().roofs[b.i];
    if(!f||b.partOf!=null||!b.p||b.p.length!==f.np)continue;
    if(Math.hypot(b.p[0][0]-f.p0[0],b.p[0][1]-f.p0[1])>.02)continue;
    count++;
    b.roof77=f;
    if(b.surveyWings)for(const part of b.surveyWings)cover(part,f);
    else cover(b,f);
    if(b.surveyWings&&b.surveyWings.every(q=>q.surveyRidge))b.surveyRidge=Math.max(...b.surveyWings.map(q=>q.surveyRidge));
  }
  return count;
}

// A finished mesh in the format of roof-fixes67b.json.
export function read({v,t,n}){
  const mesh={v:[],t:[],steep:[]};
  for(let i=0;i<v.length;i+=3)mesh.v.push([v[i],v[i+1],v[i+2]]);
  for(let i=0;i<t.length;i+=3){mesh.t.push([t[i],t[i+1],t[i+2]]);mesh.steep.push(i/3>=t.length/3-n?1:0);}
  return mesh;
}

// The clipping of roofFixes53.js leaves bridges across the inner corners of
// some plans; where the faces do not add up to the plan, it is roofed
// triangle by triangle.
export function over(q,p){
  const whole=roofMesh53(q,p),size=t=>Math.abs((t[1][0]-t[0][0])*(t[2][1]-t[0][1])-(t[2][0]-t[0][0])*(t[1][1]-t[0][1]))/2;
  const plan=Math.abs(p.reduce((s,[x,z],i)=>{const [a,c]=p[(i+1)%p.length];return s+(x-p[0][0])*(c-p[0][1])-(a-p[0][0])*(z-p[0][1]);},0))/2;
  const drawn=whole.t.reduce((s,t,k)=>whole.steep[k]?s:s+size(t.map(j=>whole.v[j])),0);
  if(Math.abs(drawn-plan)<Math.max(.05,plan*.002))return whole;
  const mesh={v:[],t:[],steep:[]},index=new Map(),cut=earcut(p.flat());
  for(let i=0;i<cut.length;i+=3){
    const part=roofMesh53(q,[p[cut[i]],p[cut[i+1]],p[cut[i+2]]]);
    const at=part.v.map(v=>{
      const key=v.map(c=>Math.round(c*1e3)).join();
      if(!index.has(key)){index.set(key,mesh.v.length);mesh.v.push(v);}
      return index.get(key);
    });
    part.t.forEach((t,k)=>{
      const r=t.map(j=>at[j]);
      if(new Set(r).size===3){mesh.t.push(r);mesh.steep.push(part.steep[k]);}
    });
  }
  return mesh;
}

export function cover(b,f){
  // Only buildings that were rebuilt or misread: wall head, class, roof colour.
  if(f.h!=null){
    if(b.sectionWindows)b.measuredEave47=f.h;
    b.calibrated=false;
    b.h=f.h;
    b.estimate={source:'aerial',h:f.h};
  }
  if(f.kind)b.c=f.kind;
  if(f.c){b.r=b.originalRoof=f.m;b.photoRoof=f.c.map(v=>v/1000);}
  const old=f.h==null&&(b.roofMesh53??b.aerialRoof),h=b.h,lowest=mesh=>Math.min(...mesh.v.map(q=>q[2]));
  // The wall head stays; a slope that would run below it ends level.
  const floor=old?Math.min(h,lowest(old)):h;
  let q=f.q,mesh=q?over(q,b.p):read(f.mesh);
  if(!q)for(const v of mesh.v)v[2]=Math.max(v[2],floor);
  else if(lowest(mesh)<floor-.005){
    q=[...q,{t:'f',o:q[0].o,y:floor}];
    mesh=over(q,b.p);
  }
  snap(b.p,mesh.v);
  // Openings are laid out by the marks of the earlier rounds: a building that
  // had a mesh keeps them all, only the mesh itself is another one.
  if(!b.roofMesh53||f.h!=null){
    for(const key of dropped)delete b[key];
    b.rf={m:'hip',e:b.p};
    b.sectionEave=h;
    b.surveyRidge=Math.max(...mesh.v.map(v=>v[2]));
    b.rise=b.surveyRidge-h;
  }
  b.roofMesh53=mesh;
  if(b.body73!=null)b.body73=h>lowest(mesh)+.02;
  const g=b.roofFix67;
  if(g){
    const {v,t,n,b:bodies,...rest}=g;
    const roof=q?{q}:f.mesh;
    b.roofFix67={...rest,...roof,
      ch:g.ch?.map(([x,z,y,w,d])=>[x,z,Math.max(y,(roofAt67(roof,x,z)||0)+.45),w,d]),
      gw:g.gw?.filter(o=>under(b,mesh,o))};
  }
  if(b.attic73)b.attic73=b.attic73.filter(o=>under(b,mesh,o));
}

// A window of a gable stays where the new gable still covers it.
export function under(b,mesh,[i,l,,r,top]){
  const [x,z]=b.p[i],[a,c]=b.p[(i+1)%b.p.length],len=Math.hypot(a-x,c-z),tx=(a-x)/len,tz=(c-z)/len,line=[];
  for(const [px,pz,y] of mesh.v){
    const dx=px-x,dz=pz-z,t=dx*tx+dz*tz;
    if(Math.abs(dx*tz-dz*tx)<2e-5&&t>=-2e-5&&t<=len+2e-5)line.push([t,y]);
  }
  line.sort((p,q)=>p[0]-q[0]);
  const at=u=>{
    for(let k=1;k<line.length;k++){
      const [s,p]=line[k-1],[e,q]=line[k];
      if(u>=s-1e-6&&u<=e+1e-6)return e-s<1e-6?Math.max(p,q):p+(q-p)*(u-s)/(e-s);
    }
    return -Infinity;
  };
  return [l,(l+r)/2,r].every(u=>at(u)>=top+.06);
}
