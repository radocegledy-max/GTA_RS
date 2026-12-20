import {is4450,roof4450} from './sobotka4450.js';
import {is4852,roof4852} from './sobotka4852.js';
// Orthophoto GKÚ/NLC HRES 2024. The fold lines and sheet colour changes
// are visible in plan. Eaves and rises below use SRF1 sections from the
// Čerenčany and Tesco surveys. Anchor the lower trace to local ground.
// The return leg through the depot drifts upward by about six metres.
// Registry heights remain independent values for comparison in the audit.
const halls = {
  6082: {ends:[5,2], h:6.9, rise:1.36}, // west end is splayed at the yard
  6092: {ends:[0,2], h:6.2, rise:1.98},
  6130: {ends:[0,2], h:7.1, rise:2.4},
  6211: {ends:[1,3], h:4.9, rise:1.65},
  6258: {ends:[2,0], h:5.1, rise:3.3},
  6364: {ends:[0,2], h:8.1, rise:3.65, floors:3},
  6375: {ends:[3,1], h:4.9, rise:2.95},
  6219: {ends:[1,3], h:7.1, rise:.86, floors:2}, // way 109537865, two floors, mixed roof sheets
};
export function prepareSobotkaWorks(models,survey){
  const annex=models.find(b=>b.i===6191);
  for(const b of models) {
    if(!b.west)continue;
    if(b.i===6392){
      b.c='house';
      b.rf={m:'hip',e:b.p}; b.r='roofTerra';
      const top=(survey[b.i]?.h??10)-(b.yg-b.y0);
      b.rise=2.7;
      b.h=top-b.rise;
    }
    const plan=halls[b.i];
    if(!plan && b.i!==6120)continue;
    b.sobotkaWork=true;
    b.c=b.i===6219||b.i===6258?'office':'industrial';
    b.x=b.i===6219?'#b49782':b.i===6258?'#ddd8cd':'#d0d3d5';
    // No repeated residential doors on loading-bay elevations.
    delete b.homeDoors;
    delete b.houseEntry;
    if(b.i===6120){
      // Low continuation of OSM 606012265 on parcel 2842/9.
      b.rf={m:'flat'};
      b.h=annex ? annex.yg+annex.h-b.yg : 4.35;
      continue;
    }
    b.rf={m:'hip',e:b.p};
    b.rise=plan.rise;
    if(plan.h){
      b.h=plan.h;
      b.estimate={source:'scan',h:b.h};
      b.surveyRidge=b.h+b.rise;
      b.calibrated=false;
    }else if(!b.estimate && !b.calibrated) b.h=4.4;
    if(is4852(b)||is4450(b)){
      if(is4852(b))b.x='#784e55';
      b.r='roofStanding85';
      b.roofFinish44={key:b.r,rgb:[1,1,1]};
    }
    b.l=plan.floors||1;
    b.houseEntry=[b.i===6082?5:b.i===6219?0:2];
  }
}

const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
function gable(builder,a,c,tip,color){
  const dx=c[0]-a[0],dz=c[2]-a[2],len=Math.hypot(dx,dz);
  builder.addTri('plasterClean',a,c,tip,[0,0],[len/6,0],[len/12,(tip[1]-a[1])/6],[-dz/len,0,dx/len],color);
}
function face(builder,key,a,b,c,d,rgb){
  const l=Math.hypot(a[0]-b[0],a[2]-b[2])/4;
  const w=Math.hypot(d[0]-a[0],d[1]-a[1],d[2]-a[2])/4;
  builder.addTri(key,a,b,c,[0,0],[l,0],[l,w],[0,1,0],rgb,true);
  builder.addTri(key,a,c,d,[0,0],[l,w],[0,w],[0,1,0],rgb,true);
}

