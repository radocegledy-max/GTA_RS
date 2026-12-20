import earcut from 'earcut';
import {roofBox} from './rimava.js';

// The two plans face the same Čerenčianska block (#4352). GKÚ shows
// both planted beds, the bare approach in between and two rows of shrubs.
// Local (u,v) follows each bed and points from the wall towards the street.
const beds={
  4417:{x:-571.493561,z:-710.094908,dx:.7844155916,dz:.620235584,
    hedge:[-8.03,8.06,2.24,2.53],row:[-7.87,-6.97,-6.07,-5.11,-4.26,-2.62,-1.56,-.52,.43,1.52,2.5]},
  4494:{x:-594.570658,z:-728.486887,dx:.7826010542,dz:.6225235658,
    hedge:[-5.94,8.12,1.87,2.09],row:[-6.12,-2.77,-1.62,-.52,.43,1.37,6.42,7.43]},
};

export function prepareUtility49(models){
  for(const b of models){
    if(!beds[b.i] && b.i!==4043)continue;
    b.utility49=true;
    b.c=b.i===4043?'utility':'terrace';
    b.h=b.i===4043?4.16:1.13;
    b.estimate={source:'scan',h:b.h};
    b.calibrated=false;
    b.rf={m:'flat'};
    delete b.rise;
  }
}

function bed(b,builder,dem,grid){
  const f=beds[b.i],p=b.p;
  const xy=(u,v)=>[f.x+f.dx*u-f.dz*v,f.z+f.dz*u+f.dx*v];
  // The neighbouring pavement returns at the same level as the earth
  // (overall registration +0.45–0.55 m vs. DEM). Use relative heights.
  const at=([x,z],h)=>[x,dem.surfaceAt(x,z)+h,z];
  const indices=earcut(p.flat());
  const top=p.map(q=>at(q,.086)),uv=([x,z])=>[x/3,z/3];
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],c=indices[i+2],d=indices[i+1];
    builder.addTri('grass',top[a],top[c],top[d],uv(p[a]),uv(p[c]),uv(p[d]),[0,1,0],[.75,.71,.56]);
  }
  for(const [j,q] of p.entries()){
    const k=(j+1)%p.length,r=p[k],x=r[0]-q[0],z=r[1]-q[1],l=Math.hypot(x,z);
    builder.addQuad('plinthArch',at(q,-.22),at(r,-.22),top[k],top[j],
      [0,0],[l/2,0],[l/2,.12],[0,.12],[-z/l,0,x/l]);
  }
  // 4417 has a 16.1 m long narrow band, 4494 has 14.1 m. These stand
  // ~1.1 m above the local ground. Approximate the silhouette and planting.
  const [l,r,a,c]=f.hedge,dx=r-l,dz=c-a,len=Math.hypot(dx,dz);
  const x=(dx*f.dx-dz*f.dz)/len,z=(dx*f.dz+dz*f.dx)/len;
  const edge=(t,d)=>{
    const [u,v]=xy(l+t*dx,a+t*dz);
    return [u-d*z,v+d*x];
  };
  const n=Math.ceil(len/.48);
  for(let j=0;j<n;j++){
    const [px,pz]=edge((j+.5)/n,0);
    const y=dem.surfaceAt(px,pz);
    const axis={x:px,z:pz,dx:x,dz:z};
    roofBox(builder,axis,0,0,y-.08,y+.19,len/n+.001,.32,'plinthArch');
    roofBox(builder,axis,0,0,y+.19,y+1.12,len/n+.001,.29,'grass',[.43,.57,.34]);
  }
  // Only the measured barrier blocks driving. Leave the pavement and
  // the entrance between the two plantations clear.
  grid.addPolygon([edge(0,-.16),edge(0,.16),edge(1,.16),edge(1,-.16)]);
  for(const u of f.row){
    const [x0,z0]=xy(u,b.i===4417 ? .27 : -.1);
    const y=dem.surfaceAt(x0,z0);
    const tint=[.39,.56,.3];
    for(let i=0;i<8;i++){
      const point=(k,r,d)=>[x0+r*Math.cos(k*Math.PI/4),y+d,z0+r*Math.sin(k*Math.PI/4)];
      const nx=Math.cos((i+.5)*Math.PI/4),nz=Math.sin((i+.5)*Math.PI/4);
      for(const [s,t,h,k] of [[.19,.39,.04,.45],[.39,.31,.45,.82],[.31,.11,.82,.98]]){
        const m=(s-t)/(k-h),length=Math.hypot(1,m);
        builder.addQuad('grass',point(i,s,h),point(i+1,s,h),point(i+1,t,k),point(i,t,k),
          [0,0],[.21,0],[.21,.35],[0,.35],[nx/length,m/length,nz/length],tint);
      }
      builder.addTri('grass',point(i,.11,.98),point(i+1,.11,.98),[x0,y+1.0,z0],
        [0,0],[.1,0],[0,.1],[0,1,0],tint);
    }
  }
}

