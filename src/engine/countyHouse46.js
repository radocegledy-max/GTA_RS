import {squareMesh, drawSquareRoof} from './squareRoofMesh.js';
import {historicElevation} from './historicFronts.js';
import {countyRelief61} from './countyRelief61.js';
import {buildElevation} from './squareMasonry.js';

// Župný dom, RS_2408. Three local survey frames, U along the street and V
// towards the courtyard. All heights are measured above yg+.14; on the
// long return the pavement itself is between -2.04 and -2.37 m. Preserve
// the entire OSM perimeter, including the shallow projecting bays.
function frame(p,i,k){
  const [x,z]=p[i],[a,c]=p[k],L=Math.hypot(a-x,c-z);
  const dx=(a-x)/L,dz=(c-z)/L;
  return {
    uv:(X,Z)=>[(X-x)*dx+(Z-z)*dz,(X-x)*dz-(Z-z)*dx],
    point:(u,v,h)=>[x+dx*u+dz*v,h,z+dz*u-dx*v]
  };
}

// The ridges and hips follow GKÚ/NLC 2024 and the visible slope returns.
// The courtyard roof junctions are estimates; there is no airborne tile
// over this building. Resolve the common valleys before making triangles.
function shell(b,frames){
  const [main,side,north]=frames;
  const chart=frame(b.p,0,1);
  function slopes(f,planes){
    const sample=(u,v)=>{
      const [x,,z]=chart.point(u,v,0);
      return f.uv(x,z);
    };
    const [x,z]=sample(0,0),[a,c]=sample(1,0),[d,e]=sample(0,1);
    return planes.map(([l,r,h])=>[l*(a-x)+r*(c-z),l*(d-x)+r*(e-z),h+l*x+r*z]);
  }
  const wings=[
    slopes(side,[[0,.61,13.97],[0,-.8,22.98],[.77,0,18.16],[-.81,0,63.79]]),
    slopes(side,[[0,.53,10.05],[0,-.79,27.56],[.74,0,2.2],[-.79,0,42.23]]),
    slopes(main,[[0,.58,12.58],[0,-.65,26.24],[.79,0,27.92],[-.79,0,55.97]]),
    slopes(main,[[.81,0,16.79],[-.81,0,43.89],[0,.518,17.64],[0,-.72,31.61],[0,0,21.17]]),
    slopes(north,[[0,.49,16.91],[0,-.58,22.06],[.77,0,16.24],[-.78,0,41.25]]),
    slopes(north,[[0,.59,15.92],[0,-.57,25.44],[.71,0,11.06],[-.71,0,35.81],[0,0,20.44]]),
  ];
  return squareMesh(b,{edge:0,wings,eave:14.12});
}

function drawShell(b,builder,base,scale,frames){
  const profile=shell(b,frames),lines=[];
  const limits=b.p.map((_,i)=>i>=3&&i<=20?16.78:i>=85||i===0?16.01:i<26?15.29:14.12);
  const shift=([x,y,z])=>[x,base+scale*y,z];
  const edge=(x,z)=>{ // Rounded clipped vertices are not reliable map keys.
    let hit=-1,dist=Infinity;
    for(const [i,[a,c]] of b.p.entries()){
      const [u,v]=b.p[(i+1)%b.p.length],dx=u-a,dz=v-c;
      const t=Math.max(0,Math.min(1,((x-a)*dx+(z-c)*dz)/(dx*dx+dz*dz)));
      const d=(a+t*dx-x)**2+(c+t*dz-z)**2;
      if(d<dist){dist=d;hit=i;}
    }
    return hit;
  };
  const proxy={
    addTri(key,a,b,c,...args){
      const x=(a[0]+b[0]+c[0])/3,z=(a[2]+b[2]+c[2])/3;
      const [u,v]=frames[0].uv(x,z),[r,s]=frames[2].uv(x,z);
      if((u>3&&u<30&&v<15.2)||(r>11&&r<20&&s>3.2&&s<11.6))key='roofSlate';
      builder.addTri(key,shift(a),shift(b),shift(c),...args);
    },
    addQuad(key,a,c,d,e,t1,t2,t3,t4,n,color){
      const i=edge((a[0]+c[0])/2,(a[2]+c[2])/2);
      limits[i]=Math.min(limits[i],d[1],e[1]);
      lines.push({i,key,d,e,n,color});
    }
  };
  drawSquareRoof(proxy,{...b,h:14.12,squareRoof:profile,square:{color:'#d5b58c'}},14.12,'roofChurchTerra',null);
  for(const i of profile.outer.keys()){
    if(!lines.some(line=>line.i===i))limits[i]=14.12;
  }
  for(const {i,key,d,e,n,color} of lines){
    const lo=limits[i],w=Math.hypot(e[0]-d[0],e[2]-d[2])/4;
    const a=shift([e[0],lo,e[2]]),c=shift([d[0],lo,d[2]]);
    if(d[1]-lo>.0001)builder.addTri(key,a,c,shift(d),[0,0],[w,0],[w,(d[1]-lo)/4],n,color);
    if(e[1]-lo>.0001)builder.addTri(key,a,shift(d),shift(e),[0,0],[w,(d[1]-lo)/4],[0,(e[1]-lo)/4],n,color);
  }
  return limits;
}

