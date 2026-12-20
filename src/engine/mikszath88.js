import sections from '../data/mikszath88.json' with {type:'json'};
import {renderHouseSection} from './houseSections.js';
import {localFacade47} from './retail47.js';
import {roofBox} from './rimava.js';

// Registered pass 28 and GKÚ/NLC HRES. Axes at each original vertex
// mean rotated 48 degrees. On 4596 the exposed plane is .981x-.003z+13.568.
// The rising profile and the stack top are measured. Return pitches and
// the hip beyond the visible tiles are estimates.
// On 4595 the gable and the taller monoslope meet at x=-4.96. Vertical
// abutments use a sub-centimetre horizontal throw to preserve watertight
// triangulation. Extend the rear gable to -12.94 and the low lean-to to
// -15.72 (BU, ortho and two distinct end walls). No property boundary,
// entrance or unobserved window has been added to the source records.
function matches(b,m){
  return m&&b.c==='house'&&!b.west&&!b.zbgis&&!b.ho?.length&&!b.airborneRoof&&
    b.p?.length===m.ring.length&&m.ring.every(([x,z],i)=>b.p[i][0]===x&&b.p[i][1]===z);
}
export function prepareMikszath88(models){
  for(const b of models){
    const m=sections[b.i];
    if(!matches(b,m)||b.h!==m.previous||b.sectionEave||b.roof46||b.roofMesh44||
       b.roofMesh45||b.surveyWings||b.rf?.m!=='mansard')continue;
    b.h=m.h;
    b.sectionEave=m.h;
    b.rf={m:'hip',e:b.p};
    b.surveyRidge=m.crest;
    b.rise=m.crest-m.h;
    b.roof46=m;
    b.estimate={source:'scan',h:b.h};
    b.calibrated=false;
    if(b.i===4595)b.r='roofFlatWhite';
  }
}
const angle=48*Math.PI/180,dx=Math.cos(angle),dz=Math.sin(angle);
const plaster=[.56,.506,.414],dark=[.142,.129,.125],clay=[.36,.205,.135];
// Route steep abutments to plaster and keep the red-tiled part distinct
// from the light sheet roof. HouseSection still closes the gables.
function pitched(builder,origin){
  return {
    addQuad:(...args)=>builder.addQuad(...args),
    addTri(k,a,c,d,uv,v,w,n,rgb,f){
      const x=c[0]-a[0],y=c[1]-a[1],z=c[2]-a[2];
      const u=d[0]-a[0],h=d[1]-a[1],t=d[2]-a[2];
      const area=x*t-z*u;
      const tilt=Math.hypot(y*t-z*h,x*h-y*u)/Math.abs(area);
      const along=p=>(p[0]-origin[0])*dx+(p[2]-origin[1])*dz;
      const mid=(along(a)+along(c)+along(d))/3;
      if(tilt>20){
        const sign=-1;
        return builder.addTri('plasterClean',a,c,d,uv,v,w,[sign*dx,0,sign*dz],plaster);
      }
      if(mid<-12.94)return builder.addTri('roofSlate',a,c,d,uv,v,w,n,undefined,f);
      if(mid<-4.96)return builder.addTri('roofTerra',a,c,d,uv,v,w,n,undefined,f);
      return builder.addTri(k,a,c,d,uv,v,w,n,rgb,f);
    }
  };
}
export function mikszathWing88(b,builder,base,grid){
  const m=sections[b.i];
  if(b.i!==4595||!matches(b,m)||!b.sectionEave||b.roof46?.crest!==m.crest)return false;
  const s=m.west,p=s.ring.map(q=>q.slice());
  const datum=base+b.h-m.h;
  grid.addPolygon(p);
  const walls=[];
  for(const j of [0,2,3]){
    const f=localFacade47({p},j,builder,datum);
    f.face(0,f.L,-3,s.h,0,plaster);
    f.face(0,f.L,-.2,.37,.012,dark);
    walls[j]={tint:plaster,exposed:true,street:false};
  }
  return renderHouseSection({...b,p,roof46:s,h:s.h,sectionEave:s.h},datum+s.h,
    pitched(builder,m.origin),'roofTerra',undefined,walls,null);
}
export function mikszath88(b,builder,top,key,rgb,walls,pool){
  const m=sections[b.i];
  if(!matches(b,m)||b.sectionEave!==m.h||b.roof46?.crest!==m.crest||b.rf?.m!=='hip')return false;
  const [x,z]=m.origin,base=top-m.h;
  const frame={x,z,dx,dz};
  const stack=(u,v,w,d,h,k)=>{
    roofBox(builder,frame,u,v,base+h,base+k-.08,w,d,'plasterClean',clay);
    roofBox(builder,frame,u,v,base+k-.08,base+k,w+.083,d+.083,'anthraciteMetal',dark);
  };
  if(b.i===4595){
    stack(-7.24,-1.08,.38,.43,6.35,7.99);
    stack(6.09,-2.27,.41,.47,7.37,8.885);
    return renderHouseSection(b,top,pitched(builder,m.origin),key,rgb,walls,pool);
  }
  stack(-1.91,-3.22,.42,.49,8.134,11.06);
  return renderHouseSection(b,top,builder,key,rgb,walls,pool);
}
