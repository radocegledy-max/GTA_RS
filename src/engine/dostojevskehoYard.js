// ZBGIS INSPIRE BU Building.22724, Dostojevského C 428. The object was
// missing from both the scene and the picker. Keep its BU corners in
// clockwise order, with the longer street wall at index 2.
const id=6537,ref='FC4C7CF2-5198-4623-86D3-B87128A76780';
const outline=[[34.4305,-588.4067],[46.9839,-581.0726],
  [51.237,-588.383],[38.6829,-595.7271]];
export function addDostojevskehoYard(models,raw,dem) {
  if(raw.length<id || raw[id] && raw[id].zbgis!==ref ||
     models.some(b=>b.i===id || b.zbgis===ref))return;
  const p=outline.map(q=>q.slice()),g=p.map(q=>dem.heightAt(...q));
  const y0=Math.min(...g),yg=g.reduce((s,y)=>s+y,0)/4;
  // Registered SRF1 gables peak at +6.1 m above the local street datum.
  // Keep the 6 m integer measurement relative to lowest ground in BU.
  const h=2.98,rise=3.12;
  raw[id]={p,t:'garage',h:6,n:'',zbgis:ref};
  models.push({i:id,p,c:'garage',f:[0,0,2,0],h,yg,y0,l:0,rf:{m:'hip',e:p},
    w:'plasterClean',r:'roofTerra',x:'#cdccca',zbgis:ref,
    garageGable:{edge:0},rise,surveyRidge:h+rise,estimate:{source:'scan',h},
    dostojevskehoYard:true});
}

// SRF1 facade distances along edge 2 in metres. After subtracting the
// local wall offset of -0.18 m, the three pale bays are recessed ~0.35 m.
// At the east end a darker, much shallower panel occupies the first 4 m.
// Its internal layout and the concealed rear wall lack a clear view.
const bays=[[.16,4.14,.135],[5.55,8.05,.35],[8.58,11,.35],[11.52,13.89,.35]];
const wall=[.61,.60,.58],light=[.49,.53,.60],dark=[.093,.096,.112];

export function drawDostojevskehoYard(b,builder) {
  const scale=b.h/2.98,base=b.yg+.14,eave=base+b.h,peak=eave+(b.rise??3.12);
  const corners=b.p.map(([x,z])=>[x,eave,z]);
  const ridges=[1,3].map(j=>{
    const a=corners[j],c=corners[(j+1)%4];
    return [(a[0]+c[0])/2,peak,(a[2]+c[2])/2];
  });
  const shell='plasterClean';
  for(let j=0;j<4;j++){
    const a=corners[j],c=corners[(j+1)%4];
    const dx=c[0]-a[0],dz=c[2]-a[2],L=Math.hypot(dx,dz);
    const tx=dx/L,tz=dz/L,n=[-tz,0,tx];
    const at=(u,y,v)=>[a[0]+u*tx-v*tz,y,a[2]+u*tz+v*tx];
    const face=(l,r,s,t,d,colour)=>builder.addQuad(shell,at(l,s,d),at(r,s,d),at(r,t,d),at(l,t,d),
      [0,0],[(r-l)/3,0],[(r-l)/3,(t-s)/3],[0,(t-s)/3],n,colour);
    const floor=b.y0-1;
    if(j===2){
      const head=base+2.74*scale;
      let start=0;
      for(const [l,r,d] of bays){
        face(start,l,floor,head,0,wall);
        face(l,r,floor,head,-d,d>.2?light:dark);
        for(const [u,v,w,sign] of [[l,0,-d,1],[r,-d,0,-1]]){
          builder.addQuad(shell,at(u,floor,v),at(u,floor,w),at(u,head,w),at(u,head,v),
            [0,0],[d/3,0],[d/3,1],[0,1],[tx*sign,0,tz*sign],wall);
        }
        builder.addQuad(shell,at(l,head,-d),at(r,head,-d),at(r,head,0),at(l,head,0),
          [0,0],[1,0],[1,d/3],[0,d/3],[0,-1,0],wall);
        start=r;
      }
      face(start,L,floor,head,0,wall);
      face(0,L,head,eave,0,wall);
    }else face(0,L,floor,eave,0,wall);
    if(j%2){
      const m=ridges[(j-1)/2];
      builder.addTri(shell,a,c,m,[0,0],[L/3,0],[L/6,(peak-eave)/3],n,wall);
    }else{
      // The terracotta ridge runs parallel to the street in the 2024
      // GKÚ/NLC orthophoto. Use both actual gable midpoints.
      const far=ridges[j/2],near=ridges[1-j/2];
      const width=Math.hypot(...far.map((v,k)=>v-c[k]));
      const run=Math.hypot(far[0]-c[0],far[2]-c[2]),rise=peak-eave;
      builder.addQuad(b.r,a,c,far,near,[0,0],[L/3,0],[L/3,width/3],[0,width/3],
        [n[0]*rise/width,run/width,n[2]*rise/width]);
    }
  }
}