// Exterior glazing kept on the registered image axes. A side doorway is
// almost two metres below the front entrance in the same SRF1 pass.
const sideRows=[[.44,2.67],[4.67,6.91],[8.93,11.04]];
// The two returns are at opposite ends of the sloping street. The
// window recesses in the registered points are 25–45 cm deep. The
// three rows on 2408_2 sit over two metres higher than on 2408_21.
const streetRows={
  2:[[3.51,5.54],[7.89,10.06],[12.52,13.98]],
  21:[[1.03,3.18],[5.41,7.52],[9.83,11.84]],
};
// Centres in metres along the cadastral edge. The final axis on 44
// is clipped by the end return in SRF1. Fit the photographed rhythm
// between both masonry jambs instead of cutting through the corner.
const streetAxes={
  2:[3.19,6.34,9.37],21:[1.18,4.21,7.27,10.31],
  28:[1.39,4.38,7.39,10.39,13.39],44:[1.03,3.91,6.79,9.67,12.55],
};
const northRows=[[2.41,4.74],[7.28,9.73],[11.74,13.95]];
const sideCourses=new Set([26,28,30,32,36,40,42,44,46]);
const stone=[.69,.526,.349],bright=[.904,.801,.644],shade=[.28,.182,.12];
// The north elevation appears in a different SRF1 pass. After registration
// to the two corner towers the three left axes are at 1.43, 4 and 6.69 m.
// The broad round arch has a pair of windows in each register above it.
function openingPlan(b,i){
  const original=historicElevation(b,i===88?0:i);
  if(!original)return;
  const bay=(x,w,type='window')=>({x,w,type});
  function openings(row,j){
    if(streetAxes[i])return streetAxes[i].map(x=>({...row.openings[0],x}));
    if(i===36){
      if(!j)return [{...row.openings[0],x:2.48,w:2.69}];
      return [1.17,4.01].map(x=>({...row.openings[0],x,w:j===1?1.13:1.04}));
    }
    if(i===86)return [1.43,4,6.69].map(x=>({...row.openings[0],x}));
    if(i===94)return j===0?[{...bay(1.54,2.38,'portal'),t:5.52}]
      :[bay(.78,1.08),bay(2.24,1.08)];
    if(i===88 || i===0){
      const x=i===88?2.29:2.55;
      return j===1?[bay(x-.58,.98),bay(x+.58,.98)]:[bay(x,1.32)];
    }
    // The front tower photos 2408_7 and 2408_15 show blind upper
    // recesses with slit grilles, not paired full-size sash windows.
    if(i===7 || i===15)return j?[]:[bay((i===7?2.52:2.38),1.08,'arch')];
    return row.openings;
  }
  return {...original,floors:original.floors.map((row,j)=>({...row,openings:openings(row,j)}))};
}
function front(b,builder,i,base,h,scale,dem){
  // 2408_36. The short jogs 33–39 trace the portal pilasters only.
  // Above them the SRF1 section across 26–47 resolves four lights on
  // each floor at 29.5, 32.1, 34.9, 37.5 m. The outer two are on 32
  // and 40. Span the two inner ones with the continuous upper wall.
  if(i>=33&&i<=39&&i!==36)return;
  const [x,z]=b.p[i===36?33:i],[a,c]=b.p[i===36?40:(i+1)%b.p.length],L=Math.hypot(a-x,c-z);
  const dx=(a-x)/L,dz=(c-z)/L,n=[-dz,0,dx];
  const ground=u=>dem.surfaceAt(x+u*dx,z+u*dz)-base;
  const side=sideCourses.has(i),source=openingPlan(b,i);
  const target=streetRows[i]??(side?sideRows:i>=86||i===0?northRows:null);
  if(!source){
    const lo=Math.min(-2.8,ground(0)-.12,ground(L)-.12);
    builder.addQuad('plasterClean',[x,base+lo,z],[a,base+lo,c],[a,base+h*scale,c],[x,base+h*scale,z],
      [0,0],[L/3,0],[L/3,(h-lo)/3],[0,(h-lo)/3],n,stone);
    return;
  }
  const floors=target?source.floors.map((row,j)=>({...row,bottom:target[j][0],top:target[j][1],
    openings:row.openings.map(o=>side&&o.type==='portal'?{...o,t:2.22,b:0}:o)
  })):source.floors;
  const plan={...source,eave:h,floors,casement:'#5c3a31'};
  buildElevation(builder,plan,b.i,[x,z],[dx,dz],n,L,base,h*scale,ground);
  const at=(u,y,v)=>[x+u*dx-v*dz,base+y*scale,z+u*dz+v*dx];
  const band=(l,r,b,t,d,color,key='plasterClean')=>
    builder.addQuad(key,at(l,b,d),at(r,b,d),at(r,t,d),at(l,t,d),
      [0,0],[(r-l)/2,0],[(r-l)/2,(t-b)/2],[0,(t-b)/2],n,color);
  if(i===7 || i===15){
    const u=floors[0].openings[0].x;
    for(const x of [u-1.6,u+1.6]){
      band(x-.23,x+.23,5.17,15.46,.149,bright);
      band(x-.32,x+.32,5.17,5.52,.194,bright);
      band(x-.33,x+.33,15.24,15.64,.191,bright);
    }
    band(u-.13,u+.13,7.37,10.63,.133,shade);
    for(let k=0;k<15;k++)band(u-.12,u+.12,7.38+.22*k,7.42+.22*k,.147,stone);
  }
  // Narrow brick-red rainwater pipes on the returns and cellar grilles
  // below the measured rows. Stop them at the actual pavement.
  if(side){

    for(const bay of floors[0].openings){
      const u=bay.x,lo=Math.max(ground(u)/scale+.16,-1.47);
      if(bay.type==='portal'||lo>-.85)continue;
      band(u-.49,u+.49,lo-.05,-.46,.116,shade);
      band(u-.40,u+.40,lo,-.53,.129,[.045,.055,.064],'sashPane');
      for(const s of [-.22,0,.22])band(u+s-.022,u+s+.022,lo,-.53,.145,stone);
      band(u-.55,u+.55,-.49,-.38,.159,bright);
    }
  }
  countyRelief61({builder,i,L,h,scale,floors,n,at,band,ground});
  if(i===86){
    for(const bay of floors[1].openings){
      const u=bay.x,y=floors[1].top+.3;
      if(u<1||u>L-1)continue;
      const l=at(u-1,y,.16),m=at(u,y+.45,.16),r=at(u+1,y,.16);
      builder.addTri('plasterClean',l,m,r,[0,0],[.5,.25],[1,0],n,bright);
      builder.addTri('plasterClean',at(u-.7,y+.033,.18),at(u,y+.34,.18),at(u+.7,y+.033,.18),
        [0,0],[.5,.25],[1,0],n,stone);
    }
  }
}

