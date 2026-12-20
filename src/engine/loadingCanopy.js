import {Color,Vector3} from 'three';

// C 2752/2. The photo 4104_4 shows the open loading bay with a row
// of dark cantilevers, the checkered door and a small high sign.
// Registered SRF1 returns locate the sloping soffit and bracket axes.
// The edge width and steel sections are approximate. Keep the original
// photographic wall and do not add ground-level supports in front of it.
const arms=[.46,6.43,12.47,18.53,24.62,30.66,36.48,42.45];
const paint=s=>new Color(s).toArray();
const lining=paint('#353b47'),steel=paint('#242632'),edge=paint('#7c8085');
const topAt=(base,v)=>base+4.70+.154*v;
const thickness=.16,drop=.45;

function frame(p){
  const [a,,,b]=p,dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);
  const local=([x,z])=>[((x-a[0])*dx+(z-a[1])*dz)/L,((z-a[1])*dx-(x-a[0])*dz)/L];
  return {L,local};
}

export function loadingCanopy(record,p,y0,yg,parent){
  if(record.canopy==='rail'){
    if(!parent?.outerHall?.silo)throw new Error('Review link to silo 4150');
    // BU 1064748, C 2903/2. GKÚ/NLC resolves the two light roof planes
    // above the siding and a narrow transverse cover back to the silo.
    // The .85 m pitch and thickness are estimates. No columns are
    // resolved beneath this roof. Keep the existing rail corridor open.
    const [a,c]=parent.p.slice(5,7);
    const bridge=[.4,.94].map(t=>a.map((x,k)=>x+t*(c[k]-x)));
    return {i:record.i,p,yg,y0,h:record.height,c:'canopy',f:record.f.slice(),
      zbgis:record.ref,l:0,rf:{m:'shed'},r:'roofSoffit',w:'plasterClean',
      loadingBay:y0,railRoof:{bridge,tones:record.tones,rise:record.rise},
      canopyDepth:record.rise+2*thickness};
  }
  if(!parent||parent.p[4][0]!==p[0][0]||parent.p[5][0]!==p[3][0])
    throw new Error('Review loading canopy against facade 4104_4');
  const {local}=frame(p),base=parent.yg+.14;
  const h=topAt(base,Math.max(...p.map(q=>local(q)[1])))-y0;
  return {i:record.i,p,yg,y0,h,c:'canopy',f:record.f.slice(),zbgis:record.ref,l:0,
    rf:{m:'shed'},r:'roofSoffit',w:'plasterClean',x:record.tones[0],
    loadingBay:base,estimate:{source:'scan',h},
    canopyDepth:y0+h-topAt(base,0)+thickness+drop};
}

export function drawLoadingCanopy(b,builder,grid){
  const {p}=b,{L,local}=frame(p);
  const base=b.y0+b.h-topAt(0,Math.max(...p.map(q=>local(q)[1])));
  const lift=([x,z],depth)=>[x,topAt(base,local([x,z])[1])-depth,z];
  const face=(a,c,d,e,tone,key='plasterClean')=>{
    const v=new Vector3(...a);
    const n=new Vector3(...c).sub(v).cross(new Vector3(...d).sub(v)).normalize().toArray();
    builder.addQuad(key,a,c,d,e,[0,0],[1,0],[1,1],[0,1],n,tone);
  };
  if(b.railRoof)return sidingRoof(b,face,grid);
  const top=p.map(q=>lift(q,0)),low=p.map(q=>lift(q,thickness));
  face(...top,paint(b.x),'roofSoffit');
  face(...low.slice().reverse(),lining,'roofSoffit');
  for(let i=0;i<4;i++){
    const j=(i+1)%4;
    face(low[i],low[j],top[j],top[i],edge);
  }
  grid.addCeiling?.(p,topAt(base,0)-thickness);
  const mix=(a,c,t)=>a.map((v,k)=>v+(c[k]-v)*t);
  const [a,c,d,e]=p;
  for(const u of arms){
    const l=(u-.085)/L,r=(u+.085)/L;
    const foot=[mix(a,e,l),mix(c,d,l),mix(c,d,r),mix(a,e,r)];
    const lower=foot.map((q,i)=>lift(q,thickness+(i===0||i===3?drop:.11)));
    const upper=foot.map(q=>lift(q,thickness));
    face(...lower.slice().reverse(),steel);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      face(lower[i],lower[j],upper[j],upper[i],steel);
    }
    grid.addCeiling?.(foot,topAt(base,0)-thickness-drop);
  }
}

// Keep the legal top on the transverse strip. The visible projecting
// section is anchored along the surveyed elevator edge. Its depth and
// vertical separation from the siding roof are unresolved in the ortho.
function sidingRoof(b,face,grid){
  const [a,c,d,e]=b.p,{bridge,tones,rise}=b.railRoof;
  const high=b.y0+b.h,peak=high-thickness,low=peak-rise;
  const middle=(a,c)=>a.map((x,k)=>(x+c[k])/2);
  const l=middle(a,c),r=middle(e,d);
  const at=(p,h)=>[p[0],h,p[1]];
  function panel(top,tone,skip){
    const lower=top.map(([x,y,z])=>[x,y-thickness,z]);
    face(...top,paint(tone),'roofSoffit');
    face(...lower.slice().reverse(),lining,'roofSoffit');
    for(let i=0;i<4;i++){
      if(i===skip)continue;
      const j=(i+1)%4;
      face(lower[i],lower[j],top[j],top[i],edge);
    }
  }
  panel([at(a,low),at(l,peak),at(r,peak),at(e,low)],tones[0],1);
  panel([at(l,peak),at(c,low),at(d,low),at(r,peak)],tones[1],3);
  grid.addCeiling?.(b.p,low-thickness);
  const ends=bridge.map(([x,z])=>{
    const f=(x-a[0])/(e[0]-a[0]);
    return [c[0]+f*(d[0]-c[0]),c[1]+f*(d[1]-c[1])];
  });
  const strip=[bridge[0],...ends,bridge[1]];
  panel(strip.map(q=>at(q,high)),'#827365');
  grid.addCeiling?.(strip,high-thickness);
}