export function renderSobotkaWorks(b,builder,top,key,rgb,color){
  if(!b.sobotkaWork || !halls[b.i])return false;
  const [i,j]=halls[b.i].ends;
  const p=b.p.map(([x,z])=>[x,top,z]);
  if(is4450(b))return roof4450(b,builder,p,key,face,gable);
  const a=p[i],c=p[(i+1)%p.length];
  const r=lerp(a,c,.5);r[1]+=b.rise;
  const s=lerp(p[j],p[(j+1)%p.length],.5);s[1]+=b.rise;
  // The office's gable and its upper windows are one continuous mesh.
  if(b.i!==6258)gable(builder,a,c,r,color);
  if(b.i===6082){
    // Two long sides end on a bevelled gable. Close the notch without
    // drawing an eave across the turn between corners 2 and 3.
    const tip2=[p[2][0],s[1],p[2][2]],tip3=[p[3][0],s[1],p[3][2]];
    gable(builder,p[1],p[2],tip2,color);
    gable(builder,p[3],p[4],tip3,color);
    const dx=p[3][0]-p[2][0],dz=p[3][2]-p[2][2],len=Math.hypot(dx,dz);
    builder.addQuad('plasterClean',p[2],p[3],tip3,tip2,[0,0],[1,0],[1,1],[0,1],[-dz/len,0,dx/len],color);
    face(builder,key,c,p[1],tip2,r,rgb);
    face(builder,key,p[4],a,r,tip3,rgb);
    builder.addTri(key,r,tip2,tip3,[0,0],[8,0],[8,.18],[0,1,0],rgb,true);
    return true;
  }
  gable(builder,p[j],p[(j+1)%p.length],s,color);
  if(is4852(b)&&b.r==='roofStanding85'){
    roof4852(builder,key,p,r,s,face);
    return true;
  }
  const planes=[[c,p[j],s,r],[p[(j+1)%p.length],a,r,s]];
  for(const [idx,[u,v,w,x]] of planes.entries()){
    if(b.i!==6219){face(builder,key,u,v,w,x,rgb);continue;}
    // HRES sheet boundaries along the eaves. The two sides have different repairs.
    const cuts=idx?[0,.22,.38,.43,.48,.68,.71,1]:[0,.045,.30,.34,.51,.60,.92,.95,1];
    for(let k=1;k<cuts.length;k++){
      const left=cuts[k-1],right=cuts[k],light=idx?k%2===0:k%2===1;
      face(builder,light?'roofFlatWhite':key,lerp(u,v,left),lerp(u,v,right),
        lerp(x,w,right),lerp(x,w,left),light?[.95,1,1.04]:[.78,.53,.42]);
    }
  }
  return true;
}

// Subdivide the three visible hardstandings so each follows the sloped
// ground. Their extents in the orthophoto are approximate. Leave grass
// between the office entrance strip and its side boundaries.
export function westYard(b,builder,dem){
  const site=b.i===6082?[4,-.08,36.03,9.3]:
    b.i===6258?[2,.1,13.2,5.5]:b.i===6219?[0,4.52,6.6,6.8]:null;
  if(!site)return;
  const [edge,l,r,D]=site;
  const [x,z]=b.p[edge],[a,c]=b.p[edge+1];
  const L=Math.hypot(a-x,c-z),tx=(a-x)/L,tz=(c-z)/L;
  const at=(u,d)=>{
    const px=x+tx*u-tz*d,pz=z+tz*u+tx*d;
    return [px,dem.heightAt(px,pz)+.093,pz];
  };
  const key=b.i===6219?'sidewalk':'roadPlain';
  const up=[0,1,0];
  const dx=Math.ceil((r-l)/1.5),dz=Math.ceil(D/1.5);
  for(let i=0;i<dx;i++)for(let j=0;j<dz;j++){
    const u=l+(r-l)*i/dx,v=l+(r-l)*(i+1)/dx,y=D*j/dz,w=D*(j+1)/dz;
    const ring=[at(u,y),at(u,w),at(v,w),at(v,y)];
    builder.addQuad(key,...ring,...ring.map(([a,,c])=>[a/3,c/3]),up);
  }
}
