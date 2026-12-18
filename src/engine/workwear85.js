import {Color,TextureLoader,MeshStandardMaterial,SRGBColorSpace} from 'three';
import {localFacade47} from './retail47.js';

const color=h=>new Color('#'+h).toArray();
const stone=color('857575'),dim=color('413940'),cream=color('e9e3df'),black=color('211d21');
const rose=color('ad999f'),dark=color('302d34'),slate=color('595861');
const sill=color('a69b9d'),metal=color('554b53'),clay=color('745257');

export function prepareWorkwear85(b){
  // Use changes the scene only. Keep the cadastral footprint and source
  // category in the input data. Pass 26 has the local pavement at -0.10.
  b.c='retail';
  b.r='roofStanding85';
  b.h=4.5;
  b.surveyRidge=8.502;
  b.rise=4.002;
  b.rf={m:'hip'};
  b.front62=true;
  b.estimate={source:'scan',h:b.h};
  b.calibrated=false;
}

function logo(f,mats){
  // Frame 1776946596.514031, rectified 455 x 290. Only the small trade
  // mark, above the window heads. Exclude all glazing, people and street.
  const key='skolskaMark85';
  if(!mats)return;
  if(!Object.hasOwn(mats,key)&&typeof document!=='undefined'&&typeof document.createElementNS==='function'){
    const map=new TextureLoader().load('/textures/wall-reviews/2788_3.jpg');
    map.colorSpace=SRGBColorSpace;
    mats[key]=new MeshStandardMaterial({map,roughness:.72});
  }
  if(!Object.hasOwn(mats,key)||!mats[key]?.map)return;
  const left=64/455,right=231/455,top=1-137/290,bottom=1-186/290;
  const p=(u,y)=>f.p(u,y,.133);
  f.builder.addQuad(key,p(1.19,3.54),p(3.84,3.54),p(3.84,4.29),p(1.19,4.29),
    [left,bottom],[right,bottom],[right,top],[left,top],f.n);
}

function store(f,mats,ground,wall,shop,box,label){
  const cells=[
    box(.41,2.14,.86,3.51),shop(2.42,3.76,ground+.45,3.5,1),
    box(3.99,5.83,.87,3.5),box(6.03,7.17,1.43,3.4)
  ];
  wall(cells.map((o,i)=>({...o,solid:i===0||i===2,white:true})),rose);
  f.face(.01,f.L,-2,ground+.39,.006,stone);
  // Two printed panels, horizontal black bands and the red/grey fields
  // in the colour samples. No invented contact text or unrelated books.
  for(const [x,r,ink]of [[.48,2.07,color('8c2941')],[4.06,5.76,color('80808b')]]){
    f.face(x,r,.94,3.43,-.146,ink);
    f.face(x,r,1.07,1.72,-.14,dim);
    f.face(x,r,1.72,1.95,-.135,black);
    f.face(x+.08,r-.09,1.795,1.88,-.129,cream);
    f.face(x,r,2.74,3.43,-.14,sill);
    f.face(x+.03,x+.62,2.74,3.4,-.131,cream);
    f.face(x+.7,r-.08,3.01,3.36,-.131,dark);
  }
  f.face(2.48,3.7,ground+.5,ground+.78,-.125,black);
  f.box(3.59,3.628,1.47,1.91,-.14,-.066,metal);
  f.box(2.24,3.93,ground-.32,ground+.22,-.01,.74,stone);
  f.box(2.24,3.93,ground+.22,ground+.45,-.01,.41,slate);
  f.box(1.14,7.57,3.525,4.31,-.01,.112,stone);
  logo(f,mats);
  // The text immediately right of the mark is fully legible. Narrow
  // capitals keep the measured line height and width independently.
  const tall={...f,p:(x,y,d)=>f.p(x,3.65+(y-3.65)*1.88,d)};
  label(tall,'PRACOVNÉ',4.97,3.65,.044,black,.139);
  label(tall,'ODEVY',6.83,3.65,.044,black,.139);
  f.box(0,f.L,4.31,4.49,-.01,.41,metal);
}

