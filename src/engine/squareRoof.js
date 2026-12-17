import earcut from 'earcut';

// [street edge, setback of the main crest in metres]. Estimates from
// registered vertical sections perpendicular to the row. The back pitch
// and the lower roofs over long courtyard wings are approximations.
const sections={
  2191:[6,6.45],2189:[5,6.45],2188:[7,6.48],2190:[0,6.6],2020:[6,6.1],
  3124:[1,6.65],2094:[0,6.45],2185:[7,5.25],2186:[0,5.12],2187:[3,6.1],
  1999:[4,6.55],2179:[2,4.52],2181:[5,7.36],2180:[10,5.18],
  2172:[5,5.94],2174:[4,5.9],2175:[7,7.0],2173:[5,7.86],2170:[5,7.54],2171:[5,7.99],
  2169:[9,7.66]
};

// Slice triangles rather than an entire concave plan. Every generated
// vertex belongs to exactly one slope and UVs are continuous in that plane.
function clip(polygon,limit,sign){
  const out=[];
  for(const [j,v] of polygon.entries()){
    const last=polygon[(j+polygon.length-1)%polygon.length];
    const a=sign*(last[1]-limit),b=sign*(v[1]-limit);
    if(a*b<0)out.push([last[0]+(v[0]-last[0])*a/(a-b),limit]);
    if(b>=0)out.push(v);
  }
  return out;
}

// Hlavné námestie 20. The ridge is at 15.10 m, with a much narrower
// structure above it. The two levels of horizontal returns are at 16.7
// and 18.1 m and the last two samples at 21.3 m. Approximate the members
// as thin metal sections. Keep them attached when the user edits the eave.
function mast(builder,pos,rise){
  const bar=(u,v,h,w,d,l)=>{
    const corners=[[u-w/2,v-d/2],[u+w/2,v-d/2],[u+w/2,v+d/2],[u-w/2,v+d/2]];
    const bottom=corners.map(p=>pos(p,rise+h));
    const top=corners.map(p=>pos(p,rise+h+l));
    const face=(a,b,c,d,n)=>builder.addQuad('anthraciteMetal',a,b,c,d,[0,0],[1,0],[1,1],[0,1],n);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      const a=bottom[i],b=bottom[j],len=Math.hypot(b[0]-a[0],b[2]-a[2]);
      face(a,b,top[j],top[i],[(a[2]-b[2])/len,0,(b[0]-a[0])/len]);
    }
    face(...bottom,[0,-1,0]);
    face(...top,[0,1,0]);
  };
  bar(4.44,7.08,-.58,.26,.26,.85);
  bar(4.44,7.08,0,.09,.09,6.21);
  bar(4.44,7.08,1.56,3.2,.055,.055);
  bar(4.44,7.08,2.96,.055,2.52,.055);
}

export function rowRoof(builder,b,yTop,key,color){
  const section=sections[b.i];
  if(!section||!b.square||!b.rise||b.ho?.length)return false;
  const [edge,run]=section, p=b.p, [x,z]=p[edge],[ex,ez]=p[(edge+1)%p.length];
  const length=Math.hypot(ex-x,ez-z),tx=(ex-x)/length,tz=(ez-z)/length;
  const vertices=p.map(([u,v])=>[(u-x)*tx+(v-z)*tz,(u-x)*tz-(v-z)*tx]);
  const pos=([u,v],dy)=>[x+tx*u+tz*v,yTop+dy,z+tz*u-tx*v];
  const indices=earcut(vertices.flat());
  const min=Math.min(0,...vertices.map(v=>v[1])),max=Math.max(...vertices.map(v=>v[1]));
  const rise=b.rise;
  if(b.i===3124) mast(builder,pos,rise);
  const profile=[[min,0],[run,rise]];
  if(max>2.65*run){
    const gutter=1.94*run;
    profile.push([gutter,.1],[gutter+(max-gutter)*.51,Math.min(3.2,rise*.71)]);
  }
  profile.push([max,0]);
  const plaster=[.61,.548,.459];
  for(let k=1;k<profile.length;k++){
    const [lo,base]=profile[k-1],[hi,peak]=profile[k];
    const slope=(peak-base)/(hi-lo),hyp=Math.hypot(1,slope);
    const height=q=>Math.max(0,base+slope*(q[1]-lo));
    const uv=q=>[q[0]/3.2,(q[1]-lo)*hyp/3.2];
    for(let n=0;n<indices.length;n+=3){
      const poly=clip(clip(indices.slice(n,n+3).map(i=>vertices[i]),lo,1),hi,-1);
      for(let j=2;j<poly.length;j++){
        const tri=[poly[0],poly[j-1],poly[j]];
        builder.addTri(key,...tri.map(v=>pos(v,height(v))),...tri.map(uv),[0,1,0],color,true);
      }
    }
    for(const [i,a] of vertices.entries()){
      const c=vertices[(i+1)%p.length];
      // Closed end gables, including short segments on staggered party walls.
      if(Math.max(a[1],c[1])<lo||Math.min(a[1],c[1])>hi)continue;
      const clamp=q=>{
        if(q[1]>=lo && q[1]<=hi)return q;
        const v=q[1]<lo?lo:hi;
        return [a[0]+(c[0]-a[0])*(v-a[1])/(c[1]-a[1]),v];
      };
      const l=clamp(a),r=clamp(c);
      if(Math.max(height(l),height(r))<.005)continue;
      const A=pos(l,0),B=pos(r,0),dx=B[0]-A[0],dz=B[2]-A[2],len=Math.hypot(dx,dz);
      if(len<.001)continue;
      builder.addQuad('plasterClean',A,B,pos(r,height(r)),pos(l,height(l)),
        [0,0],[len/4,0],[len/4,height(r)/4],[0,height(l)/4],[-dz/len,0,dx/len],plaster);
    }
  }
  return true;
}
