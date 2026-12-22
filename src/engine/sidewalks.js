import {inWorld} from './worldBounds.js';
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
export function addSidewalk(builder, dem, road, curb, outer, distances, bridges, blocked, onEnd, lamps, halfWidth = 0) {
  const up = [0,1,0];
  const base = (p, minDrop = null) => {
    const g = dem.heightAt(p[0], p[2]) - 0.24;
    return [p[0], minDrop !== null ? Math.max(g, minDrop) : g, p[2]];
  };
  const edge = (a, b, away, minDrop = null) => {
    const dx = a[0]-away[0], dz = a[2]-away[2];
    const length = Math.hypot(dx,dz) || 1;
    const ba = base(a, minDrop), bb = base(b, minDrop);
    const span = Math.max(0.15, Math.hypot(b[0]-a[0], b[2]-a[2]));
    const drop = Math.max(0.12, Math.max(a[1]-ba[1], b[1]-bb[1]));
    builder.addQuad('curbConcrete',a,b,bb,ba,
      [0,0],[span*0.45,0],[span*0.45,drop*0.45],[0,drop*0.45],[dx/length,0,dz/length],null,true);
  };
  const closed = (r,a,b) => blocked(r[0],r[2],-.001) || blocked(a[0],a[2]) || blocked(b[0],b[2])
    || blocked((a[0]+b[0])*.5,(a[2]+b[2])*.5);
  const mid = (a,b) => [(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5];
  let spacing=0;
  const cap = (a,b,c,other) => {
    const emitCap = () => {
      const nearRoad = blocked(a[0], a[2], 0.45) || blocked(b[0], b[2], 0.45);
      const capFloor = nearRoad
        ? Math.min(a[1], b[1], c[1]) - 0.08
        : Math.max(dem.heightAt(c[0], c[2]) - 0.14, Math.min(a[1], b[1], c[1]) - 0.24);
      edge(a,b,other,capFloor);
      edge(b,c,other,capFloor);
    };
    if (onEnd) onEnd(a,b,c,other,halfWidth,emitCap);
    else emitCap();
  };
  let end = null;
  const finish = () => {
    if (end) cap(...end);
    spacing = 0;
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
    // Lamp bases sit on an actual span of paving, away from cut ends.
    if(lamps && !lift){
      const size=Math.hypot(d[0]-a[0],d[2]-a[2]);
      spacing+=size;
      if(spacing>=3.5 && size>.55 && end){
        const dx=n[0]-l[0],dz=n[2]-l[2],w=Math.hypot(dx,dz);
        const x=l[0]+dx*.57/w,z=l[2]+dz*.57/w;
        if(w>1 && Math.hypot(x+325,z+80)>88 && !blocked(x,z,.38)){
          lamps.push([x,z,Math.atan2(-dz,dx)]);
          spacing=-11;
        }
      }
    }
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
    if (inWorld(road[i][0],road[i][2],56)) {
      section(road[i],curb[i],outer[i],road[j],curb[j],outer[j],
        distances[i],distances[j],bridges[i]||bridges[j],cut,next);
    } else finish();
    cut = next;
  }
  finish();
}

// Map ways can terminate mid-street. Match the actual open ends, including
// the two independent strips at a junction, before generating any infill.
export function pavementJoins(builder,dem,blocked){
  const ends=new Map(),placed=[],up=[0,1,0];
  const id=(x,z)=>Math.floor(x/8)+','+Math.floor(z/8);
  const mid=(p,q,t)=>p.map((v,i)=>v+(q[i]-v)*t);
  const dist=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
  const ground=p=>dem.heightAt(p[0],p[2]);
  function collect(a,b,c,prev,radius=0,emitCap=null){
    const dx=a[0]-prev[0],dz=a[2]-prev[2],len=Math.hypot(dx,dz),w=dist(c,a);
    if(len<.001||w<.12){emitCap?.();return;}
    const nx=(c[0]-a[0])/w,nz=(c[2]-a[2])/w;
    const end={a,b,c,tx:dx/len,tz:dz/len,nx,nz,w,radius,emitCap,
      x:a[0]-radius*nx,z:a[2]-radius*nz};
    const key=id(a[0],a[2]);
    if(!ends.has(key))ends.set(key,[]);
    ends.get(key).push(end);
  }

  // At an outside bend a chord across the two kerb tips cuts the circular
  // asphalt pad. Intersections of consecutive tangents stay outside it.
  function roundCorner(p,q,angle){
    const count=Math.ceil(Math.abs(angle)/.22),path=[p];
    const factor=1/Math.cos(angle/(2*count));
    const level=(a,b,t)=> (a[1]-ground(a))*(1-t)+(b[1]-ground(b))*t;
    for(let i=0;i<count;i++){
      const t=(i+.5)/count,theta=angle*t+Math.atan2(p.nz,p.nx);
      const vertex=(offset,h)=>{
        const x=p.x+(p.radius+offset)*factor*Math.cos(theta);
        const z=p.z+(p.radius+offset)*factor*Math.sin(theta);
        return [x,dem.heightAt(x,z)+h,z];
      };
      const h=level(p.a,q.a,t);
      path.push({a:vertex(0,h),b:vertex(.12,h+.09),c:vertex(p.w+(q.w-p.w)*t,h+.06)});
    }
    path.push(q);
    return path;
  }

  // A parallel service road can graze only the back edge of the pavement.
  // Keep the kerb continuous, preserving a usable strip beside the driveway.
  function narrowed(p,q,d){
    if(d>5.5||d<.4||p.tx*q.tx+p.tz*q.tz>-.985||p.nx*q.nx+p.nz*q.nz<.985)return;
    const dx=q.a[0]-p.a[0],dz=q.a[2]-p.a[2];
    if(Math.abs(dx*p.tz-dz*p.tx)>.16)return;
    const count=Math.ceil(d/.22),path=[p];
    let tapered=false;
    for(let i=1;i<count;i++){
      const t=i/count,a=mid(p.a,q.a,t),b=mid(p.b,q.b,t),back=mid(p.c,q.c,t);
      if(blocked(a[0],a[2],-.001)||blocked(b[0],b[2],.01))return;
      const w=dist(a,back);
      let c=back;
      for(let width=w;blocked(c[0],c[2],.075);){
        width-=.075;
        if(width<.82)return;
        c=mid(a,back,width/w);
        c[1]=ground(c)+b[1]-ground(b);
        tapered=true;
      }
      path.push({a,b,c});
    }
    path.push(q);
    if(tapered)return path;
  }

  function match(p,q,d){
    const dx=q.a[0]-p.a[0],dz=q.a[2]-p.a[2];
    if(dx*p.tx+dz*p.tz<-.025||dx*q.tx+dz*q.tz>.025)return;
    if(Math.abs(p.b[1]-q.b[1])>.48)return;
    const cross=p.nx*q.nz-p.nz*q.nx;
    const dot=p.nx*q.nx+p.nz*q.nz;
    if(dot<-.35)return;
    // At an inside corner only the wedge between the cut faces is open.
    // Stop at their first intersection to avoid overlapping paving quads.
    if(d<.7&&Math.abs(cross)>.01){
      const s=(dx*q.nz-dz*q.nx)/cross,t=(dx*p.nz-dz*p.nx)/cross;
      if(s>0&&s<=p.w&&t>0&&t<=q.w){
        const tip=mid(p.a,p.c,s/p.w);
        const y=(e,u)=>u<.12?mid(e.a,e.b,u/.12)[1]:mid(e.b,e.c,(u-.12)/(e.w-.12))[1];
        tip[1]=Math.max(y(p,s),y(q,t));
        return [p,q].map((e,i)=>({a:e.a,b:(i?t:s)>.12?e.b:tip,c:tip}));
      }
    }
    const ex=q.c[0]-p.c[0],ez=q.c[2]-p.c[2];
    if(ex*p.tx+ez*p.tz<-.025||ex*q.tx+ez*q.tz>.025)return;
    if(p.radius>0&&p.radius===q.radius&&Math.hypot(p.x-q.x,p.z-q.z)<.001&&Math.abs(cross)>.002){
      return roundCorner(p,q,Math.atan2(cross,dot));
    }
    if(d>1.85||p.tx*q.tx+p.tz*q.tz>-.84||Math.abs(dx*p.tz-dz*p.tx)>.55||Math.hypot(ex,ez)>2.35)return;
    return [p,q];
  }

  function clear(path){
    for(let i=1;i<path.length;i++){
      const p=path[i-1],q=path[i];
      for(const t of [.1,.33,.5,.67,.9]){
        const u=mid(p.a,q.a,t),v=mid(p.c,q.c,t);
        for(const fraction of [0,.16,.5,.85,1]){
          const w=mid(u,v,fraction);
          if(blocked(w[0],w[2],fraction===0?-.001:0))return false;
        }
      }
    }
    return true;
  }
  function fill(p,q){
    const gap=Math.max(.02,dist(p.a,q.a))/1.5;
    for(const [l,r,s,t,width] of [[p.a,p.b,q.b,q.a,.1],[p.b,p.c,q.c,q.b,1]]){
      if(l===r&&s===t)continue;
      builder.addQuad('sidewalk',l,r,s,t,[0,0],[width,0],[width,gap],[0,gap],up);
    }
    if(p.c!==q.c){
      const base=v=>[v[0],ground(v)-.24,v[2]];
      builder.addQuad('curbConcrete',p.c,q.c,base(q.c),base(p.c),[0,0],[gap*0.6,0],[gap*0.6,.3],[0,.3],
        [p.c[0]-p.a[0],0,p.c[2]-p.a[2]],null,true);
    }
  }
  function finish(){
    for(const group of ends.values())for(const p of group){
      if(p.done)continue;
      let best,path,score=8;
      for(let x=-8;x<=8;x+=8)for(let z=-8;z<=8;z+=8){
        for(const q of ends.get(id(p.a[0]+x,p.a[2]+z))||[]){
          if(q===p||q.done)continue;
          const d=dist(q.a,p.a);
          if(d>=score||d<.002)continue;
          let route=match(p,q,d);
          if(!route||!clear(route)){
            if((q.a[0]-p.a[0])*p.tx+(q.a[2]-p.a[2])*p.tz<=0||Math.abs(p.a[1]-q.a[1])>.48)continue;
            route=narrowed(p,q,d);
            if(!route||!clear(route))continue;
          }
          best=q;path=route;score=d;
        }
      }
      if(!best)continue;
      p.done=best.done=true;
      for(let i=1;i<path.length;i++)fill(path[i-1],path[i]);
      placed.push([p.a,best.a]);
    }
    for(const group of ends.values())for(const p of group){
      if(!p.done)p.emitCap?.();
    }
    return placed;
  }
  return {collect,finish};
}

// Only consider poles on unobstructed paving. Each footprint is tested
// against nearby candidate sites, including the closing edge of the polygon.
function clearLampSites(points,buildings){
  if(!buildings?.length)return points;
  const bins=new Map(),cell=20,margin=.5;
  for(const p of points){
    const key=Math.floor(p[0]/cell)*1024+Math.floor(p[1]/cell);
    if(!bins.has(key))bins.set(key,[]);
    bins.get(key).push(p);
  }
  const rejected=new Set();
  for(const building of buildings){
    const ring=building?.p;
    if(!ring?.length)continue;
    let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
    for(const [x,z] of ring){
      left=Math.min(x,left);right=Math.max(x,right);top=Math.min(z,top);bottom=Math.max(z,bottom);
    }
    for(let i=Math.floor((left-margin)/cell);i<=Math.floor((right+margin)/cell);i++){
      for(let j=Math.floor((top-margin)/cell);j<=Math.floor((bottom+margin)/cell);j++){
        const nearby=bins.get(i*1024+j);
        if(!nearby)continue;
        for(const site of nearby){
          const [x,z]=site;
          if(x<left-margin||x>right+margin||z<top-margin||z>bottom+margin)continue;
          let inside=false;
          for(let k=0;k<ring.length;k++){
            const [a,b]=ring[k],[c,d]=ring[(k+1)%ring.length],u=c-a,v=d-b;
            if((b>z)!==(d>z)&&x<a+u*(z-b)/v)inside=!inside;
            const t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v||1)));
            if((x-a-u*t)**2+(z-b-v*t)**2<margin**2){inside=true;break;}
          }
          if(inside)rejected.add(site);
        }
      }
    }
  }
  return points.filter(p=>!rejected.has(p));
}

// The first site is central. Spend the remaining fixed instancing budget
// on the largest unlit gaps, including Sobôtka and the other outer streets.
export function uniqueLamps(points,limit=520,buildings){
  const sites=clearLampSites(points,buildings);
  const nearest=new Float64Array(sites.length).fill(Infinity);
  const selected=[];
  let next=0;
  while(next>=0&&sites.length&&selected.length<limit){
    const site=sites[next];
    selected.push(site);
    let farthest=12*12;
    next=-1;
    for(let i=0;i<sites.length;i++){
      const d=(sites[i][0]-site[0])**2+(sites[i][1]-site[1])**2;
      if(d<nearest[i])nearest[i]=d;
      if(nearest[i]>farthest){farthest=nearest[i];next=i;}
    }
  }
  return selected;
}
