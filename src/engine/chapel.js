import {Color,Vector3} from 'three';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// ZBGIS INSPIRE Building.1394192, C 494/36, E 502. Retain the six
// official vertices separately from the visible walls and apse. The
// register gives 11 m; registered SRF1 tiles t_7_-8 and t_7_-9
// show the nave, tower and spire at different heights.
const id=6538,ref='5C645957-8C1E-4F7F-B3FF-50A4E4D510F1';
const footprint=[[579.2541,-639.0364],[581.1921,-634.4435],[586.3671,-636.6252],
  [588.4625,-637.5095],[586.5338,-642.113],[583.6782,-640.91]];
const eave=5.94,ridge=9.66,tip=15.48;

// In metres along and behind BU edge 0, the two long walls regress
// to u=-1.74-.02v and u=4.36-.02v. The front follows v=-.41+.02u.
// The curved return continues another 2.46 m beyond the shoulders.
function measuredPlan(){
  const [[x,z],[a,b]]=footprint;
  const angle=Math.atan2(b-z,a-x)-Math.atan(.02);
  const c=Math.cos(angle),s=Math.sin(angle);
  const at=(u,v)=>[x+c*u+s*v,z+s*u-c*v].map(n=>+n.toFixed(4));
  const curve=Array.from({length:13},(_,k)=>{
    const t=k*Math.PI/12;
    return at(1.31+2.6*Math.cos(t),7.8+2.46*Math.sin(t));
  });
  return [at(-1.74,-.41),at(4.36,-.41),at(4.36,7.8),...curve,at(-1.74,7.8)];
}

export function addChapel(models,raw,dem){
  if(raw.length<id || raw[id] && raw[id].zbgis!==ref ||
     models.some(b=>b.i===id || b.zbgis===ref))return;
  const p=measuredPlan(),buFootprint=footprint.map(q=>q.slice());
  // Keep the datum used to measure the scan independent of arc resolution.
  // At the approach the registered pavement is +.20 m relative to
  // that datum, versus -.47 m DEM +.14 m surface. Remove the .53 m
  // local residual, keeping heights relative to the same scan section.
  const yg=buFootprint.reduce((s,q)=>s+dem.heightAt(...q),0)/buFootprint.length-.53;
  const y0=Math.min(...p.map(q=>dem.heightAt(...q)));
  raw[id]={p,buFootprint,t:'church',h:11,n:'Kaplnka',zbgis:ref};
  models.push({i:id,p,buFootprint,c:'historic',f:p.map((_,j)=>j===0?2:0),
    h:eave,yg,y0,l:0,rf:{m:'hip',e:p},rise:ridge-eave,surveyRidge:tip,
    w:'plasterClean',r:'roofStanding85',x:'#d3d5d9',zbgis:ref,
    estimate:{source:'scan',h:eave},chapel:true});
}

const paint=s=>new Color(s).toArray();
const wall=paint('#d3d5d9'),trim=paint('#ecebe7'),base=paint('#63676c');
const shadow=paint('#413e42'),wood=paint('#634f4d'),dark=paint('#262629');
const metal=paint('#99a3ae'),light=paint('#d8d9cb');

// Keep outward winding on both stepped threshold and tower, including
// the right reveal and top face, for single-sided geometry exports.
function solid(f){
  return (l,r,s,t,d,e,rgb)=>{
    const {p,n,builder}=f;
    f.face(l,r,s,t,e,rgb);
    builder.addQuad('plasterClean',p(l,s,d),p(l,t,d),p(r,t,d),p(r,s,d),
      [0,0],[0,1],[1,1],[1,0],n.map(v=>-v),rgb);
    f.side(l,s,t,d,e,-1,rgb);f.side(r,s,t,e,d,1,rgb);
    f.slab(l,r,s,d,e,[0,-1,0],rgb);f.slab(l,r,t,e,d,[0,1,0],rgb);
  };
}

