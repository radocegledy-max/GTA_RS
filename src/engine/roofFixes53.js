// Roofs measured building by building on the state airborne scan
// (DMP 1.0 / DMR 5.0, ÚGKK SR, CC BY 4.0) and the 2024 orthophoto
// (Ortofotomozaika SR, GKÚ Bratislava, NLC). Every entry of
// roof-fixes53.json belongs to one building and carries the numbers read
// on that building; nothing is applied by category.
//   q   parts of the roof; the roof is the highest of them at each spot
//     t   f flat, s single pitch, g gable, h hip, b barrel vault
//     o   a point on the ridge, a the unit direction of the ridge
//     y   ridge (flat: deck) above the street datum of the building
//     s   fall of the two sides in metres per metre
//     hip [fall of both ends, half length of the level ridge]
//     w   barrel: half width between the springing lines
//     cut vertical faces [nx,nz,d]: the part exists where n·(p-o)<=d
//   m   roofing, c its colour from the photo in thousandths of the albedo
//   lidar  n cells, fit and was: mean error in cm of the fitted and of
//          the former roof against the scan; eave and ridge above terrain
// Regenerate with scripts/roofs53/.
import data from '../data/roof-fixes53.json' with {type:'json'};
import earcut from 'earcut';
import {housePitch62,closeGables} from './houseSections.js';
import {eaves73} from './floors73.js';

const EPS=1e-7,STEEP=200;

// Planes [y, gx, gz, vertical] about o; a part is their lower envelope.
export function roofPlanes53(f){
  const out=[];
  if(f.t==='p')out.push(...f.pl); // v77: planes given one by one
  else if(f.t==='f')out.push([f.y,0,0]);
  else{
    const [ux,uz]=f.a,vx=-uz,vz=ux;
    if(f.t==='s')out.push([f.y,-f.s[0]*vx,-f.s[0]*vz]);
    else if(f.t==='b'){
      // Tangents of the parabola through both springing lines and the crown.
      const n=10,drop=f.s[0];
      for(let k=0;k<n;k++){
        const q=-1+(2*k+1)/n,g=-2*drop*q/f.w;
        out.push([f.y+drop*q*q,g*vx,g*vz]);
      }
    }else{
      out.push([f.y,-f.s[0]*vx,-f.s[0]*vz],[f.y,f.s[1]*vx,f.s[1]*vz]);
      if(f.t==='h'){
        const [c,half]=f.hip;
        out.push([f.y+c*half,-c*ux,-c*uz],[f.y+c*half,c*ux,c*uz]);
      }
    }
  }
  for(const [nx,nz,d] of f.cut??[])out.push([(f.top??f.y)+.02+STEEP*d,-STEEP*nx,-STEEP*nz,1]);
  return out;
}

const level=(p,x,z)=>p[0]+p[1]*x+p[2]*z;

// Keep the side of a ring where plane a lies below plane b.
function clip(ring,a,b){
  const d=([x,z])=>level(b,x,z)-level(a,x,z),out=[];
  for(let i=0;i<ring.length;i++){
    const p=ring[i],q=ring[(i+1)%ring.length],dp=d(p),dq=d(q);
    if(dp>=-EPS)out.push(p);
    if((dp>EPS&&dq<-EPS)||(dp<-EPS&&dq>EPS)){
      const t=dp/(dp-dq);
      out.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]);
    }
  }
  return out;
}

export function roofHeight53(parts,x,z){
  let top=-Infinity;
  for(const f of parts){
    let low=Infinity;
    for(const p of roofPlanes53(f))low=Math.min(low,level(p,x-f.o[0],z-f.o[1]));
    top=Math.max(top,low);
  }
  return top;
}

