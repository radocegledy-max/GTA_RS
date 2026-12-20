import {Color,Vector3} from 'three';

// Rimava, beside #2312. C 1670/13 is a separate BU trade structure,
// Building.1063313. The light strip on the GKÚ/NLC orthophoto matches
// a curved open cover in SRF1. No sign or enclosed shopfront resolved.
const id=6540,ref='E1460BF2-FBB9-48AC-BBF0-974CB7BACA67';
const ring=[[-583.0329,158.6349],[-573.9989,164.7253],
  [-571.7453,161.2724],[-580.6212,155.152]];
// Fraction across BU from back to street, height above the pavement.
// The upper surface between visible sections is interpolated, not a
// measured interior. Local pavement lies 1.74 m below the scan datum.
const section=[[0,2.96],[.18,3.35],[.36,3.54],[.5,3.58],[.62,3.52],
  [.72,3.41],[.79,3.28],[.85,3.09],[.90,2.88],[.94,2.62],[.98,2.28],[1,1.98]];
const rise=3.58,thickness=.075;
const mix=(a,b,t)=>a.map((x,j)=>x+(b[j]-x)*t);
const paint=s=>new Color(s).toArray();
const cover=paint('#9bc4c8'),lining=paint('#78989e'),frame=paint('#545e63');
export function addRimavaCanopy(models,raw,dem){
  if(raw.length<id || raw[id] && raw[id].zbgis!==ref ||
     models.some(b=>b.i===id||b.zbgis===ref))return;
  const p=ring.map(q=>q.slice()),g=p.map(q=>dem.heightAt(...q));
  const y0=Math.min(...g),grade=[g[3]+.14,g[2]+.14],h=grade[0]-y0+rise;
  raw[id]={p,t:'canopy',n:'',h:3,zbgis:ref};
  models.push({i:id,p,c:'canopy',h,yg:y0,y0,f:[0,0,2,0],zbgis:ref,
    rf:{m:'shed'},r:'roofSoffit',w:'plasterClean',x:'#9bc4c8',l:0,
    estimate:{source:'scan',h},rimavaCanopy:grade,
    canopyDepth:grade[0]-grade[1]+rise-1.98+thickness});
}

export function drawRimavaCanopy(b,builder,grid){
  const [a,c,d,e]=b.p,[west,east]=b.rimavaCanopy;
  const lift=b.y0+b.h-west-rise;
  const at=(f,t,h)=>{
    const [x,z]=mix(mix(a,e,t),mix(c,d,t),f);
    return [x,west+f*(east-west)+h+lift,z];
  };
  function face(A,B,C,D,color,key='plasterClean'){
    const a=new Vector3(...A),r=new Vector3(...B).sub(a),s=new Vector3(...C).sub(a);
    const n=r.cross(s).normalize().toArray();
    builder.addQuad(key,A,B,C,D,[0,0],[1,0],[1,1],[0,1],n,color);
  }
  for(let i=1;i<section.length;i++){
    const [s,h]=section[i-1],[t,y]=section[i];
    const A=at(0,s,h),B=at(1,s,h),C=at(1,t,y),D=at(0,t,y);
    const P=at(0,s,h-thickness),Q=at(1,s,h-thickness);
    const R=at(1,t,y-thickness),S=at(0,t,y-thickness);
    face(A,B,C,D,cover,'roofSoffit');face(S,R,Q,P,lining,'roofSoffit');
    face(P,A,D,S,frame);face(B,Q,R,C,frame);
    if(i===1)face(P,Q,B,A,frame);
    if(i===section.length-1)face(D,C,R,S,frame);
    grid.addCeiling?.([P,Q,R,S].map(([x,,z])=>[x,z]),Math.min(P[1],Q[1],R[1],S[1]));
  }
  // The three pairs are tied to the sparse vertical returns. Leave
  // the space inside open instead of generating full perimeter walls.
  const length=Math.hypot(c[0]-a[0],c[1]-a[1]);
  for(const [u,t] of [[1.50,.018],[5.82,.018],[10.67,.018],[1.60,.982],[6,.982],[10.69,.982]]){
    const f=u/length,half=.058/length,r=.014;
    const points=[[f-half,t-r],[f+half,t-r],[f+half,t+r],[f-half,t+r]];
    const top=points.map(([s,v])=>{
      const i=section.findIndex(([x])=>x>=v);
      const [x,y]=section[i-1],[u,h]=section[i];
      return at(s,v,y+(h-y)*(v-x)/(u-x)-thickness*.5);
    });
    const low=top.map(([x,,z])=>[x,b.y0-1,z]);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      face(low[i],low[j],top[j],top[i],frame);
    }
    grid.addPolygon(low.map(([x,,z])=>[x,z]));
  }
}