// SRF1 distinguishes eight separate clusters with a short metal finial.
// Horizontal registration is tied to the centres of the projecting bays,
// not copied from the raw cloud (lateral shift on the front and north).
// Profile radii interpolate the silhouette between measured courses.
function ornaments(builder,frames,base,scale){
  const [main,side,north]=frames;
  const metal='darkSpireMetal',slate='roofSlate',plaster='plasterClean';
  function rings(frame,u,v,rows,tip,corner=.77){
    const c=corner;
    const ring=[[-1,-c],[-c,-1],[c,-1],[1,-c],[1,c],[c,1],[-c,1],[-1,c]];
    const point=(x,z,h)=>frame.point(u+x,v+z,base+h*scale);
    const origin=point(0,0,0);
    let previous;
    for(const [h,r,key=slate,col] of rows){
      const section=ring.map(([x,z])=>point(r*x,r*z,h));
      if(previous){
        for(let i=0;i<8;i++){
          const j=(i+1)%8,a=previous[i],b=previous[j],p=section[j],q=section[i];
          const dx=a[0]+b[0]-2*origin[0],dz=a[2]+b[2]-2*origin[2],d=Math.hypot(dx,dz);
          const w=Math.hypot(b[0]-a[0],b[2]-a[2])/2;
          const s=Math.hypot(q[0]-a[0],q[1]-a[1],q[2]-a[2])/2;
          builder.addQuad(key,a,b,p,q,[0,0],[w,0],[w,s],[0,s],[dx/d,0,dz/d],col??null,true);
        }
      }
      previous=section;
    }
    const peak=point(0,0,tip);
    for(let i=0;i<8;i++)builder.addTri(metal,previous[i],previous[(i+1)%8],peak,
      [0,0],[1,0],[.5,1],[0,1,0],null,true);
  }
  const spike=tip=>[[tip-2.23,.20,metal],[tip-1.86,.44,metal],[tip-1.57,.46,metal],
    [tip-1.28,.19,metal],[tip-1.21,.067,metal],[tip-.14,.035,metal]];
  const frontCap=(f,u,v,tip)=>rings(f,u,v,[
    [16.25,2.4],[17.84,2.4,plaster,stone],[18.03,2.64,plaster,bright],
    [18.3,2.64,plaster,bright],[18.53,2.34,metal],[20.54,2.01],
    [20.78,2.19,metal],[20.96,2.19,metal],[21.5,1.58],[22.48,1.21],
    [23.53,.61],...spike(tip)
  ],tip);
  frontCap(main,8.35,1.36,26.57);
  frontCap(main,25.17,1.53,26.02);
  frontCap(north,11.38,2.38,26.25);
  frontCap(north,27.61,2.62,26.73);
  for(const [u,tip] of [[18.94,23.82],[35.84,24.04]]){
    rings(side,u,2.63,[[14.02,2.62],[15.15,2.62,plaster,stone],
      [15.32,3.01,plaster,bright],[15.55,3.01,metal],[15.67,2.32,metal],
      [16.63,2.08],[18.82,1.82],[19.1,2.02,metal],[19.28,2.02,metal],
      [19.42,1.61],[20.61,.71],...spike(tip)
    ],tip,.9);
  }
  for(const [u,v,tip] of [[-3.13,3.19,23.92],[57.38,3.37,22.93]]){
    rings(side,u,v,[[14.02,3.14],[15.12,3.14,plaster,stone],[15.37,3.39,plaster,bright],
      [15.58,3.39,metal],[15.75,3.10,metal],[17.34,2.11],[tip-3.04,.74],...spike(tip)
    ],tip,.91);
  }
  // The six ridge flues are visible on the orthophoto; the cap projection
  // is estimated. Sink their bases into the roof slope.
  for(const u of [5.2,11.1,22.3,34.6,43.2,47.8]){
    rings(side,u,7.83,[[15.42,.37],[18.22,.37,plaster,stone],
      [18.26,.46,plaster,bright],[18.37,.46,plaster,bright]],18.37,.96);
  }
  // Front attic and its raised, recessed pediment above the main gate.
  const at=(u,h,d)=>main.point(16.64+u,-d,base+h*scale);
  const c=at(0,0,0),out=at(0,0,1),n=[out[0]-c[0],0,out[2]-c[2]];
  const tri=(r,lo,hi,d,col)=>builder.addTri(plaster,at(-r,lo,d),at(r,lo,d),at(0,hi,d),
    [0,0],[r,0],[r/2,(hi-lo)/2],n,col);
  tri(4.5,16.75,21.87,1.36,bright);
  tri(4.04,16.94,21.41,1.38,stone);
  for(const dir of [-1,1]){
    const a=at(dir*4.5,16.75,1.36),b=at(0,21.87,1.36),c=at(0,21.87,-2.26),d=at(dir*4.5,16.75,-2.26);
    builder.addQuad(slate,a,b,c,d,[0,0],[0,3],[2,3],[2,0],[0,1,0],null,true);
  }
}

export function renderCountyHouse46(b,builder,dem){
  if(b.i!==2408 || b.p.length!==100 || b.ho?.length)return false;
  const base=b.yg+.14,scale=b.h/15.32;
  const frames=[frame(b.p,4,19),frame(b.p,27,47),frame(b.p,86,1)];
  const limits=drawShell(b,builder,base,scale,frames);
  for(let i=0;i<b.p.length;i++)front(b,builder,i,base,limits[i],scale,dem);
  ornaments(builder,frames,base,scale);
  return true;
}
