// Structures missing from the cadastral and OSM plans but present in both
// the state airborne scan (DMP 1.0 / DMR 5.0, ÚGKK SR, CC BY 4.0) and the
// 2024 orthophoto (GKÚ, NLC): sheds, annexes, halls, steel silos and the
// two photovoltaic fields. Regenerate with scripts/aerial/.
// Outline, height and roof planes are measured, the roof colour comes from
// the photo. Walls stay plain: no source shows their doors or windows.
import data from '../data/aerial-structures.json' with {type:'json'};
import {Color} from 'three';
import {shellsLeft71} from './outlines71.js';

const wallRgb=new Color('#c9c3b6').toArray();
const steel=new Color('#8f979c').toArray(),steelCap=new Color('#59636d').toArray();
const pvBlue=new Color('#1d3350').toArray(),pvLine=new Color('#aab4bd').toArray(),pvBack=new Color('#7d8286').toArray();

function tinted(mats,key){
  const name='rs_'+key;
  if(!mats[name]&&mats[key]?.isMaterial){mats[name]=mats[key].clone();mats[name].vertexColors=true;}
  return mats[name]?name:key;
}

function shell(b,builder,dem,mats,grid,triangulate){
  const [low,mean]=b.y,base=mean+.14,key=tinted(mats,b.r),rgb=b.c.map(v=>v/1000);
  let v,t;
  if(b.v){v=b.v.map(([x,z,h])=>[x,base+h,z]);t=b.t;}
  else{
    const cap=triangulate(b.p);v=cap.allPts.map(([x,z])=>[x,base+b.h+.08,z]);t=[];
    for(let i=0;i<cap.indices.length;i+=3)t.push([cap.indices[i],cap.indices[i+1],cap.indices[i+2]]);
  }
  const edges=new Map();
  for(const q of t){
    const [a,c,d]=q.map(i=>v[i]);
    builder.addTri(key,a,c,d,[a[0]/3.6,a[2]/3.6],[c[0]/3.6,c[2]/3.6],[d[0]/3.6,d[2]/3.6],[0,1,0],rgb,true);
    for(let i=0;i<3;i++){
      const m=q[i],n=q[(i+1)%3],id=m<n?m+'_'+n:n+'_'+m;
      if(edges.has(id))edges.set(id,null);else edges.set(id,[m,n,q[(i+2)%3]]);
    }
  }
  const y=low-.5;
  for(const e of edges.values()){
    if(!e)continue;
    const [a,c,o]=e.map(i=>v[i]),l=Math.hypot(c[0]-a[0],c[2]-a[2]);
    if(l<.02)continue;
    let nx=-(c[2]-a[2])/l,nz=(c[0]-a[0])/l;
    if(nx*(o[0]-a[0])+nz*(o[2]-a[2])>0){nx=-nx;nz=-nz;}
    builder.addQuad('plasterClean',[a[0],y,a[2]],[c[0],y,c[2]],c,a,
      [0,y/4],[l/4,y/4],[l/4,c[1]/4],[0,a[1]/4],[nx,0,nz],wallRgb);
  }
  grid?.addPolygon(b.p);
}

function silo([x,z,r,eave,top,ground,cap],builder,grid){
  const roof=cap?new Color(cap).toArray():steelCap;
  const n=20,at=i=>[x+Math.cos(i/n*Math.PI*2)*r,z+Math.sin(i/n*Math.PI*2)*r],y0=ground-.4,y1=ground+eave,y2=ground+top;
  for(let i=0;i<n;i++){
    const a=at(i),c=at(i+1),m=(i+.5)/n*Math.PI*2,out=[Math.cos(m),0,Math.sin(m)];
    builder.addQuad('plasterClean',[a[0],y0,a[1]],[c[0],y0,c[1]],[c[0],y1,c[1]],[a[0],y1,a[1]],[0,0],[.3,0],[.3,eave/4],[0,eave/4],out,steel);
    builder.addTri('plasterClean',[a[0],y1,a[1]],[c[0],y1,c[1]],[x,y2,z],[0,0],[.3,0],[.15,1],[0,1,0],roof,true);
  }
  grid?.addPolygon(Array.from({length:8},(_,i)=>[x+Math.cos(i/8*Math.PI*2)*r,z+Math.sin(i/8*Math.PI*2)*r]));
}