// The wall steps back inside the last 2.58 m of the plan. A low parapet
// and a thin canopy remain on the surveyed perimeter. Their levels in
// pass 26 are 1.50 and 3.58 m. Preserve the solid collision footprint.
function recess(f){
  f.face(0,f.L,-2,4.5,-1.55,clay);
  f.side(0,-2,4.5,-1.55,0,1,rose);
  f.box(0,f.L,-2,.79,-1.55,0,stone);
  f.box(0,f.L,.79,1.49,-.24,0,cream);
  f.box(0,f.L,1.49,1.54,-.27,.025,metal);
  f.box(0,f.L,3.48,3.58,-1.55,.16,slate);
  for(const x of [.12,f.L-.16])f.box(x,x+.05,1.54,3.48,-.17,-.12,metal);
}
export function workwearFace85(f,i,mats,ground,wall,shop,box,label){
  if(i===3)store(f,mats,ground,wall,shop,box,label);
  else if(i===4)f.face(0,f.L,-2,4.5,0,rose);
  else if(i===5)recess(f);
  else if(i===6){
    const shift=1.55;
    const cells=[box(3.61,4.9,2.41,3.32,2),box(6.51,7.85,1.94,3.32,2),box(9.49,10.66,2.43,3.32,2)];
    wall(cells.map(o=>({...o,l:o.l-shift,r:o.r-shift,white:true})),rose,shift);
    f.face(0,shift,-2,.79,0,stone);
    f.face(0,.24,.79,1.49,0,cream);
    f.box(shift,f.L,4.31,4.49,-.01,.42,metal);
    for(const o of cells)f.box(o.l-.03,o.r+.03,o.b-.07,o.b,-.135,.069,sill);
  }else if(i===0){
    wall([{...box(3.13,4.05,2.48,3.34),white:true}],clay);
    f.box(0,f.L,4.31,4.49,-.01,.43,metal);
  }else return false;
  return true;
}

// The standing seams run up the slopes, not across the hips. The
// photographed spacing is about half a metre on the street face.
function seams(f,ring){
  const [a,b]=ring,len=Math.hypot(b[0]-a[0],b[2]-a[2]);
  const dx=(b[0]-a[0])/len,dz=(b[2]-a[2])/len;
  const along=p=>(p[0]-a[0])*dx+(p[2]-a[2])*dz;
  const at=(p,w,h)=>[p[0]+w*dx,p[1]+h,p[2]+w*dz];
  const count=Math.round(len/.55);
  for(let n=1;n<count;n++){
    const u=n*len/count;
    const point=(p,q,t)=>p.map((x,j)=>x+(q[j]-x)*t);
    // Find the opposite point on the edge, valley or ridge line.
    let stop;
    for(let j=1;j<ring.length;j++){
      const p=ring[j],q=ring[(j+1)%ring.length],l=along(p),r=along(q);
      if(l<=u||r>u)continue;
      stop=point(p,q,(u-l)/(r-l));
      break;
    }
    if(!stop)continue;
    const start=point(a,b,u/len);
    const end=point(start,stop,.977);
    for(const sign of [-1,1]){
      const normal=[sign*.8*dx,.6,sign*.8*dz];
      f.builder.addQuad('plasterClean',at(start,sign*.014,.002),at(end,sign*.014,.002),
        at(end,0,.026),at(start,0,.026),[0,0],[1,0],[1,1],[0,1],normal,slate);
    }
  }
}

// The same 0.725 pitch in both hips is independently visible on runs
// 26, 45 and 47. The short valley terminates where the two left planes
// merge. Coordinates are tangential and normal to facade 3, in metres.
export function workwearRoof85(b,builder,base,pitch){
  const f=localFacade47(b,3,builder,base);
  const p=(u,v,h=4.5)=>f.p(u,h,v);
  const a=p(-.4,-12.42),d=p(-.4,.4),e=p(8.2,.4),g=p(8.2,-1.38);
  const k=p(10.64,-1.38),r=p(10.64,-12.42);
  const s=p(3.9,-3.9,7.6175),t=p(3.9,-5.68,7.6175),m=p(5.12,-6.9,b.surveyRidge);
  for(const ring of [[a,d,s,t,m],[d,e,s],[e,g,t,s],[g,k,m,t],[k,r,m],[r,a,m]]){
    for(let i=1;i<ring.length-1;i++)pitch(ring[0],ring[i],ring[i+1]);
    seams(f,ring);
  }
  // Down-facing underside at both overhangs.
  f.slab(-.4,10.64,4.49,-12.42,-1.38,[0,-1,0],undefined,'roofSoffit');
  f.slab(-.4,8.2,4.49,-1.38,.4,[0,-1,0],undefined,'roofSoffit');
}
