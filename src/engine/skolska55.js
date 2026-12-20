import {renderHouseAerials61} from './houseAerials61.js';
import {Color} from 'three';
import {roofBox} from './rimava.js';
import {schoolFace} from './schoolFronts.js';
import {squareMesh,drawSquareRoof} from './squareRoofMesh.js';

// Školská 867/7. One cadastral ring with five wings and a low portal.
// Measured heights relative to yg+.14. U along edge 45, V perpendicular,
// origin at the minima of the rotated footprint. Profiles from SRF1 and
// GKÚ HRES. The crest on the original BU model is kept above the high wing.
const range=(a,b)=>Array.from({length:b-a+1},(_,j)=>a+j);
const cross=(x,s,r)=>[[s,0,r-s*x],[-s,0,r+s*x]];
const across=(x,s,r)=>cross(x,s,r).map(([m,,c])=>[0,m,c]);
const top=15.48;
const zones=[
  {p:[...range(65,76),...range(0,5)],e:top,
    planes:[...cross(60.11,.70,5.34),[0,.73,-1.05],[0,-.72,36.98]]},
  {p:range(40,52),e:15.36,
    planes:[...across(118.7,.64,4.92),[.7,0,0],[-.7,0,50.82]]},
  {p:[...range(5,13),...range(36,40),...range(52,57),...range(60,65)],e:12.48,
    planes:cross(62.1,.69,3.83)},
  {p:range(57,60),e:4.56,planes:[]},
  {p:range(14,34),e:7.34,planes:cross(35.56,.32,2.01)},
  {p:[13,14,34,35,36],e:5.03,planes:[]}
];
const fits=b=>b.i===2527&&b.c==='commercial'&&b.rf&&!b.zbgis&&!b.square&&b.p?.length===77&&!b.ho?.length&&!b.airborneRoof;
export function prepareSkolska55(models){
  for(const b of models)if(fits(b)){
    b.skolska55=true;
    b.h=top;
    b.r='roofTerra';
    b.rf={m:'hip'};
    b.estimate={h:top,source:'scan'};
    b.surveyRidge=20.82;
    b.rise=5.34;
    b.calibrated=false;
  }
}
function section(b,zone,h){
  const [ax,az]=b.p[45],[bx,bz]=b.p[46],L=Math.hypot(bx-ax,bz-az);
  const u=(bx-ax)/L,v=(bz-az)/L;
  const minU=Math.min(...b.p.map(([x,z])=>x*u+z*v));
  const minV=Math.min(...b.p.map(([x,z])=>z*u-x*v));
  const p=zone.p.map(i=>b.p[i]);
  const [[x,z],[a,c]]=p,d=Math.hypot(a-x,c-z),dx=(a-x)/d,dz=(c-z)/d;
  // Convert the shared plan into squareMesh's local basis at edge zero.
  const planes=zone.planes.map(([s,t,r])=>{
    const A=s*u-t*v,B=s*v+t*u;
    return [A*dx+B*dz,A*dz-B*dx,h+r+s*(x*u+z*v-minU)+t*(z*u-x*v-minV)];
  });
  const roof=squareMesh({p},{edge:0,eave:h,wings:planes.length?[planes]:[]});
  // Close the internal cuts down to the lower roof on both sides.
  // The portico's upper return receives a separate set of windows.
  roof.customWalls=zone.p.flatMap((i,k)=>
    zone.p[(k+1)%p.length]===(i+1)%b.p.length?[]:[k]);
  if(zone.p[0]===5){
    roof.returnEdge=zone.p.indexOf(57);
    roof.customWalls=roof.customWalls.filter(k=>k!==roof.returnEdge);
  }
  return roof;
}

