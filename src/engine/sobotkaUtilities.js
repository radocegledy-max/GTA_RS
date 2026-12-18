// The INSPIRE BU heights are measured above the lowest point on the
// ground. OSM supplies outlines only for the other two structures.
// Preserve the footprint, edge order and ID used by parcels and collision.
const sites = {
  6186: {ref:'bu/52064507-8C3E-454E-BBA5-D2A88D788555', shape:'service', top:2},
  6433: {ref:'bu/E446C55D-0AA0-4C19-BA1F-9A6A2ABE28DC', shape:'tank', top:3},
  6481: {ref:'osm/109512657', shape:'row', proxy:5.4},
  6511: {ref:'osm/62071344', shape:'ring', proxy:.9},
};

export function prepareSobotkaUtilities(models) {
  for (const b of models) {
    const site=sites[b.i];
    if (!site || b.west!==site.ref) continue;
    b.sobotkaUtility=site.shape;
    b.c=site.shape==='service' ? 'civic' : 'industrial';
    b.rf={m:'flat'};
    b.w='plasterClean';
    b.r=site.shape==='service' ? 'roofBitumen' : 'plasterClean';
    // The top face belongs to this mesh. Do not add a generic parapet.
    b.rise=0;
    b.westRise=0;
    delete b.orthoRoofRgb;
    delete b.homeDoors;
    delete b.houseEntry;
    delete b.garageEntry;
    if (site.top!=null) {
      b.h=site.top-Math.max(0,b.yg-b.y0);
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
function band(builder,p,low,high,key,rgb,inside=false) {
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

function cap(builder,p,y,key,rgb,hole) {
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
