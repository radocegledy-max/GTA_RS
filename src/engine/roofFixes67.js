// v67: roofs of family houses read house by house on the state airborne
// scan (DMP 1.0 / DMR 5.0, ÚGKK SR, CC BY 4.0, flown 2019–2020) and coloured
// from the 2024 orthophoto (Ortofotomozaika SR, GKÚ Bratislava, NLC).
// Earlier rounds measured the heights of these houses but kept the form
// the inventory gave them (the stored 'mansard' ring with d = 2.0 or a hip
// over the longest edge). Continues roofFixes53.js: every entry of
// roof-fixes67.json belongs to one building and carries the numbers read
// on that building; nothing is applied by category.
//   q      parts of the roof as in roof-fixes53.json (gable, hip with a
//          free ridge length = half-hip, single pitch, flat, cut faces)
//   keep   the wall head stays where the ground survey put it (windows and
//          doors measured on the walls are kept); only the roof is replaced
//   drop   flags of an earlier renderer that drew the roof the scan contradicts
//   gw     openings that the earlier model had above the eave and that lie
//          in a gable of the measured roof: [edge, left, sill, right, head]
//   lost   number of such openings that are no longer drawn (no gable there)
//   b      bodies with their own wall head where a low annex shares the plan
//          (rings p, edges e and parts q as in roof-fixes58.json)
//   ch     chimneys the scan shows as a compact return above the roof:
//          [x, z, top above the datum, width, depth]
//   lidar  n cells; fit, was: mean error in cm of the new and of the former
//          roof against the scan; p90; eave and ridge above terrain; form;
//          shift of the plan against the scan [dx, dz] in metres
//   m, c   roofing and its colour from the photo (as in roof-fixes53.json)
// Regenerate with scripts/roofs67/ (fit67.py, select67.py).
import data from '../data/roof-fixes67.json' with {type:'json'};
import {applyRoofFix53,roofMesh53,roofHeight53} from './roofFixes53.js';
import {splitAerial} from './aerialBuildings.js';
import data2 from '../data/roof-fixes67b.json' with {type:'json'};

export const roofFixes67=data.roofs;
// v67b (roof-fixes67b.json): roofs the parts above cannot describe. The
// planes are the ones the scan shows (planes67b.py); the entry carries the
// finished mesh: v = x, z, height above the datum; t = triangles, the last
// n of them vertical faces between two roof levels; h = wall head (lowest
// point of the roof contour); up = lift onto a measured wall head (keep).
export const roofFixes67b=data2.roofs;

function applyMesh67(b,f){
  for(const key of f.drop??[])delete b[key];
  applyRoofFix53(b,{m:f.m,c:f.c});
  const v=[],t=[],steep=[],count=f.t.length/3,up=f.up??0;
  for(let i=0;i<f.v.length;i+=3)v.push([f.v[i],f.v[i+1],f.v[i+2]+up]);
  for(let i=0;i<count;i++){t.push([f.t[3*i],f.t[3*i+1],f.t[3*i+2]]);steep.push(i>=count-f.n?1:0);}
  const top=Math.max(...v.map(q=>q[2]));
  b.roofFix67=f;
  b.roofMesh53={v,t,steep};
  b.rf={m:'hip',e:b.p};
  b.surveyRidge=f.sr??top;
  if(!f.keep){
    b.calibrated=false;
    for(const key of ['garageSlope','westRise','aerialShift'])delete b[key];
    b.h=f.h;
    b.estimate={source:'aerial',h:f.h};
    b.sectionEave=f.h;
  }
  b.rise=top-b.h;
  onEdges(b);
}

