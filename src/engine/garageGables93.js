import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {housePitch62} from './houseSections.js';

// SRF1 fit in the frame of the original ZBGIS edge. U follows this edge,
// D runs into the lot and X is measured from the fitted ridge. Keep the
// registered footprint intact. Use the same surveyed walls for collisions
// and rendering. Side and rear extents are estimates from sparse returns.
const profiles={
  5760:{
    ref:'4042C5BF-DE23-457F-B0B9-BB46A05EEF78',edge:2,original:2.906,
    ring:[[-1374.4473,349.9373],[-1372.0584,352.615],[-1368.1585,349.1078],[-1370.5574,346.4306]],
    axis:1.93,skew:.01,crest:3.49,slope:.597,
    halfWall:1.70,front:.47,rear:5.63,halfRoof:2.21,start:.15,end:5.92,
    wall:'342a2b',sheet:'84736c'
  },
  5665:{
    ref:'012ECEFE-F12D-4637-8794-33611A26C6DB',edge:3,original:2.908,
    ring:[[-884.904,544.2559],[-879.5988,546.3984],[-878.2035,542.819],[-883.0162,540.7157]],
    axis:1.716,skew:-.043,crest:3.87,slope:.739,
    halfWall:1.64,front:-.16,rear:5.48,halfRoof:2.18,start:-.36,end:5.65,
    wall:'474555',sheet:'9d8781'
  }
};
const tint=s=>new Color('#'+s).toArray();
function matches(b,m){
  return m&&b.zbgis===m.ref&&b.c==='garage'&&Number.isFinite(b.yg)&&!b.ho?.length&&
    !b.airborneRoof&&!b.surveyWings&&b.p?.length===4&&
    m.ring.every(([x,z],i)=>b.p[i][0]===x&&b.p[i][1]===z);
}
export function prepareGarageGables93(models){
  for(const b of models){
    const m=profiles[b.i];
    if(!matches(b,m)||b.rf?.m!=='flat'||b.h!==m.original)continue;
    b.garageGable93=true;
    b.garageEntry=m.edge;
    b.w='plasterClean';
    b.x='#'+m.wall;
    b.rise=m.halfRoof*m.slope;
    b.h=m.crest-b.rise;
    b.surveyRidge=m.crest;
    b.rf={m:'gable'};
    b.calibrated=false;
    b.estimate={source:'scan',h:b.h};
  }
}
export function renderGarageGables93(b,builder,grid){
  const m=profiles[b.i];
  if(!b.garageGable93||!matches(b,m)||b.rf?.m!=='gable'||b.h<1.6)return false;
  const {edge,axis,skew,halfWall:w,halfRoof:r,front,rear,start,end,slope}=m;
  const base=b.yg+.14,H=b.h+b.rise;
  const ref=localFacade47(b,edge,builder,base);
  const at=(x,d)=>ref.at(axis+x+skew*d,skew*x-d);
  const point=(x,d,h)=>{
    const [X,Z]=at(x,d);
    return [X,base+h,Z];
  };
  const p=[at(-w,front),at(w,front),at(w,rear),at(-w,rear)];
  grid.addPolygon(p);
  const wall=tint(m.wall),tile=tint(m.sheet),trim=tint('493d38');
  const shoulder=H-w*slope-.035;
  for(let i=0;i<4;i++){
    const f=localFacade47({p},i,builder,base);
    f.face(0,f.L,-2,shoulder,0,wall);
    if(i%2===0){
      builder.addTri('plasterClean',f.p(0,shoulder,0),f.p(f.L,shoulder,0),
        f.p(f.L/2,H-.035,0),[0,0],[1,0],[.5,1],f.n,wall);
    }
    if(i!==0)continue;
    if(b.i===5760){
      // Three light horizontal rails at rows 54, 38 and 19 in 5760_2.
      // No hinges, handle or opening assumed for the shadowed panel.
      const rail=tint('655954');
      for(const h of [.19,1,1.96])f.box(.015,f.L-.015,h-.043,h+.043,0,.043,rail);
      f.box(.015,.102,.15,2.01,0,.054,rail);
      f.box(f.L/2-.022,f.L/2+.022,2,H-.061,0,.033,rail);
    }else{
      // 5665_3: blue-grey uninterrupted panel below the dark gable.
      // The ground is partly occluded. No subdivision inferred.
      f.box(.065,f.L-.148,-.16,2.20,0,.028,tint('737b92'));
    }
  }
  const quad=(a,c,d,e,n,col)=>builder.addQuad('plasterClean',a,c,d,e,
    [0,0],[1,0],[1,1],[0,1],n,col);
  const lower=([x,y,z])=>[x,y-.035,z];
  for(const sign of [-1,1]){
    const x=sign*r;
    const A=point(0,start,H),B=point(x,start,b.h);
    const C=point(x,end,b.h),D=point(0,end,H);
    const side=localFacade47({p},sign===1?1:3,builder,base);
    // 5760_3: a repeated 3.3 px pitch at 20 px/m. The depth of each
    // fold and the thickness of the sheet are visual approximations.
    const count=b.i===5760&&sign===1?70:1;
    let a=A,c=B;
    for(let i=1;i<=count;i++){
      const d=start+(end-start)*i/count;
      const dip=(count>1&&i%2) ? .018 : 0;
      const u=point(0,d,H),v=point(x,d,b.h-dip);
      housePitch62(builder,'plasterClean',tile,a,c,v);
      housePitch62(builder,'plasterClean',tile,a,v,u);
      quad(c,v,lower(v),lower(c),side.n,trim);
      a=u;c=v;
    }
    quad(lower(A),lower(B),lower(C),lower(D),[0,-1,0],trim);
    quad(A,B,lower(B),lower(A),ref.n,trim);
    quad(C,D,lower(D),lower(C),ref.n.map(t=>-t),trim);
  }
  return true;
}
