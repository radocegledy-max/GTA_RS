// The INSPIRE BU heights are measured above the lowest point on the
// ground. OSM supplies outlines only for the other two structures.
// Preserve the footprint, edge order and ID used by parcels and collision.
const sites = {
  6183: {ref:'bu/502D0178-F817-47C4-B58E-A3A4309994D7', shape:'splitRow', top:4},
  6186: {ref:'bu/52064507-8C3E-454E-BBA5-D2A88D788555', shape:'service', top:2},
  6309: {ref:'bu/928D94D1-DCB7-4337-BDE7-09941418115C', shape:'barrel', top:5, rise:1.55},
  6433: {ref:'bu/E446C55D-0AA0-4C19-BA1F-9A6A2ABE28DC', shape:'tank', top:3},
  // v54: the three tanks reach 12.5–12.7 m above the ground in the airborne scan (was an estimated 5.4 m).
  6481: {ref:'osm/109512657', shape:'row', proxy:12.6},
  6511: {ref:'osm/62071344', shape:'ring', proxy:.9},
};

export function prepareSobotkaUtilities(models) {
  for (const b of models) {
    const site=sites[b.i];
    if (!site || b.west!==site.ref) continue;
    b.sobotkaUtility=site.shape;
    b.c=site.shape==='service' ? 'civic' : site.shape==='splitRow' ? 'commercial' : 'industrial';
    b.rf={m:'flat'};
    b.w='plasterClean';
    b.r=site.shape==='service' ? 'roofBitumen' : 'plasterClean';
    // The top face belongs to this mesh. Do not add a generic parapet.
    b.rise=b.westRise=site.rise??0;
    if(site.shape==='barrel')b.rf={m:'barrel',e:b.p};
    delete b.orthoRoofRgb;
    delete b.homeDoors;
    delete b.houseEntry;
    delete b.garageEntry;
    if (site.top!=null) {
      b.h=site.top-Math.max(0,b.yg-b.y0)-b.rise;
      b.calibrated=true;
    } else if (!b.calibrated && !b.estimate) {
      b.h=site.proxy;
    }
  }
}

function centre(p) {
  return p.reduce(([a,b],[x,z])=>[a+x/p.length,b+z/p.length],[0,0]);
}

// Convex, clockwise outer rings in local XZ. Keep metric UVs continuous
// around a cylinder. Inner faces of the open rim point the other way.
export function band(builder,p,low,high,key,rgb,inside=false) {
  let s=0;
  for (let j=0;j<p.length;j++) {
    const [x,z]=p[j], [u,v]=p[(j+1)%p.length];
    const d=Math.hypot(u-x,v-z), n=(inside?-1:1)/d;
    const t=s+d/3, h=(high-low)/3;
    builder.addQuad(key,[x,low,z],[u,low,v],[u,high,v],[x,high,z],
      [s,0],[t,0],[t,h],[s,h],[(z-v)*n,0,(u-x)*n],rgb);
    s=t;
  }
}

export function cap(builder,p,y,key,rgb,hole) {
  const [x,z]=centre(p);
  const point=([a,b])=>[a,y,b], uv=([a,b])=>[(a-x)/3,(b-z)/3];
  for (let j=0;j<p.length;j++) {
    const k=(j+1)%p.length, a=p[j], b=p[k];
    if (hole) {
      const c=hole[k],d=hole[j];
      builder.addQuad(key,point(a),point(b),point(c),point(d),uv(a),uv(b),uv(c),uv(d),[0,1,0],rgb);
    } else {
      builder.addTri(key,point(a),point(b),[x,y,z],uv(a),uv(b),[0,0],[0,1,0],rgb);
    }
  }
}

