import earcut from 'earcut';
import homes from '../data/sobotka-homes.json' with {type:'json'};
import access from '../data/sobotka-access.json' with {type:'json'};

// Run before surveyHeights. Keep calibrated elevations, wall footprints and
// IDs in the normal pipeline, including subsequent edits to cornice heights.
// Projected MV SR address points for Sobôtka 92–99, in metres along the
// western elevation from its first vertex. These approximate the two
// accesses on each matching block. The registered points are up to 2 m
// behind the facade, so the numbers describe axes, not surveyed thresholds.
const slabAccess = {
  6059: [3,9.2,23.8],
  6232: [3,9.3,24.6],
  6244: [2,9.1,24.7],
  6312: [3,8.5,25.2],
};

export function prepareSobotkaHomes(models) {
  for (const b of models) {
    const plan = homes[b.i];
    if (!plan || b.c !== 'house' || !b.west) continue;
    const registration=access[b.i];
    if(registration)b.sobotkaAccess=registration;
    if (registration?.axes) {
      b.houseEntry=Object.keys(registration.axes).map(Number);
      b.homeDoors=registration.axes;
    } else if (slabAccess[b.i]) {
      const [edge,...positions] = slabAccess[b.i];
      b.houseEntry = [edge];
      b.homeDoors = {[edge]:positions};
    } else if (plan.sections) {
      // The stepped rows have a common one-access-per-section plan.
      // Centred axes agree with the address points on the two long rows.
      b.houseEntry = plan.entry;
      b.homeDoors = {};
      for (const edge of plan.entry) {
        const [x,z] = b.p[edge], [a,c] = b.p[(edge+1)%b.p.length];
        b.homeDoors[edge] = [Math.hypot(a-x,c-z)/2];
      }
    } else if (plan.entry) b.houseEntry = plan.entry;
    if (plan.rgb) {
      b.r = plan.material;
      b.orthoRoofRgb = plan.rgb;
    }
    if (plan.flat) b.rf = {m:'flat'};
    else if (plan.faces || plan.gable) b.rf = {m:'hip',e:plan.eaves || b.p};
    // The footprint-based slope can consume most of a low measured
    // building. Retain the BU top and cap the estimated rise so that
    // a ground-level entrance and lintel still fit below the cornice.
    if(registration?.top && b.rf.m==='hip'){
      const peak=registration.top-Math.max(0,b.yg-b.y0);
      if(peak>4 && peak-hipRise(b.rf.e)<2.55)
        b.westRise=Number((peak-2.85).toFixed(2));
    }
  }
}

// Match the hip allowance subtracted in surveyHeights from measured tops.
function hipRise(pts) {
  let length = 0, tx, tz;
  for (const [j,[x,z]] of pts.entries()) {
    const [a,c] = pts[(j+1)%pts.length];
    const d = Math.hypot(a-x,c-z);
    if (d>length) { length=d; tx=(a-x)/d; tz=(c-z)/d; }
  }
  const span = (u,v) => {
    const values=pts.map(([x,z])=>x*u+z*v);
    return Math.max(...values)-Math.min(...values);
  };
  return Math.min(3.2, Math.max(1.45, Math.min(span(tx,tz),span(-tz,tx))*.24));
}

function surface(builder, key, vertices, uv, rgb) {
  const indices=earcut(vertices.flatMap(([x,,z])=>[x,z]));
  for(let i=0;i<indices.length;i+=3) {
    const [a,b,c]=indices.slice(i,i+3);
    builder.addTri(key,vertices[a],vertices[b],vertices[c],uv[a],uv[b],uv[c],[0,1,0],rgb,true);
  }
}

// One UV frame per plane, including faces with several different ridge
// heights. Tile rows follow the edge, with the second coordinate measured
// on the slope, so the scale and phase agree across triangle boundaries.
function slope(builder, key, vertices, rgb) {
  const [[x,y,z],[a,,c]]=vertices;
  const length=Math.hypot(a-x,c-z), tx=(a-x)/length,tz=(c-z)/length;
  const uv=vertices.map(([px,py,pz])=>[
    ((px-x)*tx+(pz-z)*tz)/3.2, Math.hypot((px-x)*tz-(pz-z)*tx,py-y)/3.2
  ]);
  surface(builder,key,vertices,uv,rgb);
}

function rim(builder, ring, y, top, material) {
  for(const [j,[x,z]] of ring.entries()) {
    const [a,c]=ring[(j+1)%ring.length], length=Math.hypot(a-x,c-z);
    const u=length/4, v=top-y;
    builder.addQuad(material,[x,y,z],[a,y,c],[a,top,c],[x,top,z],
      [0,0],[u,0],[u,v],[0,v],[(z-c)/length,0,(a-x)/length]);
  }
}

export function renderSobotkaHome(b,yTop,builder,key,rgb) {
  const plan=homes[b.i];
  if (!plan || b.c!=='house' || !b.west) return false;
  const pts=b.p;
  if (b.rf?.m==='flat' && plan.sections) {
    // All four rows share the measured plan, with each membrane sampled
    // independently. The interior joints reuse the exact same vertices.
    for(const [part,color] of plan.sections) {
      const corners=part.map(j=>[pts[j][0],yTop+.08,pts[j][1]]);
      surface(builder,key,corners,corners.map(([x,,z])=>[x/5,z/5]),color.map(c=>c/1000));
    }
    rim(builder,pts,yTop,yTop+.42,'trimWhite');
    return true;
  }
  // An official low height may have ruled out a pitched roof entirely.
  if(b.rf?.m!=='hip' || (!plan.faces && !plan.gable)) return false;
  const edge=b.rf.e || pts;
  const rise=b.westRise ?? b.rise ?? hipRise(edge);
  if (plan.gable) {
    const ring=plan.gableEdge ? [...pts.slice(1),pts[0]] : pts;
    const e=ring.map(([x,z])=>[x,yTop,z]);
    const tip=(a,c)=>[(a[0]+c[0])/2,yTop+rise,(a[2]+c[2])/2];
    const left=tip(e[0],e[1]), right=tip(e[2],e[3]);
    slope(builder,key,[e[1],e[2],right,left],rgb);
    slope(builder,key,[e[3],e[0],left,right],rgb);
    for(const [j,peak] of [[0,left],[2,right]]) {
      const [x,z]=ring[j],[a,c]=ring[j+1], length=Math.hypot(a-x,c-z);
      builder.addTri('plasterClean',e[j],e[j+1],peak,[0,0],[length/10,0],[length/20,rise/10],
        [(z-c)/length,0,(a-x)/length],[.82,.74,.63]);
    }
    return true;
  }
  const lip=plan.eaves ? .11 : 0;
  if (lip) rim(builder,edge,yTop,yTop+lip,'anthraciteMetal');
  const vertices=edge.map(([x,z])=>[x,yTop+lip,z]).reverse();
  for(const [x,z,t] of plan.ridges) vertices.push([x,yTop+lip+t*(rise-lip),z]);
  for(const face of plan.faces) slope(builder,key,face.map(i=>vertices[i]),rgb);
  return true;
}

// Only generated bays are filtered. A registered opening, if added to the
// survey later, is stronger evidence than the current land-use record.
export function sobotkaBays(b,edge,bays) {
  const limits=b.sobotkaAccess;
  if (!limits) return bays;
  const blocked=limits.blocked?.[edge] ?? [];
  return bays.filter(bay=>bay.source!=='model' || (!limits.ancillary &&
    !blocked.some(([l,r])=>bay.r>l && bay.l<r)));
}
