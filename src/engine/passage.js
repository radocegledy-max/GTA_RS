// Škultétyho intersects the ground floor of RS_4529. The registered scan
// shows a ~6.6 m wide passage from edges 32/33 to 15. The lowest beam is
// 3.24 m above the local street, independently of upper storey edits.
export function addPassage(b, builder, grid) {
  const p = b.p;
  const length = i => Math.hypot(p[i+1][0]-p[i][0],p[i+1][1]-p[i][1]);
  const along = (i,d) => p[i].map((v,j)=>v+(p[i+1][j]-v)*d/length(i));
  const h = Math.min(3.24, b.h - .16);
  if (h < 2.15 || p.length !== 38) return null;
  const openings = {
    32:[.26,length(32),h],
    33:[0,length(33),h],
    15:[8.86,15.65,h],
  };
  const a=along(32,.26), m=p[33], c=p[34], d=along(15,8.86), e=along(15,15.65);
  // Preserve every other jog in the perimeter. These are also the exact
  // boundaries for the camera, vehicle, pedestrian and teleport checks.
  grid.addPolygon([...p.slice(16,33),a,e]);
  grid.addPolygon([...p.slice(34),...p.slice(0,16),d]);

  const top=b.yg+.14+h;
  grid.addCeiling?.([a,m,c,d,e],top);
  const at=([x,z],y)=>[x,y,z];
  const wall=(l,r)=>{
    const dx=r[0]-l[0],dz=r[1]-l[1],len=Math.hypot(dx,dz);
    const n=[-dz/len,0,dx/len];
    const band=(y0,y1,color)=>builder.addQuad('plasterClean',at(l,y0),at(r,y0),at(r,y1),at(l,y1),
      [0,0],[len/3,0],[len/3,(y1-y0)/3],[0,(y1-y0)/3],n,color);
    band(b.y0-2.5,b.yg+.64,[.16,.17,.18]);
    band(b.yg+.64,top,[.49,.47,.435]);
  };
  wall(a,e);
  wall(d,c);
  const soffit=(l,m,r)=>builder.addTri('plasterClean',at(l,top),at(m,top),at(r,top),
    ...[l,m,r].map(([x,z])=>[x/3,z/3]),[0,-1,0],[.47,.47,.46]);
  soffit(a,m,e);
  soffit(m,d,e);
  soffit(m,c,d);
  return {limits:i=>openings[i]};
}

// SRF1 horizontal sections. At these sites the ceiling returns continue
// over the roadway, while at body height only the posts and bay dividers
// remain. A canopy's height is measured from y0 by the roof renderer.
const baySoffits={2019:5.38,3216:5.17,4266:4.33,4880:4.22,5414:4.24};
export function prepareDriveBays(models){
  for(const b of models){
    const ceiling=baySoffits[b.i];
    if(!ceiling)continue;
    b.c='canopy';
    b.h=Number((ceiling+.42+b.yg+.14-b.y0).toFixed(2));
    b.r='roofFlatWhite';
    b.rf={m:'flat'};
    b.calibrated=false;
    b.estimate={h:b.h,source:'scan'};
  }
}

export function driveBaySupports(b,builder,grid,top){
  if(!baySoffits[b.i])return false;
  const bottom=b.y0-.3;
  function support(pts,key){
    grid.addPolygon(pts);
    for(let i=0;i<4;i++){
      const [x,z]=pts[i],[a,c]=pts[(i+1)%4],len=Math.hypot(a-x,c-z);
      builder.addQuad(key,[x,bottom,z],[a,bottom,c],[a,top,c],[x,top,z],
        [0,0],[len/3,0],[len/3,1],[0,1],[(z-c)/len,0,(a-x)/len]);
    }
  }
  const column=(x,z,r)=>support([[x-r,z-r],[x-r,z+r],[x+r,z+r],[x+r,z-r]],'anthraciteMetal');
  if(b.i===2019){
    for(const [x,z] of [[-211.97,803.52],[-215.97,801.6],[-215.01,810.08],
        [-219.01,808.16],[-218.05,816.64],[-222.05,814.72]])column(x,z,.2);
  }else if(b.i===3216){
    for(const [x,z] of [[1015.87,982.02],[1013.56,979.49],[1015.32,977.51],[1017.3,979.27]])column(x,z,.16);
  }else{
    // Local U follows the lane. V spans adjacent wash bays.
    const [ox,oz,tx,tz]=b.i===4880?[357.1,-315.5,-.762703,.646748]:
      b.i===5414?[341.7,-322.8,.048331,.998831]:[-1501.1,-420.3,.553435,-.832892];
    const point=(u,v)=>[ox+tx*u+tz*v,oz+tz*u-tx*v];
    const panel=(u0,u1,v0,v1,key='plasterClean')=>
      support([point(u0,v0),point(u1,v0),point(u1,v1),point(u0,v1)],key);
    if(b.i===4880){
      panel(-1.6,4.7,-6.52,-3.83);
      panel(4.7,8.4,-7.66,-3.83);
      for(const v of [1.46,6.54,11.8])panel(.15,6.92,v-.085,v+.085);
    }else if(b.i===5414){
      panel(.14,6.14,-2.36,-2.1);
      panel(2.42,3.56,2.38,2.59);
    }else{
      panel(5,13.97,-8.01,-5.14);
      panel(5.14,14.01,6.28,8.97);
      for(const u of [5,9.78])column(...point(u,1.43),.19);
    }
  }
  return true;
}
