// RS_2774. A continuous road surface and ceiling can be followed for
// 7.94 m from photo 2774_12 to the courtyard. The jambs on the street
// edge lie 21.1 and 25.6 m from corner 12. The rear opening meets p6.
// The ceiling returns are 4.20 to 4.36 m above the model datum.
const beam=4.2;
export function civicOpening56(b,i){
  if(b.i!==2774||b.c!=='commercial'||b.h<beam+.3||b.p.length!==16)return null;
  return i===12?[21.13,25.58,beam]:i===6?[0,4.46,beam]:null;
}

export function civicPassage56(b,builder,grid){
  const front=civicOpening56(b,12),rear=civicOpening56(b,6);
  if(!front||!rear)return null;
  const p=b.p,top=b.yg+.14+beam;
  const along=(i,d)=>{
    const [x,z]=p[i],[a,c]=p[i+1],scale=d/Math.hypot(a-x,c-z);
    return [x+(a-x)*scale,z+(c-z)*scale];
  };
  const l=along(12,front[0]),r=along(12,front[1]),a=p[6],c=along(6,rear[1]);
  grid.addPolygon([...p.slice(0,7),r,...p.slice(13)]);
  grid.addPolygon([c,...p.slice(7,13),l]);
  grid.addCeiling?.([l,r,a,c],top);
  const at=([x,z],h=top)=>[x,h,z];
  const wall=(s,t)=>{
    const dx=t[0]-s[0],dz=t[1]-s[1],L=Math.hypot(dx,dz);
    const strip=(y0,y1,color)=>builder.addQuad('plasterClean',at(s,y0),at(t,y0),at(t,y1),at(s,y1),
      [0,0],[L/3,0],[L/3,(y1-y0)/3],[0,(y1-y0)/3],[-dz/L,0,dx/L],color);
    strip(b.y0-2.5,b.yg+1.04,[.19,.2,.21]);
    strip(b.yg+1.04,top,[.53,.54,.56]);
  };
  wall(a,r);
  wall(l,c);
  builder.addQuad('plasterClean',at(l),at(r),at(a),at(c),[0,0],[1,0],[1,2],[0,2],[0,-1,0],[.5,.51,.52]);
  return {limits:i=>civicOpening56(b,i)};
}