// Conveyor galleries between the elevator towers. Axis, width and roof are
// scanned; the underside is taken 3 m below the roof (not visible from above).
function gallery([x,z,a,c,w,top,low],builder){
  const l=Math.hypot(a-x,c-z),nx=-(c-z)/l*w/2,nz=(a-x)/l*w/2,n=[nx/w*2,0,nz/w*2],m=n.map(v=>-v);
  const p=(q,s,y)=>q?[a+nx*s,y,c+nz*s]:[x+nx*s,y,z+nz*s],uv=[[0,0],[l/4,0],[l/4,.75],[0,.75]];
  builder.addQuad('plasterClean',p(0,1,low),p(1,1,low),p(1,1,top),p(0,1,top),...uv,n,wallRgb);
  builder.addQuad('plasterClean',p(1,-1,low),p(0,-1,low),p(0,-1,top),p(1,-1,top),...uv,m,wallRgb);
  builder.addQuad('plasterClean',p(0,-1,top),p(0,1,top),p(1,1,top),p(1,-1,top),...uv,[0,1,0],steelCap);
  builder.addQuad('plasterClean',p(0,1,low),p(0,-1,low),p(1,-1,low),p(1,1,low),...uv,[0,-1,0],wallRgb);
  for(const q of [0,1])builder.addQuad('plasterClean',p(q,-1,low),p(q,1,low),p(q,1,top),p(q,-1,top),...uv,q?[(a-x)/l,0,(c-z)/l]:[(x-a)/l,0,(z-c)/l],wallRgb);
}

// A table: high edge a-b, low edge d-c. Module joints follow the photo:
// one metre along the row, four modules up the slope.
function table([a,b,c,d],builder,dem,grid){
  const v=[a,b,c,d].map(([x,z,y])=>[x,y,z]);
  const mix=(s,t,lift=0)=>v[0].map((_,k)=>(v[0][k]*(1-s)+v[1][k]*s)*(1-t)+(v[3][k]*(1-s)+v[2][k]*s)*t+(k===1?lift:0));
  const len=Math.hypot(b[0]-a[0],b[1]-a[1]),dep=Math.hypot(d[0]-a[0],d[1]-a[1]);
  const quad=(s0,s1,t0,t1,lift,n,rgb)=>builder.addQuad('plasterClean',mix(s0,t0,lift),mix(s1,t0,lift),mix(s1,t1,lift),mix(s0,t1,lift),[0,0],[1,0],[1,1],[0,1],n,rgb,true);
  quad(0,1,0,1,0,[0,1,0],pvBlue);
  quad(0,1,0,1,-.05,[0,-1,0],pvBack);
  const cols=Math.round(len/2),w=.03;
  for(let i=1;i<cols;i++)quad(i/cols-w/len,i/cols+w/len,0,1,.012,[0,1,0],pvLine);
  for(let j=1;j<4;j++)quad(0,1,j/4-w/dep,j/4+w/dep,.012,[0,1,0],pvLine);
  const posts=Math.max(2,Math.round(len/6)+1);
  for(let i=0;i<posts;i++)for(const t of [.2,.8]){
    const p=mix((i+.15)/(posts-.7),t),g=dem.heightAt(p[0],p[2])-.2,r=.05;
    for(const [ax,az,cx,cz,nx,nz] of [[-r,-r,r,-r,0,-1],[r,-r,r,r,1,0],[r,r,-r,r,0,1],[-r,r,-r,-r,-1,0]])
      builder.addQuad('plasterClean',[p[0]+ax,g,p[2]+az],[p[0]+cx,g,p[2]+cz],[p[0]+cx,p[1]-.05,p[2]+cz],[p[0]+ax,p[1]-.05,p[2]+az],[0,0],[1,0],[1,1],[0,1],[nx,0,nz],pvBack);
  }
  grid?.addPolygon([a,b,c,d].map(([x,z])=>[x,z]));
}

export function renderAerialStructures(builder,dem,mats,colliderGrid,triangulate){
  for(const b of shellsLeft71(data.shells))shell(b,builder,dem,mats,colliderGrid,triangulate);
  for(const s of data.silos)silo(s,builder,colliderGrid);
  for(const g of data.galleries)gallery(g,builder);
  for(const p of data.solar)table(p,builder,dem,colliderGrid);
}