export function useRoofFixes67(models){
  let count=0;
  for(const b of models){
    const g=b.outline71?b.outline71.r:data2.roofs[b.i];
    if(g&&!b.aerial&&!b.surveyWings&&b.partOf==null&&b.p?.length>=3){applyMesh67(b,g);count++;continue;}
    const f=b.outline71?null:data.roofs[b.i];
    if(!f||b.aerial||b.surveyWings||b.partOf!=null||!b.p||b.p.length<3)continue;
    count++;
    b.roofFix67=f;
    for(const key of f.drop??[])delete b[key];
    if(f.b){
      const bodies=f.b.map(q=>({p:q.p,e:q.e,h:q.q[0].y}));
      splitAerial(b,bodies,(part,q)=>{
        applyRoofFix53(part,{q:f.b[bodies.indexOf(q)].q,m:f.m,c:f.c});
        part.roofFix67=f;
        onEdges(part);
      });
      const main=b.surveyWings.reduce((a,p)=>p.h>a.h?p:a);
      const top=Math.max(...b.surveyWings.map(p=>p.surveyRidge??p.h));
      Object.assign(b,{h:main.h,surveyRidge:top,rise:Math.max(0,top-main.h),rf:main.rf,
        estimate:{source:'aerial',h:main.h}});
      continue;
    }
    if(!f.q||!f.keep){applyRoofFix53(b,f);onEdges(b);continue;}
    // Roof only: the measured wall head, its openings and paint stay.
    applyRoofFix53(b,{m:f.m,c:f.c});
    const mesh=roofMesh53(f.q,b.p),top=Math.max(...mesh.v.map(q=>q[2]));
    b.roofMesh53=mesh;
    b.rf={m:'hip',e:b.p};
    b.surveyRidge=top;
    b.rise=top-b.h;
    onEdges(b);
  }
  // The same holds for the houses of the earlier rounds, whose gables
  // stopped at the eave line wherever the rounding moved the ridge end.
  for(const b of models)if(b.c==='house'&&b.roofMesh53&&!b.roofFix67)onEdges(b);
  return count;
}

// closeGables() takes the roof contour from the vertices that lie on a plan
// edge to within 0.02 mm, while the mesh is rounded to 0.1 mm. Vertices
// are put back on the edge they belong to so that every gable is walled up.
function onEdges(b){
  const mesh=b.roofMesh53;
  if(!mesh)return;
  for(const v of mesh.v){
    for(let i=0;i<b.p.length;i++){
      const [x,z]=b.p[i],[a,c]=b.p[(i+1)%b.p.length],len=Math.hypot(a-x,c-z);
      if(len<.01)continue;
      const tx=(a-x)/len,tz=(c-z)/len,dx=v[0]-x,dz=v[1]-z,t=dx*tx+dz*tz,off=dx*tz-dz*tx;
      if(Math.abs(off)>2e-4||Math.abs(off)<1e-9||t<-2e-4||t>len+2e-4)continue;
      const u=Math.max(0,Math.min(len,t));
      v[0]=x+tx*u;v[1]=z+tz*u;
      break;
    }
  }
}

