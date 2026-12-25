// v54. Streams and the roads over them, both measured on the lidar terrain.
//  - openStream54: a stream is drawn only where the terrain has a channel;
//    stretches with no channel (piped, or not there) are left out
//    (scripts/roads54/stream_cover54.py).
//  - addCulverts54: where an open stream meets a carriageway that is not a
//    bridge and the bed lies at least half a metre under the road, the road
//    gets concrete head walls with a dark pipe mouth and a low rail
//    (scripts/roads54/culverts54.py).
import cover from '../data/stream-cover54.json' with {type:'json'};
import culverts from '../data/culverts54.json' with {type:'json'};

export function openStream54(index,way){
  const p=way.p||[];
  if(p.length<2)return [p];
  const near=e=>e&&Math.hypot(p[0][0]-e.x,p[0][1]-e.z)<.5;
  // no channel on the lidar, or under a carriageway (the water must not lie on the road)
  const covered=[...(near(cover.streams[index])?cover.streams[index].covered:[]),
    ...culverts.culverts.filter(c=>c.stream===index&&near({x:c.stream_x,z:c.stream_z})).map(c=>[c.s-c.reach-.3,c.s+c.reach+.3])];
  if(!covered.length)return [p];
  const entry={covered};
  const hidden=s=>entry.covered.some(([a,b])=>s>=a&&s<=b);
  const parts=[];
  let part=[],s=0;
  const push=q=>{if(!part.length||part.at(-1)[0]!==q[0]||part.at(-1)[1]!==q[1])part.push(q);};
  // A scrap of water shorter than 6 m left between two cuts would read as a puddle.
  const span=q=>q.slice(1).reduce((t,v,k)=>t+Math.hypot(v[0]-q[k][0],v[1]-q[k][1]),0);
  const close=()=>{if(part.length>1&&span(part)>=6)parts.push(part);part=[];};
  for(let i=0;i<p.length-1;i++){
    const [ax,az]=p[i],[bx,bz]=p[i+1],L=Math.hypot(bx-ax,bz-az);
    if(L<1e-6)continue;
    // Cut the segment at every boundary of a covered stretch.
    const cuts=[0,L];
    for(const [a,b] of entry.covered)for(const c of [a-s,b-s])if(c>0&&c<L)cuts.push(c);
    cuts.sort((u,v)=>u-v);
    for(let k=0;k<cuts.length-1;k++){
      const u=cuts[k],v=cuts[k+1];
      if(v-u<1e-6)continue;
      if(hidden(s+(u+v)/2)){close();continue;}
      push([ax+(bx-ax)*u/L,az+(bz-az)*u/L]);
      push([ax+(bx-ax)*v/L,az+(bz-az)*v/L]);
    }
    s+=L;
  }
  close();
  return parts;
}

export function addCulverts54(builder,dem,roadHeightAt){
  let count=0;
  for(const c of culverts.culverts){
    if(!c.draw)continue;
    const [dx,dz]=c.dir,[rx,rz]=c.road_dir;
    for(const side of [-1,1]){
      // Face of the head wall: where the stream leaves the carriageway, plus a 0.4 m shoulder.
      const d=side*(c.reach+.4),cx=c.x+dx*d,cz=c.z+dz*d;
      const top=(roadHeightAt?.(c.x,c.z)??dem.heightAt(c.x,c.z)+.17)+.04;
      const bed=Math.min(dem.heightAt(cx+dx*side*1.2,cz+dz*side*1.2),top-c.depth)-.25;
      const half=2.6,t=.3;
      const P=(u,w,y)=>[cx+rx*u+dx*side*w,y,cz+rz*u+dz*side*w];
      const out=[dx*side,0,dz*side];
      // wall face, top and the two ends
      builder.addQuad('curbConcrete',P(-half,t,bed),P(half,t,bed),P(half,t,top),P(-half,t,top),[0,0],[2,0],[2,1],[0,1],out);
      builder.addQuad('curbConcrete',P(-half,0,top),P(-half,t,top),P(half,t,top),P(half,0,top),[0,0],[0,.2],[2,.2],[2,0],[0,1,0]);
      for(const e of [-1,1])builder.addQuad('curbConcrete',P(e*half,0,bed),P(e*half,t,bed),P(e*half,t,top),P(e*half,0,top),[0,0],[.2,0],[.2,1],[0,1],[rx*e,0,rz*e]);
      // pipe mouth: a dark octagon just proud of the wall
      const r=Math.min(.6,Math.max(.3,(top-bed)*.3)),py=bed+.3+r,n=8;
      for(let k=0;k<n;k++){
        const a0=k/n*Math.PI*2,a1=(k+1)/n*Math.PI*2;
        builder.addTri('balconyIron',P(0,t+.02,py),P(Math.cos(a0)*r,t+.02,py+Math.sin(a0)*r),P(Math.cos(a1)*r,t+.02,py+Math.sin(a1)*r),[.5,.5],[1,.5],[.5,1],out);
      }
      // low rail on the wall: two posts and a bar
      const y1=top+.95;
      for(const e of [-1,1]){
        const u=e*(half-.15);
        builder.addQuad('curbConcrete',P(u-.06,t*.5,top),P(u+.06,t*.5,top),P(u+.06,t*.5,y1),P(u-.06,t*.5,y1),[0,0],[.1,0],[.1,1],[0,1],out);
        builder.addQuad('curbConcrete',P(u+.06,t*.5-.02,top),P(u-.06,t*.5-.02,top),P(u-.06,t*.5-.02,y1),P(u+.06,t*.5-.02,y1),[0,0],[.1,0],[.1,1],[0,1],[-out[0],0,-out[2]]);
      }
      for(const y of [y1-.08,top+.5]){
        builder.addQuad('curbConcrete',P(-half+.15,t*.5,y),P(half-.15,t*.5,y),P(half-.15,t*.5,y+.08),P(-half+.15,t*.5,y+.08),[0,0],[2,0],[2,.1],[0,.1],out);
        builder.addQuad('curbConcrete',P(half-.15,t*.5-.02,y),P(-half+.15,t*.5-.02,y),P(-half+.15,t*.5-.02,y+.08),P(half-.15,t*.5-.02,y+.08),[0,0],[2,0],[2,.1],[0,.1],[-out[0],0,-out[2]]);
      }
    }
    count++;
  }
  return count;
}
