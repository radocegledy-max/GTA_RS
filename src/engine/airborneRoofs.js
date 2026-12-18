import earcut from 'earcut';
import roofs from '../data/airborne-roofs.json' with {type:'json'};

export function prepareAirborneRoofs(models){
  for(const b of models){
    const fit=roofs[b.i];
    if(!fit || b.ho?.length || b.square || b.zbgis)continue;
    b.airborneRoof=fit;
    b.h=fit.eave;
    b.surveyRidge=fit.top;
    b.rise=+(fit.top-fit.eave).toFixed(2);
    b.calibrated=false;
    b.estimate={source:'scan',h:fit.eave};
    // The survey describes the slopes above the wall line, without the
    // old procedural hip or its setback deck. Retain the ortho roof tint.
    b.rf={m:'airborne'};
    if(b.i===2228)b.r='roofTerra';
  }
}

// Vertices are (x,z, signed distance to the ridge). Cut each plan
// triangle at the same crease and height stops as its neighbouring walls.
function intersect(p,q,u){
  const t=(u-p[2])/(q[2]-p[2]);
  return [p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1]),u];
}
function split(poly,u){
  const left=[],right=[];
  let p=poly.at(-1);
  for(const q of poly){
    if((p[2]-u)*(q[2]-u)<0){
      const cross=intersect(p,q,u);
      left.push(cross);right.push(cross);
    }
    if(q[2]<=u)left.push(q);
    if(q[2]>=u)right.push(q);
    p=q;
  }
  return [left,right];
}

export function renderAirborneRoof(b,builder,yTop,key,roofRgb,wallRgb){
  const {origin:[cx,cz],section:[theta,d,r,a,c],eave,top}=b.airborneRoof;
  const nx=Math.cos(theta),nz=Math.sin(theta);
  const pts=b.p.map(([x,z])=>[x,z,(x-cx)*nx+(z-cz)*nz-d]);
  const height=u=>Math.min(top,Math.max(eave+.035,r+u*(u<0?a:-c)));
  const world=([x,z,u])=>[x,yTop+(height(u)-eave),z];
  const cuts=[0];
  for(const limit of [eave+.035,top]){
    if(a && (limit-r)/a<0)cuts.push((limit-r)/a);
    if(c && (r-limit)/c>0)cuts.push((r-limit)/c);
  }
  cuts.sort((p,q)=>p-q);
  const indices=earcut(b.p.flat());
  function surface(poly){
    if(poly.length<3)return;
    const vertices=poly.map(world);
    const uv=poly.map(([x,z,u])=>[
      ((x-cx)*nz-(z-cz)*nx)/3.2,
      Math.sign(u)*Math.hypot(u,height(u)-height(0))/3.2
    ]);
    for(let i=2;i<poly.length;i++){
      const [p,q,t]=[vertices[0],vertices[i-1],vertices[i]];
      if(Math.abs((p[0]-q[0])*(t[2]-q[2])-(p[2]-q[2])*(t[0]-q[0]))<1e-8)continue;
      builder.addTri(key,p,q,t,uv[0],uv[i-1],uv[i],[0,1,0],roofRgb,true);
    }
  }
  for(let i=0;i<indices.length;i+=3){
    let poly=[pts[indices[i]],pts[indices[i+1]],pts[indices[i+2]]];
    for(const cut of cuts){
      if(!poly.length)break;
      const [part,next]=split(poly,cut);
      surface(part);
      poly=next;
    }
    surface(poly);
  }
  for(const [i,p] of pts.entries()){
    const q=pts[(i+1)%pts.length];
    const x=q[0]-p[0],z=q[1]-p[1],length=Math.hypot(x,z);
    if(!length)continue;
    const inner=cuts.filter(u=>(p[2]-u)*(q[2]-u)<0);
    if(p[2]>q[2])inner.reverse();
    const line=[p,...inner.map(u=>intersect(p,q,u)),q].map(world);
    for(let j=1;j<line.length;j++){
      const l=line[j-1],t=line[j];
      const start=Math.hypot(l[0]-p[0],l[2]-p[1])/4,end=Math.hypot(t[0]-p[0],t[2]-p[1])/4;
      if(end-start<1e-7)continue;
      builder.addQuad('plasterClean',[l[0],yTop,l[2]],[t[0],yTop,t[2]],t,l,
        [start,0],[end,0],[end,(t[1]-yTop)/4],[start,(l[1]-yTop)/4],
        [-z/length,0,x/length],wallRgb);
    }
  }
}
