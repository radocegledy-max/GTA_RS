import {Color} from 'three';
import {drawSection} from './industrialRoofs.js';
import {localFacade47} from './retail47.js';
import {layout,perforatedWall} from './facadePlan.js';

// K. Mikszátha 5038/6. SRF1 t_-6_-4, GKÚ/NLC orthophoto, DMP 1.0.
// The 21 m end wall has 1,291 returns at 9.19–19.98 m above the local
// datum, within a single band V=3.97..4.4. The end reaches 16.8–17.2
// near U=6, 19.75 at U=13 and 19.98 at U=23. The two breaks in slope
// are also visible in DMP. In V the shadow reaches 4.08 m past the
// footprint vs 3.32 m at #4527 (height 15.53). No return from the foot
// of this wall, so this is a partial estimate, not a measured BU height.
// Lower annex stays at its original 6.62 m. Keep the four narrow light
// projections separate from both higher roofs. The window pattern and
// the heights of the projections are estimates. Leave the legal ring intact.
const plan=[[-425.9,-300.6],[-437.4,-291.4],[-437.2,-291.2],[-437.3,-291],[-438.6,-292.7],
  [-442.7,-289.7],[-441.3,-287.9],[-444.6,-285.5],[-452.3,-295.4],[-459.4,-289.9],[-458.5,-288.6],
  [-459,-288.3],[-458.8,-287.9],[-465.7,-282.5],[-464.3,-280.6],[-466.8,-278.7],[-461.2,-272.2],
  [-459,-273.9],[-456.1,-270.2],[-455.3,-270.9],[-445.2,-258],[-439.2,-262.7],[-437.4,-260.3],
  [-432.6,-264.1],[-434.4,-266.5],[-428.6,-271.2],[-425.5,-267.2],[-421.7,-270.2],
  [-424.7,-274],[-424.2,-274.4],[-423.9,-274.1],[-412.3,-283.4]];
const original=b=>b.i===5271&&b.c==='commercial'&&!b.ho?.length&&!b.airborneRoof&&!b.zbgis&&!b.square&&
  b.rf?.m==='flat'&&b.p?.length===plan.length&&plan.every(([x,z],i)=>b.p[i][0]===x&&b.p[i][1]===z&&!(b.f?.[i]&1));
