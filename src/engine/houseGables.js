import gables from '../data/house-gables.json' with {type:'json'};

// Only the default hip branch calls this renderer. Heights still belong
// to the regular survey pipeline and remain editable in the inspector.
export function renderHouseGable(b,yTop,builder,pitchTriangle,wallRgb) {
  if(b.c!=='house')return false;
  return renderGable(gables[b.i],b,yTop,builder,pitchTriangle,wallRgb);
}

export function renderGable(review,b,yTop,builder,pitchTriangle,wallRgb){
  if(!review || b.rf?.m!=='hip' || b.airborneRoof ||
      b.zbgis || b.square || b.sectionEave || b.p.length!==4 || b.rf.e?.length!==4) return false;
  const edge=b.rf.e;
  let length=0,tx,tz;
  for(const [j,[x,z]] of edge.entries()){
    const [a,c]=edge[(j+1)%4], len=Math.hypot(a-x,c-z);
    if(len>length){length=len;tx=(a-x)/len;tz=(c-z)/len;}
  }
  const span=(dx,dz)=>{
    const values=edge.map(([x,z])=>x*dx+z*dz);
    return Math.max(...values)-Math.min(...values);
  };
  // Match exactly the hip allowance subtracted in surveyHeights.
  const rise=b.rise ?? Math.min(3.2,Math.max(1.45,Math.min(span(tx,tz),span(-tz,tx))*.24));
  const e=edge.map(([x,z])=>[x,yTop,z]);
  const ridge=[];
  // The chosen edge and its opposite are eaves. Extend the ridge to
  // both gable ends and close the walls behind the projecting verge.
  for(const j of [review.edge+1,(review.edge+3)%4]){
    const next=(j+1)%4;
    const [x,z]=b.p[j], [a,c]=b.p[next], len=Math.hypot(a-x,c-z);
    const left=e[j],right=e[next];
    const peak=[(left[0]+right[0])/2,yTop+rise,(left[2]+right[2])/2];
    ridge.push(peak);
    const n=[(z-c)/len,0,(a-x)/len];
    const width=Math.hypot(right[0]-left[0],right[2]-left[2]);
    const dy=Math.max(0,1-len/width)*rise;
    const p=[x,yTop+dy,z],q=[a,yTop+dy,c];
    if(dy>.0001)builder.addQuad('plasterClean',[x,yTop,z],[a,yTop,c],q,p,
      [0,0],[len/4.2,0],[len/4.2,dy/4.2],[0,dy/4.2],n,wallRgb);
    const tip=[(x+a)/2,yTop+rise,(z+c)/2];
    builder.addTri('plasterClean',p,q,tip,
      [0,dy/4.2],[len/4.2,dy/4.2],[len/8.4,rise/4.2],n,wallRgb);
    // Keep the edge sheet flush with each measured slope. The sheet
    // thickness is a visual approximation, not a measured wall height.
    const bottom=([x,y,z])=>[x,y-.085,z];
    const depth=(peak[0]-tip[0])*n[0]+(peak[2]-tip[2])*n[2];
    for(const [u,v,innerU,innerV] of [[left,peak,p,tip],[peak,right,tip,q]]){
      builder.addQuad('anthraciteMetal',bottom(u),bottom(v),v,u,
        [0,0],[width/4,0],[width/4,.085],[0,.085],n);
      // The generic level soffit covers the eaves only. Seal the
      // inclined strip under each verge back to the plaster triangle.
      if(depth>.025)builder.addQuad('roofSoffit',bottom(u),bottom(v),
        bottom(innerV),bottom(innerU),[0,0],[width/4,0],[width/4,depth],[0,depth],[0,-1,0]);
    }
  }
  for(const [k,end] of [[review.edge,0],[review.edge+2,1]]){
    const l=e[k],r=e[(k+1)%4];
    pitchTriangle(l,r,ridge[end]);
    pitchTriangle(l,ridge[end],ridge[1-end]);
  }
  return true;
}