const tint=s=>new Color('#'+s).toArray();
const render=tint('e7d4ca'),baseTone=tint('d1bdb5'),slab=tint('ad968c');
const shadow=tint('80635a'),trim=tint('f2e3d3'),footing=tint('bc827b');
const red=tint('985f50'),iron=tint('78463c'),dark=tint('78564d');
const seq=(x,d,n)=>Array.from({length:n},(_,j)=>x+j*d);
// Stacks centred on SRF1 returns at 5.0, 8.2 and 11.4 m. Registered
// photos 2527_70-1, 70-0, 74-1 and 68-1 show paired lights with doors
// in the middle, railings on the outer edge, no balcony at street level.
const banks={
  3:[seq(1.13,3.01,15),[8.66,23.71,38.76]],
  41:[seq(2.78,3.01,16),[13.31,28.36,43.41]],
  44:[[10.42],[10.42]],
  45:[seq(2.31,3.01,19),[9.84,24.89,39.94,54.99]],
  68:[[3.48,5.34,7.23,9.12],[6.31]],
  70:[[4.06,7.05,10.05,13.07,16.04],[11.56]],
  72:[[1.03,3.68],[]],
  74:[[2.83,5.84,8.35,11.38],[4.34]]
};
const low={
  10:seq(2.08,2.24,6), // six complete axes in drive 45
  54:seq(2.96,2.99,6),
  // In passes 26 and 15 the reveals start 38 cm closer to the
  // portico. The east bays in 1776946579.624542 show paired lights.
  62:seq(.75,3.01,7)
};
const flights=[5.06,8.24,11.42];
const widths=i=>i===44?2.31:i===68?7.46:4.89;

function portico(builder,frame,box,base){
  // Pass 26 resolves the steps through four clear lanes, with
  // median depths .27, .61, .92, 1.25, 1.50, 1.80 at intervals
  // of .16 in elevation. Match the first nosing to the lower DEM.
  const tread=(l,r,s)=>box(6.02,-(l+r)/2,-.66,s,11.44,r-l,slab);
  tread(0,.08,-.12);
  tread(.08,.15,.08);
  for(let n=0;n<6;n++)tread(.15+n*.30,.45+n*.30,.24+n*.16);
  tread(1.95,4.05,1.20);
  // Cross beam above the top step. The two sides of the dark
  // entrance remain opaque behind the stepped planted dividers.
  box(6.02,-1.80,3.57,4.03,11.44,.27,baseTone);
  for(const u of [.86,11.18])box(u,-3.93,1.20,4.01,1.12,.28,baseTone);
  // 1776946588.319130 and both SRF1 passes show four shrubs at
  // the steps. Their exact silhouette and the cap detail are estimates.
  const {x,z,dx,dz}=frame;
  for(const [u,h] of [[.73,2.13],[3.24,2.01],[5.91,2.08],[8.48,1.88],[11.3,0]]){
    box(u,-.91,-.6,1.23,.81,1.72,baseTone);
    box(u,-.91,1.23,1.31,.89,1.77,slab);
    if(!h)continue;
    const px=x+dx*u+dz*.83,pz=z+dz*u-dx*.83;
    const point=(k,r,y)=>[px+r*Math.cos(k*Math.PI/4),base+y,pz+r*Math.sin(k*Math.PI/4)];
    const green=[.48,.61,.32];
    for(let k=0;k<8;k++){
      const a=(k+.5)*Math.PI/4;
      for(const [s,t,r,d] of [[1.29,1.59,.23,.49],[1.59,h-.06,.49,.21]]){
        const m=(r-d)/(t-s),l=Math.hypot(1,m);
        builder.addQuad('grass',point(k,r,s),point(k+1,r,s),point(k+1,d,t),point(k,d,t),
          [0,0],[.22,0],[.22,.33],[0,.33],[Math.cos(a)/l,m/l,Math.sin(a)/l],green);
      }
      builder.addTri('grass',point(k,.21,h-.06),point(k+1,.21,h-.06),[px,base+h,pz],
        [0,0],[.17,0],[0,.1],[0,1,0],green);
    }
  }
}

