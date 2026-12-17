// Use original footprints to include landmarks modelled outside the city mesh.
// Only nearby, nearly parallel frontages can extend the back of a sidewalk.
export function frontageWidths(buildings) {
  const edges = new Map(), cell = 24, reach = 3.45;
  for (const { p } of buildings) {
    for (let i = 0; i < p.length; i++) {
      const [x,z] = p[i], [u,v] = p[(i+1)%p.length];
      const length = Math.hypot(u-x,v-z);
      if (length < 3) continue;
      const wall = { x,z, dx:(u-x)/length, dz:(v-z)/length, length };
      for (let a = Math.floor((Math.min(x,u)-reach)/cell); a <= (Math.max(x,u)+reach)/cell; a++) {
        for (let b = Math.floor((Math.min(z,v)-reach)/cell); b <= (Math.max(z,v)+reach)/cell; b++) {
          const key = a*1024+b;
          if (!edges.has(key)) edges.set(key,[]);
          edges.get(key).push(wall);
        }
      }
    }
  }
  return (x,z,nx,nz,standard) => {
    const nearby = edges.get(Math.floor(x/cell)*1024+Math.floor(z/cell));
    if (!nearby) return standard;
    let nearest = Infinity;
    for (const wall of nearby) {
      const {dx,dz} = wall;
      const det = nx*dz - nz*dx;
      if (Math.abs(det)<.92) continue;
      const wx = wall.x-x, wz = wall.z-z;
      const distance = (wx*dz-wz*dx)/det;
      if (distance<=0 || distance>=nearest || distance>reach) continue;
      const along = (wx*nz-wz*nx)/det;
      if (along>=-.15 && along<=wall.length+.15) nearest = distance;
    }
    // Hide the seam inside the plinth. Surveyed walls can sit up to 12 cm
    // behind the rounded OSM coordinates at the Hatvaniho corner.
    return nearest < Infinity ? Math.max(standard,nearest+.13) : standard;
  };
}

// A closed lip along the exposed back edge and ends of each run prevents
// daylight under the pavers, even at driveways and changes of grade.
export function addSidewalk(builder, dem, road, curb, outer, distances, bridges, blocked) {
  const up = [0,1,0];
  const base = p => [p[0],dem.heightAt(p[0],p[2])-.24,p[2]];
  const edge = (a,b,away) => {
    const dx = a[0]-away[0], dz = a[2]-away[2];
    const length = Math.hypot(dx,dz) || 1;
    builder.addQuad('sidewalk',a,b,base(b),base(a),
      [0,0],[1,0],[1,.3],[0,.3],[dx/length,0,dz/length],null,true);
  };
  const closed = (r,a,b) => blocked(r[0],r[2],-.001) || blocked(a[0],a[2]) || blocked(b[0],b[2])
    || blocked((a[0]+b[0])*.5,(a[2]+b[2])*.5);
  const mid = (a,b) => [(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5];
  const cap = (a,b,c,other) => {
    edge(a,b,other);
    edge(b,c,other);
  };
  let end = null;
  const finish = () => {
    if (end) cap(...end);
    end = null;
  };
  function section(a,b,c,d,e,f,u,v,lift,startBlocked,endBlocked,depth=0) {
    // Refine only where a crossing cuts this strip, instead of dropping
    // nearly two metres of pavement on either side of every junction.
    if (startBlocked && endBlocked) { finish(); return; }
    const l = mid(a,d), m = mid(b,e), n = mid(c,f);
    const middleBlocked = closed(l,m,n);
    if (startBlocked || endBlocked || middleBlocked) {
      if (depth>=4) { finish(); return; }
      const t = (u+v)*.5;
      section(a,b,c,l,m,n,u,t,lift,startBlocked,middleBlocked,depth+1);
      section(l,m,n,d,e,f,t,v,lift,middleBlocked,endBlocked,depth+1);
      return;
    }
    if (!end && !lift) cap(a,b,c,d);
    builder.addQuad('sidewalk',a,d,e,b,[0,u],[0,v],[.15,v],[.15,u],up);
    const w0 = Math.hypot(c[0]-b[0],c[2]-b[2])/1.5;
    const w1 = Math.hypot(f[0]-e[0],f[2]-e[2])/1.5;
    builder.addQuad('sidewalk',b,e,f,c,[0,u*2.4],[0,v*2.4],[w1,v*2.4],[w0,u*2.4],up);
    // Bridge decks have their own parapets, and must stay open below.
    if (!lift) edge(c,f,b);
    end = lift ? null : [d,e,f,a];
  }
  let cut = closed(road[0],curb[0],outer[0]);
  for (let i=0; i+1<road.length; i++) {
    const j=i+1, next=closed(road[j],curb[j],outer[j]);
    if (Math.abs(road[i][0])<1960 && Math.abs(road[i][2])<1960) {
      section(road[i],curb[i],outer[i],road[j],curb[j],outer[j],
        distances[i],distances[j],bridges[i]||bridges[j],cut,next);
    } else finish();
    cut = next;
  }
  finish();
}