// The lower portal, projecting jambs, transom and the dark rounded
// inset above them are resolved. Omit unconfirmed lettering, panes,
// side openings, ornaments and the sparse returns past the spire.
function portal(f,k,tri,grid,y){
  const {p,at,face,side,slab}=f,box=solid(f),l=2.4,r=3.78,h=3.74*k;
  const line=.62*k;
  perforatedWall(f.builder,[f.x,f.z],[f.a,f.c],f.n,f.L,y,-1.6,eave*k,
    [{l,r,b:line,t:h}],wall);
  side(l,line,h,0,-.21,1,trim);
  side(r,line,h,-.21,0,-1,trim);
  slab(l,r,h,-.21,0,[0,-1,0],trim);
  face(l,r,line,2.98*k,-.21,dark);
  face(l,r,2.98*k,3.2*k,-.21,trim);
  face(l,r,3.2*k,h,-.21,wood);
  box(l,r,-.65,line,-.22,.46,base);
  box(l,r,-.68,.42*k,.45,.84,base);
  for(const [a,b] of [[1.89,l],[r,4.29]]){
    box(a,b,-.75,3.85*k,-.02,.37,trim);
    box(a-.04,b+.04,-.78,.81*k,.36,1.02,wall);
  }
  grid.addPolygon([at(1.85,0),at(4.33,0),at(4.33,1.02),at(1.85,1.02)]);
  const c=3.09;
  const arch=(x,y,d)=>p(x,y*k,d);
  for(const d of [.59,-.02]){
    const a=arch(1.82,3.84,d),b=arch(4.36,3.84,d),m=arch(c,4.99,d);
    if(d>0)tri(a,b,m,trim);
    else tri(b,a,m,trim);
  }
  const a=arch(1.82,3.84,.59),b=arch(4.36,3.84,.59),m=arch(c,4.99,.59);
  const x=arch(1.82,3.84,-.02),z=arch(4.36,3.84,-.02),v=arch(c,4.99,-.02);
  tri(a,m,v,metal);tri(a,v,x,metal);tri(m,b,z,metal);tri(m,z,v,metal);
  tri(a,x,z,shadow);tri(a,z,b,shadow);
  const circle=(i,r,d)=>arch(c+r*Math.cos(i*Math.PI/12),6.49+r*Math.sin(i*Math.PI/12),d);
  const middle=arch(c,6.49,.045);
  for(let i=0;i<24;i++){
    const a=circle(i,.68,.045),b=circle(i+1,.68,.045);
    const outer=circle(i,.83,.26),next=circle(i+1,.83,.26);
    tri(middle,a,b,wood);
    tri(a,outer,next,shadow);tri(a,next,b,shadow);
    const x=circle(i,.88,0),y=circle(i+1,.88,0);
    tri(outer,x,y,trim);tri(outer,y,next,trim);
  }
}

export function drawChapel(b,builder,grid){
  const k=b.h/eave,y=b.yg+.14;
  function tri(a,c,d,rgb){
    const A=new Vector3(...a),B=new Vector3(...c).sub(A),C=new Vector3(...d).sub(A);
    const L=B.length(),N=B.clone().cross(C).normalize(),u=B.normalize(),v=N.clone().cross(u);
    builder.addTri(rgb===metal||rgb===light?'roofSoffit':'plasterClean',a,c,d,[0,0],[L/3,0],
      [C.dot(u)/3,C.dot(v)/3],N.toArray(),rgb);
  }
  const front=localFacade47(b,0,builder,y);
  portal(front,k,tri,grid,y);
  const edge=b.p.map(([x,z])=>[x,y+b.h,z]),n=edge.length;
  const at=(i,j)=>[(edge[i][0]+edge[j][0])/2,y+ridge*k,(edge[i][2]+edge[j][2])/2];
  const start=at(0,1),end=at(2,n-1);
  tri(edge[0],edge[1],start,wall);
  for(let j=1;j<n;j++){
    const f=localFacade47(b,j,builder,y),a=edge[j],c=edge[(j+1)%n];
    f.face(0,f.L,-1.6,b.h,0,wall);
    if(j===1 || j===n-1){
      const [m,q]=j===1?[end,start]:[start,end];
      tri(a,c,m,metal);tri(a,m,q,metal);
    }else{
      // The short shoulders at either side of the apse are vertical
      // infills. Only the curved part has a pitched surface.
      tri(a,c,end,j===2||j===n-2?wall:metal);
    }
  }
  const {p}=front,box=solid(front);
  box(2.28,3.9,7.37*k,11.38*k,-1.03,.59,wall);
  box(2.17,4.01,11.28*k,11.48*k,-1.14,.7,shadow);
  const peak=p(3.09,tip*k,-.22);
  const corners=[[2.17,.7],[4.01,.7],[4.01,-1.14],[2.17,-1.14]].map(([u,d])=>p(u,11.48*k,d));
  for(let i=0;i<4;i++)tri(corners[i],corners[(i+1)%4],peak,light);
}