const eave=16.78,crest=19.75,annex=6.62,porch=3.82;
export function prepareInstitute71(models){
  for(const b of models){
    if(!original(b)||b.h!==6.2||b.surveyRidge||b.estimate?.source==='scan')continue;
    Object.assign(b,{h:eave,surveyRidge:crest,rise:2.97,estimate:{h:eave,source:'partial'},
      calibrated:false,r:'roofFlatWhite',institute71:true});
  }
}
const paint=s=>new Color('#'+s).toArray();
const pale=paint('d4c6c0'),brick=paint('bb6c5e'),pink=paint('d1a499'),grey=paint('bebbb5');
const stone=paint('726863'),frame=paint('e1ded9'),shade=paint('474348'),tin=paint('bbc1c5');
const up=[0,1,0];
const strip=[0,1,2,3,6,7,17,18,19,20,21,24,25,28,29,30,31];
const wing=[7,8,9,10,11,12,13,14,17];
const projections=[[3,4,5,6],[14,15,16,17],[21,22,23,24],[25,26,27,28]];
const under=new Map([[3,porch],[7,annex],[14,porch],[21,porch],[25,porch]]);
function elevation(f,base,b,i,height,bottom,tint){
  const L=f.L;
  if(bottom<0)f.face(0,L,-2,.49,0,stone);
  const low=Math.max(.49,bottom);
  // Keep the existing city's estimated office layout outside the
  // exposed upper end. No shop panels or brand names on this office.
  const cells=L<3.7?[]:layout({...b,h:height},i,L,()=>0,false,false)
    .filter(s=>s.kind==='window'&&s.b>low+.18&&s.t<height-.27);
  if(!cells.length){f.face(0,L,low,height,0,tint);return;}
  perforatedWall(f.builder,[f.x,f.z],[f.a,f.c],f.n,L,base,low,height,cells,tint);
  for(const {l,r,b:y,t}of cells){
    const d=-.17;
    f.side(l,y,t,d,0,1,grey);f.side(r,y,t,d,0,-1,grey);
    f.slab(l,r,y,d,0,up,tin);f.slab(l,r,t,d,0,[0,-1,0],stone);
    f.face(l,r,y,t,d,frame);
    f.face(l+.064,r-.064,y+.067,t-.067,d+.008,undefined,'winGlassModern');
    f.box((l+r)/2-.025,(l+r)/2+.025,y,t,d+.009,d+.047,frame);
    f.box(l-.027,r+.027,y-.037,y,-.01,.077,tin);
  }
}
function projection(part,builder,base,first){
  const clear=first===14||first===21;
  for(let i=0;i<3;i++){
    const f=localFacade47(part,i,builder,base),L=f.L;
    f.face(0,L,-1.7,.32,0,stone);
    if(clear||first===25&&i===1){
      // The glass strips on the approach and the light entrance box
      // are distinct on the aerial. Panel divisions are illustrative.
      f.face(0,L,.32,porch,0,shade);
      const n=Math.max(2,Math.round(L/1.26));
      for(let j=0;j<n;j++){
        const l=j*L/n,r=(j+1)*L/n;
        f.face(l+.039,r-.039,.38,2.52,.012,undefined,'winGlassModern');
        f.face(l+.039,r-.039,2.61,porch-.21,.012,undefined,'winGlassModern');
        f.box(l,l+.043,.32,porch-.19,.015,.045,frame);
      }
      f.box(0,L,2.52,2.61,.011,.058,frame);
    }else f.face(0,L,.32,porch,0,grey);
    f.box(0,L,porch-.19,porch-.01,-.05,.076,tin);
  }
  // Distinct frames on the clear canopies in the aerial view.
  const f=localFacade47(part,1,builder,base);
  const [a,c,d,e]=part.p;
  const mix=(p,q,t)=>p.map((v,k)=>v+(q[k]-v)*t);
  const pos=([x,z])=>[x,base+porch,z];
  if(!clear){
    builder.addQuad('plasterClean',pos(a),pos(c),pos(d),pos(e),[0,0],[0,1],[1,1],[1,0],up,frame);
    return;
  }
  const n=Math.max(2,Math.round(f.L/1.03));
  for(let i=0;i<n;i++){
    const l=i/n,r=(i+1)/n;
    for(const [s,t,key]of [[l,l+.065/n,'plasterClean'],[l+.065/n,r,'winGlassModern']]){
      const q=[mix(a,e,s),mix(c,d,s),mix(c,d,t),mix(a,e,t)];
      builder.addQuad(key,...q.map(pos),[0,0],[0,1],[1,1],[1,0],up,key==='plasterClean'?frame:undefined);
    }
  }
}
function lights(b,builder,base){
  // Paired pale lights and the dark open lights on the sloping strip.
  // V=0 is the corner of the long lower wing. V=45.666 is wall 31.
  const f=localFacade47(b,31,builder,base);
  const t=2.97/5.93,l=2.07,r=3.44;
  const point=(u,v)=>f.p(u,eave+u*t+.04,v-45.666);
  const D=Math.hypot(1,t),normal=[-t*f.a/D,1/D,-t*f.c/D];
  for(const v of [5.33,6.21,11.56,14.31,19.94,21.39,22.37,31.9,32.87,39.56,40.46]){
    const panel=(a,c,key,rgb)=>builder.addQuad(key,point(a,v-.349),point(c,v-.349),point(c,v+.349),point(a,v+.349),
      [0,0],[1,0],[1,1],[0,1],normal,rgb);
    panel(l,l+.055,'plasterClean',tin);panel(r-.055,r,'plasterClean',tin);
    if(v>10&&v<24)panel(l+.055,r-.055,'winGlassModern');
    else panel(l+.055,r-.055,'plasterClean',frame);
  }
}
export function renderInstitute71(b,builder,base){
  if(!b.institute71||!original(b)||b.h!==eave||b.surveyRidge!==crest)return false;
  const part=indices=>({p:indices.map(i=>b.p[i])});
  for(const ring of [strip,wing]){
    const main=ring===strip,g=part(ring),height=main?eave:annex;
    for(const [j,i]of ring.entries()){
      if(!main&&i===17)continue;
      const tint=i===18||i===17?brick:i===19?pink:main?pale:grey;
      elevation(localFacade47(g,j,builder,base),base,b,i,height,!main&&i===7?-2:under.get(i)??-2,tint);
    }
    const points=main?[[0,eave],[5.93,crest],[19.79,crest],[22,19.06]]:[[0,annex],[20,annex]];
    const paintWalls={
      addTri(k,a,c,d,t,u,v,n,col,two){
        if(k==='roofFlatWhite'){
          const [x,y,z]=c.map((q,i)=>q-a[i]),[p,q,r]=d.map((v,i)=>v-a[i]);
          const N=[y*r-z*q,z*p-x*r,x*q-y*p];
          const D=Math.hypot(...N)*Math.sign(N[1]);
          n=N.map(e=>e/D);
        }
        builder.addTri(k,a,c,d,t,u,v,n,k==='plasterClean'?pale:col,two);
      }
    };
    drawSection(g,paintWalls,base+height,main?'roofFlatWhite':'roofBitumen',undefined,{angle:-128.33334011,points});
  }
  for(const ring of projections)projection(part(ring),builder,base,ring[0]);
  lights(b,builder,base);
  return true;
}
