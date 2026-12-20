import {roofBox} from './rimava.js';
import {squareMesh,drawSquareRoof} from './squareRoofMesh.js';

// U runs along the surveyed edge. Both axes start at the minima
// of the rotated footprint. Heights relative to the model base (m).
const across=(v,lo,hi,rise)=>[[0,rise/(v-lo),-lo*rise/(v-lo)],[0,-rise/(hi-v),hi*rise/(hi-v)]];
const along=(u,lo,hi,rise)=>across(u,lo,hi,rise).map(([,s,y])=>[s,0,y]);
const felt='roofBitumen';
// [vertices, reference edge, eave, top material, gable finish, planes]
const sections={
  // The short end at 2_2 exposes the entire gable, including the ridge.
  2:[4,1,4.76,'roofSlate','cbb59e',[across(5.43,0,10.99,5.51)]],
  // Okružná: the lower lean-to over the gates is separate. Keep the
  // main hip and crest in their existing full-footprint coordinate frame.
  6:[20,15,8.96,'roofTerra','bcc8ad',[
    [...across(12.92,3.7,23.14,2.41),[.26,0,-.3],[-.26,0,9.85]]
  ]],
  // GKÚ ortho: long tiled hip, two perpendicular wings bordering
  // the courtyard. The eave is in SRF1, crest retained from BU.
  2907:[16,10,5.36,'roofTerra','e7dec1',[
    [...along(4.09,0,8.15,3.48),[0,1.08,0],[0,-1.08,25.38]],
    ...[3.26,20.36].map(v=>[...across(v,v-3.23,v+3.23,3.15),
      [1,0,-1],[ -1,0,11.38]])
  ]],
  // Level parapets in the scan, continuous flat membranes in the ortho.
  3869:[8,7,9.65,felt,'dad9cb',[]],
  3876:[9,1,9.42,felt,'dfddd5',[]],
  5056:[6,5,12.7,felt,'c3b9ab',[]],
  5579:[5,1,9.18,felt,'efd2c1',[]]
};
export const civicRoofIds=Object.keys(sections).map(Number);
export function prepareCivicRoofs53(models){
  for(const b of models){
    const s=sections[b.i];
    if(!s||b.p.length!==s[0]||b.ho?.length||b.airborneRoof||b.centreRoof48||b.sectionEave)continue;
    const [,edge,eave,material,,planes]=s;
    const [x,z]=b.p[edge],[a,c]=b.p[(edge+1)%b.p.length];
    const len=Math.hypot(a-x,c-z),dx=(a-x)/len,dz=(c-z)/len;
    const u=Math.min(...b.p.map(([X,Z])=>(X-x)*dx+(Z-z)*dz));
    const v=Math.min(...b.p.map(([X,Z])=>(Z-z)*dx-(X-x)*dz));
    const wings=planes.map(wing=>wing.map(([s,t,h])=>[s,-t,eave+h-s*u-t*v]));
    b.estimate={h:eave,source:'scan'};
    b.calibrated=false;
    b.rf={m:b.i===2?'gable':planes.length?'hip':'flat'};
    b.h=eave;
    b.r=material;
    // The stair landing closes the small protrusion between 17 and
    // 0 separately, 4.65 m below the eaves of the main block.
    const body=b.i===6?{p:[...b.p.slice(0,3),...b.p.slice(5,18)]}:b;
    b.civicRoof53=squareMesh(body,{edge:b.i===6?edge-2:edge,eave,wings});
    b.surveyRidge=Number(b.civicRoof53.top.toFixed(2));
    b.rise=Number((b.surveyRidge-eave).toFixed(2));
  }
}
// Okružná 1916/61. Photo 6_2 shows the red return. Both sides
// are open in the registered depth slices, with a second plane at
// V=-3.9 inside. SRF1 and GKÚ HRES place the vent over the lean-to.
function gallery6(b,builder,yTop,key,color){
  const base=yTop-b.h,delta=yTop-8.96;
  const ring=b.p.slice(2,6),[x,z]=ring[1],[a,c]=ring[2],len=Math.hypot(a-x,c-z);
  const dx=(a-x)/len,dz=(c-z)/len,frame={x,z,dx,dz},n=[-dz,0,dx];
  const red=[.235,.041,.039],steel=[.48,.5,.54],shadow=[.22,.25,.19];
  const cornice=([X,Z])=>delta+7.61-.30*((Z-z)*dx-(X-x)*dz);
  const at=([u,v],y)=>[u,y,v];
  const quad=(k,points,N,tint)=>builder.addQuad(k,...points,[0,0],[1,0],[1,1],[0,1],N,tint);
  const box=(u,d,w,s,t,h,k,tint)=>roofBox(builder,frame,u,d,s,t,w,h,k,tint);
  const m=Math.hypot(1,.30),normal=[n[0]*.30/m,1/m,n[2]*.30/m];
  const cap=ring.map(p=>at(p,cornice(p))),uv=ring.map(([X,Z])=>[
    ((X-x)*dx+(Z-z)*dz)/3.2,((X-x)*dz-(Z-z)*dx)*m/3.2]);
  for(const [j,l] of [[1,2],[2,3]])
    builder.addTri(key,cap[0],cap[j],cap[l],uv[0],uv[j],uv[l],normal,color,true);
  quad('plasterClean',ring.map(p=>at(p,base+4.31)),[0,1,0],shadow);
  quad('roofSoffit',ring.map(p=>at(p,cornice(p)-.23)).reverse(),normal.map(t=>-t));
  // Solid rear wall, 3.58–3.76 m back. Finish behind the shade is estimated.
  quad('plasterClean',[at(ring[0],base+4.31),at(ring[3],base+4.31),
    at(ring[3],yTop),at(ring[0],yTop)],n,shadow);
  for(let i=0;i<3;i++){
    const p=ring[i],q=ring[i+1],u=q[0]-p[0],v=q[1]-p[1],L=Math.hypot(u,v);
    const room={x:p[0],z:p[1],dx:u/L,dz:v/L};
    const lip=[-v/L,0,u/L];
    quad('plasterClean',[at(p,cornice(p)-.23),at(q,cornice(q)-.23),cap[i+1],cap[i]],lip,red);
    roofBox(builder,room,L/2,-.08,base+4.30,base+5.33,L,.16,'plasterClean',red);
    roofBox(builder,room,L/2,-.08,base+5.33,base+5.40,L,.18,'anthraciteMetal');
  }
  for(const u of [.43,3.34,6.32,9.34,12.27])
    box(u,-.08,.115,base+5.4,delta+7.44,.115,'anthraciteMetal');
  // Silver vent and the slim upright next to it. Estimate the hidden
  // side of the vent and cap thickness from its visible half.
  box(5.43,-2.14,.72,delta+8.08,delta+9.76,.73,'anthraciteMetal');
  box(5.43,-2.14,1.02,delta+9.76,delta+10.23,1.04,'plasterClean',steel);
  box(5.09,-2.77,.066,delta+8.38,delta+10.89,.066,'plasterClean',steel);
}

export function renderCivicRoof53(b,builder,yTop,key,color){
  const profile=b.civicRoof53,square={color:'#'+sections[b.i][4]};
  if(b.i===6){
    gallery6(b,builder,yTop,key,color);
    const landing={p:[...b.p.slice(17),b.p[0]]};
    const h=4.31,squareRoof=squareMesh(landing,{edge:0,eave:h,wings:[]});
    drawSquareRoof(builder,{...landing,h,squareRoof,square},yTop-b.h+h,'roofBitumen');
  }
  drawSquareRoof(builder,{...b,squareRoof:profile,square},yTop,key,color);
}