function front(b,i,h,builder,base,dem,link=false){
  const A=b.p[i],B=b.p[link?60:(i+1)%b.p.length],len=Math.hypot(B[0]-A[0],B[1]-A[1]);
  const [x,z]=A,dx=(B[0]-x)/len,dz=(B[1]-z)/len,frame={x,z,dx,dz};
  const cells=[],bands=[],landings=[];
  const pane=(u,w,s,t,type='light',details={})=>{
    if(u-w/2<.08||u+w/2>len-.08||t>h-.1)return;
    const floor=dem.surfaceAt(x+u*dx,z+u*dz)-base;
    if(t-Math.max(s,floor+.1)>.25)cells.push({x:u,w,b:s,t,type,
      // Paired timber casements on the return (2527_72), no lower bar.
      ...(i===72&&t-s>1?{rail:[]}:{}),...details});
  };
  const band=(b,t,color,l=0,r=len)=>bands.push({b,t,l,r,color});
  band(-.65,.83,footing);
  if(h>8){
    band(.83,4.46,baseTone);
    band(4.55,4.69,trim);
    band(4.72,4.79,shadow);
    band(h-.36,h-.23,trim);
  }
  if(link){
    // Windows on the set-back wall are 4 m behind the portal.
    for(const s of [5.89,9.12])for(const u of [1.71,3.54,5.36,8.52])pane(u,1.3,s,s+1.54);
  }else if(banks[i]){
    const [xs,balconies]=banks[i],w=widths(i);
    for(const u of xs){
      pane(u,1.14,2.61,4.01);
      if(i!==44)pane(u,1.07,.23,.68);
      for(const s of flights){
        if(balconies.some(c=>Math.abs(u-c)<w/2+.24))continue;
        pane(u,1.23,s+.77,s+2.18);
      }
    }
    for(const u of balconies)for(const s of flights){
      if(s+2.18>h-.1)continue;
      landings.push([u,w,s]);
      if(i===44)pane(u,1.43,s+.03,s+2.18);
      else if(i===68){
        for(const [j,c] of xs.entries())pane(c,1.37,s+((j===0||j===3) ? .03 : .77),s+2.18);
      }else{
        pane(u,1.32,s+.03,s+2.18);
        for(const d of [-1.5,1.5])pane(u+d,1.35,s+.77,s+2.18);
      }
    }
  }else if(low[i]){
    for(const u of low[i]){
      pane(u,1.29,.29,.76);
      const detail=i===62?{mullions:[u],rail:[],depth:.22}:{};
      for(const s of [2.67,5.89,9.12])pane(u,1.32,s,s+1.49,'light',detail);
    }
  }else if(i===4){
    // Drive 45 (2527_4). The dark central doors are well behind the
    // side lights. Returns from the landing continue into the recess.
    pane(1.1,1.21,.34,3.08,'door',{depth:1.71});
    for(const [x,w] of [[.27,.36],[2.12,.73]])
      pane(x,w,.34,3.08,'light',{depth:.18,rail:[.8]});
    // A continuous vertical strip of small square blocks above the
    // stone band, from 5.08 to 14.04 m before the ground correction.
    pane(1.05,1.62,5.02,13.98,'light',{
      depth:.19,mullions:seq(.465,.195,7),rail:seq(1/45,1/45,44)
    });
  }else if(i===2||i===75){
    pane(i===2?.37:6.06,.51,1.61,2.37);
  }else if(i===26){
    // Nine separated dark apertures on the hall. Trees obstruct
    // the right part of this wall. No additional bays inferred.
    for(const u of seq(1.62,1.79,9))pane(u,1.33,3.99,5.3);
    band(5.62,5.81,shadow);
  }else if(i===58){
    // Rear glazing at -4.05 in pass 26 and -4.08 in pass 15.
    // The positions of the central bars follow the depth returns.
    pane(6.02,11.44,0,4.01,'door',{
      depth:4.05,mullions:[1.42,3.07,5.01,6.83,8.52,10.62],rail:[.79]
    });
  }
  // Timber-coloured sash surrounds visible in the close registered view.
  const sink={
    addTri:builder.addTri.bind(builder),addPanel:builder.addPanel?.bind(builder),
    addQuad(k,a,c,d,e,l,r,s,t,n,rgb){
      const timber=k==='trimWhite';
      builder.addQuad(timber?'plasterClean':k,a,c,d,e,l,r,s,t,n,timber?dark:rgb);
    }
  };
  const plan={cells,bands,color:render,canopy:i===4?[-.46,2.68,4.17,1.32]:null};
  if(link){
    // The upper return crosses the final landing in plan. End its
    // plaster and bands above the glazed entrance.
    plan.bottom=Math.min(4.09,Math.max(1.6,4.56+b.h-top));
    plan.bands=bands.filter(q=>q.b>=plan.bottom);
  }
  // The footprint must remain watertight even on an edited terrain
  // where a nominal window is now below grade.
  if(!schoolFace({...b,h},b.i+'_'+i,sink,base,dem,null,A,B,plan))
    schoolFace({...b,h},b.i+'_'+i,sink,base,dem,null,A,B,{...plan,cells:[]});
  const box=(u,v,s,t,w,d,tone)=>roofBox(builder,frame,u,v,base+s,base+t,w,d,'plasterClean',tone);
  if(i===4){
    // U follows the rendering wall. The west end projects beyond the
    // map vertex at the shallow bend between edges 3 and 4.
    box(1.11,.415,-.82,.34,3.14,.86,slab);
    for(let n=0;n<3;n++)box(1.11,.995+n*.30,-.82,.18-n*.16,3.14,.30,slab);
    // Finer course directly above the entrance hood.
    box(1.11,.11,4.77,4.96,3.14,.25,trim);
  }
  if(i===10){
    // Two rainwater pipes bookend the bank of six double casements.
    for(const u of [.91,14.22])box(u,.081,-.43,h-.18,.095,.173,dark);
  }
  if(i===58&&cells.length)portico(builder,frame,box,base);
  if(h>8){
    box(len/2,.085,h-.2,h-.05,len,.19,trim);
    if(len>2.6)box(len/2,.055,4.45,4.53,len,.15,trim);
  }
  // Measured mean depth about 0.6 m. The panels at either end leave
  // a narrow open section opposite the double doors in the photo.
  for(const [u,w,s] of landings){
    const d=i===44 ? .58 : .64;
    box(u,d/2,s-.17,s,w,d+.03,slab);
    for(const side of [-1,1]){
      const x=u+side*(w/2-.045);
      box(x,d/2,s+.93,s+.975,.046,d,iron);
      box(x,d/2,s+.12,s+.16,.04,d,iron);
      if(w>3)box(u+side*w*.32,d-.04,s+.18,s+.69,w*.32,.043,red);
    }
    for(const cut of [-.49,-.16,.16,.49]){
      box(u+cut*w,d-.046,s,s+.95,.044,.045,iron);
    }
    for(const t of [.12,.69,.93])box(u,d-.04,s+t,s+t+.041,w,.048,iron);
  }
  return true;
}