export function renderSobotkaUtilities(b,builder,dem) {
  const p=b.p, base=b.yg+.14, top=base+b.h;
  const bottom=Math.min(b.y0,...p.map(([x,z])=>dem.heightAt(x,z)))-.35;
  const shell='plasterClean', concrete=[.48,.46,.41];
  if (b.sobotkaUtility==='barrel')return sobotkaBarrel(builder,p,bottom,top,b.rise);
  if (b.sobotkaUtility==='splitRow')return sobotkaRow(builder,p,bottom,top);
  if (b.sobotkaUtility==='ring') {
    // OSM abandoned=yes. In Ortofotomozaika SR (GKÚ Bratislava, NLC)
    // soil and vegetation show through the entire 15.5 m circular outline.
    // Only the perimeter survives. Wall thickness and height are proxies.
    const [cx,cz]=centre(p);
    const inner=p.map(([x,z])=>{
      const step=.26/Math.hypot(x-cx,z-cz);
      return [x-step*(x-cx),z-step*(z-cz)];
    });
    band(builder,p,bottom,top,shell,concrete);
    band(builder,inner,bottom,top,shell,[.32,.30,.25],true);
    cap(builder,p,top,shell,[.6,.59,.56],inner);
    return;
  }
  if (b.sobotkaUtility==='row') {
    // Three pale circular tops on the narrow N–S pad in the same ortho.
    // The 12.3 x 3.55 m cadastral envelope constrains diameter and spacing.
    const [cx,cz]=centre(p), dx=p[2][0]-p[1][0], dz=p[2][1]-p[1][1];
    const radius=.46*Math.hypot(p[1][0]-p[0][0],p[1][1]-p[0][1]);
    const foot=base+.23;
    band(builder,p,bottom,foot,'plinthArch');
    cap(builder,p,foot,'plinthArch');
    const tints=[[.69,.62,.44],[.7,.58,.34],[.51,.49,.43]];
    for (const [j,rgb] of tints.entries()) {
      const t=(j-1)*.35;
      const circle=Array.from({length:32},(_,k)=>{
        const angle=-k*Math.PI/16;
        return [cx+dx*t+radius*Math.cos(angle),cz+dz*t+radius*Math.sin(angle)];
      });
      band(builder,circle,foot,foot+.09,'anthraciteMetal');
      band(builder,circle,foot+.09,top-.065,shell,rgb);
      band(builder,circle,top-.065,top,'pavilionRoof');
      cap(builder,circle,top,shell,rgb);
    }
    return;
  }
  // BU storageTank has a square surveyed footprint. Retain that geometry
  // rather than inferring a cylinder. The small publicServices enclosure
  // has no confirmed doors or openings in the available imagery.
  const tank=b.sobotkaUtility==='tank';
  const colour=tank ? [.4,.34,.31] : concrete;
  band(builder,p,bottom,base+.18,'plinthArch');
  band(builder,p,base+.18,top-.12,shell,colour);
  band(builder,p,top-.12,top,tank?'plinthArch':'anthraciteMetal');
  cap(builder,p,top,tank?shell:'roofBitumen',tank?colour:undefined);
}

// C 2841/20. All three GKÚ/NLC orthophoto cycles show a curved roof
// across the short ends and a bright canopy on the east wall. BU gives
// 5 m at the crown. The curvature and canopy height are estimates.
// There is no street image to support placing doors or windows here.
function sobotkaBarrel(builder,p,bottom,eave,rise){
  const [a,b,c,d]=p;
  const length=Math.hypot(c[0]-b[0],c[1]-b[1]);
  const span=Math.hypot(a[0]-b[0],a[1]-b[1]);
  const radius=span*span/(8*rise)+rise/2;
  const lerp=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t);
  const xz=(u,v)=>lerp(lerp(a,b,u),lerp(d,c,u),v);
  const point=([x,z],y)=>[x,y,z];
  const h=t=>t===0||t===1 ? eave : eave+rise-(radius-Math.sqrt(radius**2-(span*(t-.5))**2));
  const wall=[.55,.54,.50],key='plasterClean';
  band(builder,p,bottom,eave,key,wall);
  const normal=[(a[1]-b[1])/span,0,(b[0]-a[0])/span];
  for(let i=0;i<16;i++){
    const u=i/16,v=(i+1)/16,y=h(u),z=h(v);
    const left=s=>point(xz(u,s),y),right=s=>point(xz(v,s),z);
    builder.addQuad(key,left(0),right(0),right(1),left(1),
      [u*4,0],[v*4,0],[v*4,8],[u*4,8],[0,1,0],[.32,.32,.29],true);
    for(const s of [0,1]){
      builder.addTri(key,left(s),right(s),point(xz(.5,s),eave),
        [u*4,(y-eave)/3],[v*4,(z-eave)/3],[2,0],s?normal.map(n=>-n):normal,wall);
    }
  }
  // Estimate the projection relative to the photographed eave rather
  // than shifting the BU walls by the parallax of the elevated roof.
  const at=(s,t)=>xz(1+t/span,s/length);
  const cover=[at(11.25,0),at(11.25,1.65),at(15.5,1.65),at(15.5,0)];
  band(builder,cover,eave-.18,eave-.10,'anthraciteMetal');
  cap(builder,cover,eave-.10,'pavilionRoof');
  const [l,r,q,w]=cover.map(pt=>point(pt,eave-.18));
  builder.addQuad('roofSoffit',l,r,q,w,[0,0],[1,0],[1,1],[0,1],[0,-1,0]);
}

