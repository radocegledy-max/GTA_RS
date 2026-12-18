import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// Garage 3211 next to #5269. GKÚ/NLC ortho shows a continuous stepped
// shed extending west, beyond the small BU rectangle. The red roofs,
// silver patch and dark end cover are visible from above. Roadside SRF1
// points follow the blue frontage to -6.1 m and the recessed bay to
// -11.6 m. The outermost end under the tree is taken from the ortho.
// This is a physical outline only. Do not assign new cadastral IDs.
const source=[[355.1,-857.2],[353.9,-853.2],[358.6,-851.7],[359.8,-855.7]];
const wall=localFacade47({p:source},1,null,0),{at}=wall;
const a=-17.88,bay=-12.06,seam=-6.1,join=-.91;
const depth=-9.62,back=-6.16,rear=-4.17548505;
const p0=at(a,0),p1=at(bay,0),p2=at(seam,0),p3=at(join,0);
const e=at(join,rear),f=at(join,back),g=at(seam,back),k=at(seam,depth);
const m=at(bay,depth),n=at(a,depth);
const outline=[p0,source[2],source[3],e,f,g,k,n];
const same=(p,ring)=>p?.length===ring.length&&ring.every(([x,z],i)=>Math.hypot(p[i][0]-x,p[i][1]-z)<1e-5);
// The trace is elevated ~1.7 m at the front. Measure each header
// against the foot of the same sweep. Heights at the covered, tree-side
// end are interpolated from the first visible returns to the east.
const eave=2.72,top=3.62;
export function prepareYardWing66(models,raw,dem){
  const b=models.find(q=>q.i===4428);
  if(!b||b.c!=='garage'||b.h!==2.8||b.ho?.length||b.zbgis||b.west||b.square||
     b.rf?.m!=='flat'||!same(b.p,source)||b.buFootprint)return;
  const p=outline.map(q=>q.slice());
  const src=b.p;
  Object.assign(b,{p,buFootprint:src,yardWing66:true,h:eave,referenceHeight:b.h,
    f:[2,2,0,0,0,0,0,2],y0:Math.min(...p.map(q=>dem.heightAt(...q))),
    rf:{m:'shed'},r:'roofBitumen',estimate:{source:'scan',h:eave},
    calibrated:false,rise:.9,surveyRidge:top});
  if(raw?.[4428])raw[4428]={...raw[4428],p,h:eave,buFootprint:raw[4428].buFootprint??raw[4428].p};
}
const c=hex=>new Color('#'+hex).toArray();
const steel=c('8a8c90'),blue=c('5592c8'),trim=c('356992'),cream=c('d8d6cf');
const ink=c('454a52');
// A blue continuous skin is supported by its colour and plane. The
// joints do not establish how many independent doors are behind it.
function frontage(wall,base,ground){
  const {face,box,L}=wall;
  const middle=-8.99-a,l=-10.51-a,r=-7.55-a;
  const b=ground(middle)-.045,t=2.17;
  perforatedWall(wall.builder,[wall.x,wall.z],[wall.a,wall.c],wall.n,L,base,-2,eave,[{l,r,b,t}],cream);
  wall.side(l,b,t,-.61,0,1,steel);wall.side(r,b,t,-.61,0,-1,steel);
  wall.slab(l,r,t,-.61,0,[0,-1,0],ink);wall.slab(l,r,b,-.61,0,[0,1,0],steel);
  face(l,r,b,t,-.61,ink);
  for(const [x,y] of [[l+.06,middle-.03],[middle+.03,r-.06]])face(x,y,b+.05,t-.05,-.595,steel);
  face(seam-a,L,-1.2,eave-.12,.016,blue);
  for(const x of [seam-a,-1.86-a,-a,L-.05])box(x-.035,x+.035,-.44,eave-.095,.02,.07,trim);
  box(0,L,eave-.12,eave,-.08,.085,ink);
}
export function renderYardWing66(b,builder,base,dem,grid){
  if(!b.yardWing66||b.i!==4428||b.c!=='garage'||b.h!==eave||b.rf?.m!=='shed'||
     b.surveyRidge!==top||b.ho?.length||!same(b.p,outline))return false;
  grid.addPolygon(b.p);
  for(let i=0;i<b.p.length;i++){
    const wall=localFacade47(b,i,builder,base);
    if(i===0)frontage(wall,base,u=>dem.surfaceAt(...wall.at(u,0))-base);
    else wall.face(0,wall.L,-2,eave,0,cream);
  }
  // The roof profile rises 0.9 m towards the deep transverse seam.
  // Show the exposed flashing above the next, lower roof on its right.
  const front=localFacade47({p:source},1,builder,base);
  for(const [v,normal] of [[0,wall.n],[depth,wall.n.map(q=>-q)]]){
    const xyz=[front.p(bay,eave,v),front.p(seam,eave,v),front.p(seam,top,v)];
    if(v===depth)xyz.reverse();
    builder.addTri('plasterClean',...xyz,[0,0],[1,0],[1,1],normal,steel);
  }
  front.side(seam,eave,top,depth,0,1,steel);
  function roof(q,heights,key,col){
    const pos=q.map(([x,z],i)=>[x,base+heights[i],z]);
    for(const ix of [[0,1,2],[0,2,3]]){
      const ps=ix.map(i=>pos[i]);
      builder.addTri(key,...ps,...ps.map(([x,,z])=>[x/3,z/3]),[0,1,0],col,true);
    }
  }
  const flat=[eave,eave,eave,eave],slope=[eave,top,top,eave];
  // The rear part of the high bay is silver, the near part is red.
  const s=at(seam,-3.65),t=at(bay,-4.12);
  roof([p0,p1,m,n],flat,'burgundyRoof');
  roof([p1,p2,s,t],slope,'burgundyRoof');
  roof([t,s,k,m],slope,'roofFlatWhite');
  roof([p2,p3,f,g],flat,'burgundyRoof');
  roof([p3,source[2],source[3],e],flat,'roofBitumen');
  return true;
}