// Mesh {v:[x,z,y], t, steep} over the plan p; y above the street datum.
export function roofMesh53(parts,p){
  // All planes about the first corner of the plan.
  const [ox,oz]=p[0];
  const sets=parts.map(f=>roofPlanes53(f).map(([y,gx,gz,wall])=>
    [y+gx*(ox-f.o[0])+gz*(oz-f.o[1]),gx,gz,wall]));
  const local=p.map(([x,z])=>[x-ox,z-oz]);
  const v=[],t=[],steep=[],index=new Map();
  const add=(x,z,y)=>{
    const key=Math.round(x*2e3)+','+Math.round(z*2e3)+','+Math.round(y*200);
    if(!index.has(key)){index.set(key,v.length);v.push([+(x+ox).toFixed(4),+(z+oz).toFixed(4),+y.toFixed(4)]);}
    return index.get(key);
  };
  const pick=new Array(sets.length).fill(0);
  const walk=(k,ring)=>{
    if(ring.length<3)return;
    if(k<sets.length){
      for(const [j,plane] of sets[k].entries()){
        let r=ring;
        for(const [i,other] of sets[k].entries())if(i!==j&&r.length>=3)r=clip(r,plane,other);
        pick[k]=j;walk(k+1,r);
      }
      return;
    }
    for(let a=0;a<sets.length;a++){
      const plane=sets[a][pick[a]];
      let r=ring;
      for(let b=0;b<sets.length;b++)if(b!==a&&r.length>=3){
        const other=sets[b][pick[b]];
        // v77: a plane two parts share is drawn once
        r=b<a&&other.every((v,k)=>v===plane[k])?[]:clip(r,other,plane);
      }
      if(r.length<3)continue;
      const ids=r.map(([x,z])=>add(x,z,level(plane,x,z)));
      const cut=earcut(r.flat());
      for(let i=0;i<cut.length;i+=3){
        const tri=[ids[cut[i]],ids[cut[i+1]],ids[cut[i+2]]];
        if(new Set(tri).size===3){t.push(tri);steep.push(plane[3]?1:0);}
      }
    }
  };
  walk(0,local);
  return {v,t,steep};
}

const flat=f=>f.q.length===1&&f.q[0].t==='f';

// One entry on one body (a building or a part of one with its own ring).
export function applyRoofFix53(b,f){
  if(f.m){
    b.r=b.originalRoof=f.m;
    if(f.c)b.photoRoof=f.c.map(v=>v/1000);
    delete b.roofFinish44;delete b.hallFinish53;
  }
  if(!f.q)return;
  b.roofFix53=f;
  b.calibrated=false;
  for(const key of ['garageSlope','westRise','aerialShift'])delete b[key];
  if(flat(f)){
    b.h=f.q[0].y;b.rf={m:'flat'};
    b.estimate={source:'aerial',h:b.h};
    delete b.rise;delete b.surveyRidge;delete b.sectionEave;delete b.roofMesh53;
    return;
  }
  const mesh=roofMesh53(f.q,b.p);
  // Walls end at the lowest point of the roof; gables close the rest.
  const low=+Math.min(...mesh.v.map(q=>q[2])).toFixed(3);
  const top=Math.max(...mesh.v.map(q=>q[2]));
  b.h=low;
  b.estimate={source:'aerial',h:low};
  b.rf={m:'hip',e:b.p};
  b.roofMesh53=mesh;
  b.sectionEave=low;
  b.surveyRidge=top;
  b.rise=top-low;
}

export function useRoofFixes53(models){
  let count=0;
  for(const b of models){
    const f=data.roofs[b.i];
    if(!f||b.aerial||b.surveyWings||b.partOf!=null||!b.p||b.p.length<3)continue;
    count++;
    applyRoofFix53(b,f);
  }
  return count;
}

export function renderRoof53(b,yTop,builder,key,rgb,walls,ironPool,wallRgb){
  const mesh=b.roofMesh53;
  if(!mesh)return false;
  const vertices=mesh.v.map(([x,z,y])=>[x,yTop+y-b.h,z]);
  for(const [n,[a,d,c]] of mesh.t.entries()){
    if(!mesh.steep[n]){housePitch62(builder,key,rgb,vertices[a],vertices[d],vertices[c]);continue;}
    // The face between two roof levels belongs to the wall.
    const p=vertices[a],q=vertices[d],r=vertices[c];
    const uv=s=>[(s[0]+s[2])/4.2,s[1]/4.2];
    builder.addTri('plasterClean',p,q,r,uv(p),uv(q),uv(r),[0,1,0],wallRgb,true);
  }
  const eaves=eaves73(b,yTop,vertices,walls,(p,q,r)=>housePitch62(builder,key,rgb,p,q,r),builder);
  closeGables(b,yTop,builder,vertices,walls,ironPool,eaves);
  return true;
}

export const roofFixes53=data.roofs;