// ZBGIS C 2849/101–102, /104–108, /123, /129 on the west side and 2848/4–11
// on the east. There are nine and eight parcels respectively. Fifteen
// MV SR address points lie in the two rows. Only the roof sheet changes
// are resolved in GKÚ/NLC Ortofoto_hres. No generic shop windows, signs,
// assumed gates or residential entrances on the unseen ground-floor walls.
const westStops=[0,3.10,6.50,9.80,13.10,16.50,19.80,23.10,26.40,30.46];
const eastStops=[0,3.80,7.50,11.30,15.10,18.90,22.70,26.50,30.46];
const white=[.82,.86,.86],grey=[.22,.26,.28],slate=[.115,.13,.14];
const westSheets=[grey,white,grey,white,grey,grey,grey,slate,slate];
const eastSheets=[white,white,[.91,.94,.95],[.91,.94,.95],[.91,.94,.95],[.91,.94,.95],
  [.55,.61,.64],[.55,.61,.64]];

// Roof-edge survey Building.2618087 on C 2848/12 and /17, 40.51 m².
// The red sheet abuts the north-east corner. Only a roof is evidenced,
// with no measured elevation. Align the sheet to the existing eave as a
// visual estimate. Keep the BU wall ring, collisions and height unchanged.
const returnRoof=[[-2235.2596,-684.4695],[-2234.5025,-676.7528],
  [-2233.449,-676.8598],[-2229.303,-677.2633],[-2230.06,-684.98],[-2234.8125,-684.5179]];
function sobotkaRow(builder,p,bottom,top){
  const lerp=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t);
  const at=(u,v)=>lerp(lerp(p[0],p[1],u),lerp(p[3],p[2],u),v/30.46);
  const base=[.51,.50,.47],trim=[.27,.28,.28];
  band(builder,p,bottom,top-.10,'plasterClean',base);
  band(builder,p,top-.10,top,'anthraciteMetal');
  for(const [left,right,stops,sheets] of [[8.20/14.21,1,westStops,westSheets],[0,8.20/14.21,eastStops,eastSheets]]){
    for(let i=0;i<sheets.length;i++){
      const lo=stops[i],hi=stops[i+1];
      cap(builder,[at(left,lo),at(right,lo),at(right,hi),at(left,hi)],top,'plasterClean',sheets[i]);
      if(!i)continue;
      // A narrow joint denotes the cadastral split. It does not imply
      // any measured opening width, depth or colour.
      const west=right===1,u=west?1.001:-.001;
      const a=at(u,lo+(west?-.025:.025)),b=at(u,lo+(west?.025:-.025));
      const len=Math.hypot(b[0]-a[0],b[1]-a[1]);
      builder.addQuad('plasterClean',[a[0],bottom,a[1]],[b[0],bottom,b[1]],
        [b[0],top-.1,b[1]],[a[0],top-.1,a[1]],[0,0],[.02,0],[.02,1],[0,1],
        [(a[1]-b[1])/len,0,(b[0]-a[0])/len],trim);
    }
  }
  band(builder,returnRoof,top-.085,top,'anthraciteMetal');
  cap(builder,returnRoof,top,'plasterClean',[.50,.205,.157]);
  const c=centre(returnRoof);
  for(let i=0;i<returnRoof.length;i++){
    const a=returnRoof[i],b=returnRoof[(i+1)%returnRoof.length];
    const pt=([x,z])=>[x,top-.085,z];
    builder.addTri('roofSoffit',pt(b),pt(a),pt(c),[0,0],[1,0],[.5,1],[0,-1,0]);
  }
}