const brick=[.42,.33,.29];
// Chimneys, and openings of the earlier model that lie in a gable of the
// measured roof. Both stand on the datum of the building.
export function renderRoof67(b,yTop,builder,walls=null){
  const f=b.roofFix67;
  if(!f||!b.roofMesh53)return;
  const base=yTop-b.h,n=b.p.length;
  for(const [x,z,t,w,d] of f.ch??[]){
    // A part of a divided building draws the chimneys above its own ring.
    if(b.partOf!=null&&!within(b.p,x,z))continue;
    const y0=base+roofAt67(f,x,z)-.35,y1=base+t,u=w/2,v=d/2;
    const c=[[x-u,z-v],[x+u,z-v],[x+u,z+v],[x-u,z+v]];
    for(let k=0;k<4;k++){
      const [a,e]=c[k],[g,h]=c[(k+1)%4];
      const len=Math.hypot(a-g,e-h);
      builder.addQuad('plasterClean',[g,y0,h],[a,y0,e],[a,y1,e],[g,y1,h],[0,0],[.3,0],[.3,.5],[0,.5],
        [-(e-h)/len,0,(a-g)/len],brick);
    }
    builder.addQuad('anthraciteMetal',[x-u,y1,z-v],[x-u,y1,z+v],[x+u,y1,z+v],[x+u,y1,z-v],[0,0],[1,0],[1,1],[0,1],[0,1,0]);
  }
  // wt: paint of the wall under a kept wall head, by plan edge; the strip
  // between the wall head and the roof takes it (drawn 12 mm proud of the
  // plain one that closeGables() puts there). Houses with a plan of v71
  // take the paint each wall was drawn with.
  for(const [j,hex] of Object.entries(b.wallTint71??f.wt??{})){
    if(walls?.[j]?.parts73)continue; // v73: this wall itself runs up to the roof
    const [x,z]=b.p[+j],[a,c]=b.p[(+j+1)%n],len=Math.hypot(a-x,c-z),tx=(a-x)/len,tz=(c-z)/len;
    const rgb=Array.isArray(hex)?hex:[0,2,4].map(k=>(parseInt(hex.slice(k,k+2),16)/255)**2.2),cuts=[];
    for(const [px,pz,py] of b.roofMesh53.v){
      const dx=px-x,dz=pz-z,t=dx*tx+dz*tz;
      if(Math.abs(dx*tz-dz*tx)<2e-5&&t>=-2e-5&&t<=len+2e-5)cuts.push([t,base+py]);
    }
    cuts.sort((p,q)=>p[0]-q[0]);
    const at=(t,y)=>[x+tx*t-tz*.012,y,z+tz*t+tx*.012];
    for(let k=1;k<cuts.length;k++){
      const [l,p]=cuts[k-1],[r,q]=cuts[k];
      if(r-l<1e-5||Math.max(p,q)<=yTop)continue;
      builder.addQuad('plasterClean',at(l,yTop),at(r,yTop),at(r,q),at(l,p),[l/4.2,0],[r/4.2,0],[r/4.2,(q-yTop)/4.2],[l/4.2,(p-yTop)/4.2],[-tz,0,tx],rgb);
    }
  }
  for(const [i,l,s,r,t] of f.gw??[]){
    const [x,z]=b.p[i],[a,c]=b.p[(i+1)%n],len=Math.hypot(a-x,c-z),tx=(a-x)/len,tz=(c-z)/len;
    const out=[-tz,0,tx];
    const p=(u,y,d)=>[x+tx*u+out[0]*d,base+y,z+tz*u+out[2]*d];
    const face=(key,u,v,y,w,d)=>builder.addQuad(key,p(u,y,d),p(v,y,d),p(v,w,d),p(u,w,d),[0,0],[1,0],[1,1],[0,1],out);
    face('winGlassModern',l,r,s,t,.03);
    for(const [u,v,y,w] of [[l-.07,l,s-.05,t+.07],[r,r+.07,s-.05,t+.07],[l,r,t,t+.07],[l-.08,r+.08,s-.07,s],
      [(l+r)/2-.03,(l+r)/2+.03,s,t]])face('trimWhite',u,v,y,w,.045);
  }
}

// Height of the roof of an entry above the datum; a divided building has
// the roof of the body the point lies in.
export function roofAt67(f,x,z){
  if(f.v){
    for(let i=0;i<f.t.length-3*f.n;i+=3){
      const [a,c,e]=[f.t[i],f.t[i+1],f.t[i+2]].map(k=>[f.v[3*k],f.v[3*k+1],f.v[3*k+2]]);
      const d=(c[0]-a[0])*(e[1]-a[1])-(e[0]-a[0])*(c[1]-a[1]);
      if(Math.abs(d)<1e-12)continue;
      const u=((x-a[0])*(e[1]-a[1])-(e[0]-a[0])*(z-a[1]))/d,w=((c[0]-a[0])*(z-a[1])-(x-a[0])*(c[1]-a[1]))/d;
      if(u>=-1e-9&&w>=-1e-9&&u+w<=1+1e-9)return a[2]+u*(c[2]-a[2])+w*(e[2]-a[2])+(f.up??0);
    }
    return NaN;
  }
  if(!f.b)return roofHeight53(f.q,x,z);
  const body=f.b.find(q=>within(q.p,x,z))??f.b[0];
  return roofHeight53(body.q,x,z);
}

function within(p,x,z){
  let inside=false;
  for(let i=0,j=p.length-1;i<p.length;j=i++){
    const [a,c]=p[i],[d,e]=p[j];
    if((c>z)!==(e>z)&&x<(d-a)*(z-c)/(e-c)+a)inside=!inside;
  }
  return inside;
}
