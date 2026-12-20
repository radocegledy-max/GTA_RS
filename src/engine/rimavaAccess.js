import {renderCourt158} from './novomeskeho158.js';
import {novomeskehoStair71} from './estateFacades71.js';
import {renderRimavaCovers} from './rimavaCovers.js';
import {renderStairs} from './blockStairs.js';

// SRF1 horizontal sections through the two long slabs, checked against
// GKÚ/NLC ortho 2024. The 23 paired stair approaches project beyond the
// wall at street level. At Y=8…20 m the scan continues across their axes
// in the plane of the adjacent bays. Do not extrude the steps to the roof.
//
// Source indices identify the wide window bays either side of each flight.
// Keep the original survey polygon for editing and every original index.
// The renderer gets a separate wall ring plus the solid stair footprints.
const slabs={
  2309:[33,[5,9,13,17],[20,26,30,3]],
  2310:[87,[74,78,82,86,3,7,11,15,19],[21,28,34,40,46,52,58,64,71]],
  2350:[106,[81,85,89,93,97,101,105,3,7,11,15,19,23],
            [25,30,34,38,42,46,51,56,61,66,70,75,79]]
};

export function rimavaShell(b){
  const source=slabs[b.i];
  if(!source || b.rimavaFlights || b.p?.length!==source[0] ||
      b.series?.family!=='Sídlisko Rimava' || b.series.rooms?.length!==source[1].length-1)return b;
  const p=b.p.slice(),n=p.length;
  const flights=[];
  for(const [which,panels] of source.slice(1).entries()){
    const courtyard=which===1;
    for(let i=1;i<panels.length;i++){
      const left=(panels[i-1]+1)%n,right=panels[i];
      const count=(right-left+n)%n;
      const [x,z]=p[left],[X,Z]=p[right];
      const span=Math.hypot(X-x,Z-z);
      if(span<1.36||span>5.1||count<2)return b;
      // Preserve the registered bay endpoints. All intervening segments
      // belong to the same unobstructed strip in the upper-storey scan.
      for(let j=1;j<count;j++){
        const k=(left+j)%n;
        if(b.series.edges[k]?.windows?.length || (b.f?.[k]&1))return b;
        p[k]=[x+(X-x)*j/count,z+(Z-z)*j/count];
      }
      const tx=(X-x)/span,tz=(Z-z)/span;
      flights.push({x:(x+X)/2,z:(z+Z)/2,tx,tz,span,courtyard,left,right});
    }
  }
  return {...b,p,rimavaFlights:flights};
}

// Rise and tread depths in metres relative to the foot of the flight.
// The 1062 south approach climbs from +0.3 m at 3.8 m to +2.1 m on the
// landing. The opposite flight rises only about 0.7 m. The 1065 sections
// have corresponding levels of about 1.8 and 0.9 m. Counts, handrails
// and trim are estimates based on those measured slopes.
function profile(orange,courtyard){
  if(courtyard)return orange?[1.79,11,1.08,.28]:[2.06,12,1.09,.28];
  return orange?[.85,5,.88,.29]:[.67,4,.93,.29];
}

export function renderRimavaAccess(b,dem,builder,grid,addDoor,trim,frame,iron){
  if(!b.rimavaFlights)return;
  for(const flight of b.rimavaFlights){
    const {x,z,tx,tz,span,courtyard,profile71}=flight;
    const nx=-tz,nz=tx,angle=Math.atan2(nx,nz);
    const [rise,count,lip,run]=profile71??profile(b.i===2350,courtyard);
    const foot=lip+(count-1)*run,half=profile71?.[4]??(courtyard?Math.min(1.46,span*.45):.86);
    const at=(u,d)=>dem.surfaceAt(x+tx*u+nx*d,z+tz*u+nz*d);
    const ground=at(0,foot),base=ground+rise;
    const bottom=Math.min(ground,at(0,0),at(-half,foot),at(half,foot),at(-half,lip),at(half,lip))-.18;
    const stairs={base,ground,count,step:rise/count,run,half,back:0,lip,foot,bottom};
    const box=(pool,u,y,d,w,h,depth)=>pool.pushBox(x+tx*u+nx*d,y,z+tz*u+nz*d,w,h,depth,angle);
    renderStairs(stairs,0,box,trim,frame,iron,builder,grid,[x,z],[tx,tz],0);
    renderRimavaCovers(b,builder,stairs,x,z,tx,tz,courtyard);
    if(profile71)novomeskehoStair71(flight,builder,b,box,trim);
    addDoor(x,base,z,nx,nz,tx,tz,angle,1.04,2.16);
  }
  if(b.court158)renderCourt158(b,dem,builder,grid,addDoor);
}