function transformer(b,builder,base,grid){
  // The two wall photographs 4043_0 and 4043_2 show different
  // grilles, two high vents and a separate electrical service door.
  const p=b.p,t=base+b.h;
  grid.addPolygon(p);
  for(const [i,[x,z]] of p.entries()){
    const [a,c]=p[(i+1)%p.length],length=Math.hypot(a-x,c-z),dx=(a-x)/length,dz=(c-z)/length;
    const frame={x,z,dx,dz};
    const box=(u,d,w,th,lo,hi,k,colour)=>roofBox(builder,frame,u,d,base+lo,base+hi,w,th,k,colour);
    const plaster=[.53,.47,.46],red=[.21,.06,.055],soffit=[.12,.075,.08];
    const pt=(u,v,h)=>[x+dx*u-dz*v,base+h,z+dz*u+dx*v];
    const face=(a,b,c,d,normal,colour,w,h)=>builder.addQuad('plasterClean',a,b,c,d,
      [0,0],[w/4,0],[w/4,h/4],[0,h/4],normal,colour);
    const wall=(l,r,s,h)=>face(pt(l,0,s),pt(r,0,s),pt(r,0,h),pt(l,0,h),
      [-dz,0,dx],plaster,r-l,h-s);
    box(length/2,.03,length,.17,3.38,3.91,'plasterClean',red);
    if(i!==0&&i!==2){wall(0,length,-.5,b.h);continue;}

    // Run 5, checked against run 6. Measure from the adjacent
    // plaster since the registration drifts across the building.
    // The recess on the opposite end is off-centre by a different amount.
    const front=i===0,[l,r,depth]=front?[.84,3.71,.84]:[6.03,8.89,.80];
    const low=.03,high=3.23,mid=(l+r)/2;
    wall(0,l,-.5,b.h);
    wall(r,length,-.5,b.h);
    wall(l,r,-.5,low);
    wall(l,r,high,b.h);
    for(const [u,sign] of [[l,1],[r,-1]]){
      face(pt(u,0,low),pt(u,-depth,low),pt(u,-depth,high),pt(u,0,high),
        [dx*sign,0,dz*sign],soffit,depth,high-low);
      box(u-sign*.092,.033,.184,.16,-.18,3.39,'plasterClean',red);
    }
    for(const [h,sign] of [[low,1],[high,-1]])
      face(pt(l,0,h),pt(r,0,h),pt(r,-depth,h),pt(l,-depth,h),[0,sign,0],soffit,r-l,depth);

    function grille(u,w,lo,hi,d){
      box(u,d-.04,w,.08,lo,hi,'anthraciteMetal');
      for(let y=lo+.08;y<hi-.05;y+=.135)
        box(u,d+.015,w-.066,.05,y,y+.04,'plasterClean',[.125,.128,.132]);
    }
    if(!front){
      grille(mid,r-l,low,high,-depth);
      for(const u of [1.91,3.74])grille(u,.91,1.39,2.27,.08);
      continue;
    }
    // Photo 4043_0: a solid green leaf between the louvres.
    // Only the coloured rectangles on the notices are legible.
    const leaf=(u,w,h,d,offset)=>{
      box(u,d-.04,w,.08,low,h,'plasterClean',[.105,.161,.161]);
      box(u-w*.37,d+.036,.115,.072,1.06,1.1,'anthraciteMetal');
      box(u+offset,d+.008,.39,.016,1.47,1.57,'plasterClean',[.85,.69,.095]);
      box(u+offset,d+.008,.31,.016,1.91,2.2,'plasterClean',[.75,.76,.76]);
      box(u+offset,d+.02,.17,.011,1.99,2.14,'plasterClean',[.59,.015,.025]);
    };
    leaf(mid,1.51,2.73,-depth,.31);
    grille(mid,r-l,2.73,high,-depth);
    for(const sign of [-1,1])grille(mid+sign*((r-l)/4+.3775),(r-l-1.51)/2,low,2.73,-depth);
    leaf(7.84,1.14,2.42,.075,0);
    // Round plate with a narrow support visible beside the service entry.
    const centre=pt(4.56,.068,2.09);
    const rim=a=>pt(4.56+.268*Math.cos(a),.068,2.09+.268*Math.sin(a));
    for(let n=0;n<16;n++)builder.addTri('plasterClean',centre,rim(n*Math.PI/8),rim((n+1)*Math.PI/8),
      [0,0],[1,0],[0,1],[-dz,0,dx],[.39,.30,.23]);
    box(4.56,.033,.064,.06,1.33,1.95,'plasterClean',[.36,.29,.26]);
  }
  const cap=earcut(p.flat());
  for(let i=0;i<cap.length;i+=3){
    const pt=j=>[p[cap[i+j]][0],t,p[cap[i+j]][1]];
    builder.addTri('roofBitumen',pt(0),pt(2),pt(1),[0,0],[1,1],[0,1],[0,1,0]);
  }
}

export function renderUtility49(b,builder,dem,grid){
  if(!b.utility49)return false;
  if(beds[b.i])bed(b,builder,dem,grid);
  else if(b.i===4043)transformer(b,builder,b.yg+.14,grid);
  else return false;
  return true;
}
