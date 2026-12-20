import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {housePitch62} from './houseSections.js';

// Mlynská, behind 1B. 1776946912.217539 and 1776946866.745840 resolve the
// west gable. 1776946919.013311 and 1776946918.213810 look into the court.
// Ortofotomozaika SR © GKÚ Bratislava, NLC shows the turned ridge and
// the open alley along 3131. No clear views of the northern openings.
const rgb=c=>new Color('#'+c).toArray();
const plaster=rgb('d8d2cb'),roof=rgb('505b65'),edge=rgb('313a46'),stack=rgb('b5ada4');
const eave=3.40,ridge=5.62;
const matches=b=>b?.i===2789&&b.c==='cinziak'&&!b.zbgis&&!b.ho?.length&&!b.airborneRoof&&
  JSON.stringify(b.p)==='[[169.3,374.6],[163,385.7],[192.2,402.3],[200.8,407.3],[207.1,396.3],[192.1,387.6]]';
export function prepareYard2789(models){
  const b=models.find(q=>q.i===2789);
  if(!matches(b))return;
  b.h=eave;b.rise=ridge-eave;b.surveyRidge=ridge;
  b.w='plasterClean';b.x='#d8d2cb';b.rf={m:'flat'};b.r='roofFlatWhite';
  b.estimate={source:'scan',h:b.h};b.calibrated=false;b.yard2789=true;
}
const active=b=>b.yard2789&&b.h===eave&&matches(b);
const mix=([x,z],[a,c],s)=>[x+(a-x)*s,z+(c-z)*s];
export function yardRing2789(b){
  if(!active(b))return b.p;
  const [A,O,D,E,F,G]=b.p;
  const f=localFacade47(b,1,null,0);
  // 5.60 m to the masonry, not to the lip of the long eave.
  return [A,mix(O,A,5.60/Math.hypot(A[0]-O[0],A[1]-O[1])),f.at(f.L,-5.60),D,E,F,G];
}
export function renderYard2789(b,builder,base,key){
  if(!active(b))return false;
  const p=yardRing2789(b),f=localFacade47(b,1,builder,base);
  const side=i=>localFacade47({p},i,builder,base);
  const [A,B,C,D,E,F,G]=p;
  const R=mix(A,B,.52),P=f.at(37.64,-9.06),Q=mix(D,E,.407);
  const at=([x,z])=>[x,base+eave,z];
  const high=([x,z])=>[x,base+ridge,z];
  for(let i=0;i<p.length;i++){
    const wall=side(i);
    wall.face(0,wall.L,-2.5,eave,0,plaster);
  }
  for(const [a,c,h,i] of [[A,B,R,0],[D,E,Q,3]])
    builder.addTri('plasterClean',at(a),at(c),high(h),[0,0],[2,0],[1,1],side(i).n,plaster);
  // West plane is surveyed. The eastern junction follows the HRES
  // valleys and stacks, extending that pitch class where LiDAR is sparse.
  const tri=(a,c,d)=>housePitch62(builder,key,roof,a,c,d);
  tri(at(A),at(G),high(R));tri(at(G),high(P),high(R));tri(at(G),at(F),high(P));
  tri(at(B),at(C),high(R));tri(at(C),high(P),high(R));
  tri(at(F),at(E),high(Q));tri(at(F),high(Q),high(P));
  tri(at(C),at(D),high(Q));tri(at(C),high(Q),high(P));
  // Face and underside of the overhang. Its edge in SRF1 is at -4.6 m.
  const u=31.10;
  const a=f.p(0,eave,-5.60),c=f.p(u,eave,-5.60);
  const d=f.p(u,2.79,-4.60),e=f.p(0,2.79,-4.60);
  builder.addQuad('plasterClean',a,c,d,e,[0,0],[8,0],[8,1],[0,1],[0,1,0],roof);
  const under=[a,c,d,e].map(([x,y,z])=>[x,y-.08,z]);
  builder.addQuad('roofSoffit',...under,[0,0],[8,0],[8,1],[0,1],[0,-1,0]);
  f.box(0,u,2.64,2.81,-4.64,-4.52,edge);
  const cap=(u,v,w,d,h,bottom)=>{
    f.box(u-w/2,u+w/2,bottom,h-.07,v-d/2,v+d/2,stack);
    f.box(u-w/2-.025,u+w/2+.025,h-.07,h,v-d/2-.025,v+d/2+.025,edge);
  };
  cap(13.81,-8.13,.61,.72,6.09,4.7);
  cap(27.43,-9.32,.37,.84,6.41,5.04);
  cap(37.64,-5.92,1.08,.54,7.37,5.18);
  return true;
}