export function renderSkolska55(b,builder,dem,collider){
  if(!b.skolska55||!fits(b))return false;
  const base=b.yg+.14;
  for(const zone of zones){
    const h=Math.max(1.6,zone.e+b.h-top);
    const roof=section(b,zone,h);
    // 60–57 is an internal seam of the porch roof. A closing
    // wall here would cut through the stairs before the doors.
    const squareRoof=zone.p[0]===57?{...roof,customWalls:[]}:roof;
    const shell={h,squareRoof,square:{color:'#e7d4ca'}};
    drawSquareRoof(builder,shell,base+h,zone.planes.length?b.r:'roofBitumen');
    for(const [j,i] of zone.p.entries()){
      const link=j===roof.returnEdge;
      if(roof.customWalls.includes(j)&&!link)continue;
      front(b,i,h,builder,base,dem,link);
    }
  }
  renderHouseAerials61(b,builder,base+b.h);
  collider.addPolygon(b.p);
  const [x,z]=b.p[4],[a,c]=b.p[5],L=Math.hypot(a-x,c-z);
  const dx=(a-x)/L,dz=(c-z)/L;
  collider.addPolygon([[-.46,-.04],[-.46,1.745],[2.68,1.745],[2.68,-.04]]
    .map(([u,d])=>[x+dx*u-dz*d,z+dz*u+dx*d]));
  return true;
}
