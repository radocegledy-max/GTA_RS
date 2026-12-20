import {squareMesh} from './squareRoofMesh.js';

// Svätoplukova 417/20. All three GKÚ Bratislava/NLC ortho cycles show
// a roof on C 852422_64/2 and an open rear court on 64/1 and 64/3.
// The original plan extends 10 m into that court and misses a 3 m
// return on the street. Retain the source ring and registry links.
// Merge nearly collinear vertices of C 64/2. Inset the shared edge by
// 2 cm to clear the rounded wall of #4511.
const original=[[-263.7,-204.6],[-246.1,-220.1],[-247,-221.1],[-248,-220.2],[-249.2,-221.5],
  [-241.7,-228.4],[-245.3,-232.4],[-246.5,-231.5],[-252.8,-225.7],[-269.2,-211.3]];
const outline=[[-256.20,-206.94],[-257.98,-209.06],[-254.95,-211.72],[-255.15,-211.95],
  [-247.09,-219.02],[-252.87,-225.65],[-269.31,-211.13],[-261.734,-201.804]];
const matches=b=>b.i===4704&&b.c==='historic'&&!b.airborneRoof&&!b.zbgis&&!b.ho?.length&&
  b.p?.length===original.length&&original.every(([x,z],i)=>b.p[i][0]===x&&b.p[i][1]===z);

// The front BU 435C14CE-CCD6-4043-AD7F-1B4EA02079F4 gives 10 m above
// lowest ground. The 7 m BU polygon at the rear cuts across the same
// visible ridge. Keep the existing estimated eave and interpolate the
// slopes to the higher reference. No street scan in this slot.
const u0=11.63798,v0=8.79571;
const side=(a,c,height)=>[height/(c-a),-a*height/(c-a)];
function profile(b){
  const rise=b.rise;
  const [a,k]=side(.22,3.93,rise),[c,l]=side(7.60,3.93,rise);
  const [d,m]=side(.07,4.06,rise),[f,n]=side(8.92,4.06,rise);
  const wings=[[[a,0,k],[0,d,m],[0,f,n]],[[a,0,k],[c,0,l],[0,d,m]]]
    .map(wing=>wing.map(([s,t,h])=>[s,-t,b.h+h+s*u0+t*v0]));
  return squareMesh({p:outline},{edge:3,eave:b.h,wings});
}

export function prepareSvatoplukova4704(b){
  if(!matches(b)||b.rf?.m!=='mansard'||b.h!==7.5||b.sectionEave||b.calibrated||b.estimate)return;
  b.surveyRidge=Number((10-Math.max(0,b.yg-b.y0)).toFixed(2));
  b.rise=Number((b.surveyRidge-b.h).toFixed(2));
  b.rf={m:'hip'};
  b.r='roofTerra';
  b.svatoplukova4704=profile(b);
}

export function shell4704(b){
  if(!b.svatoplukova4704||!matches(b))return b;
  return {...b,p:outline.map(q=>q.slice()),f:[0,0,0,0,0,0,2,1],civicRoof58:b.svatoplukova4704};
}

// Centres from separate local brightness maxima in the HRES image.
// Light sizes, frame section and glazing depth are estimates. U runs
// into the court and V follows the street from the north-west corner.
export function lights4704(b,builder,top){
  const {x,z,tx,tz}=b.civicRoof58;
  const point=(u,v,h)=>[x+tx*(u-u0)-tz*(v-v0),top+h,z+tz*(u-u0)+tx*(v-v0)];
  function light(u,v,front,lo,hi){
    const [s,c]=side(lo,hi,b.rise);
    const at=(a,d,h)=>{
      const p=u+(front?d:a),q=v+(front?a:d);
      return point(p,q,(front?p:q)*s+c+h);
    };
    const n=front?[-s*tx,1,-s*tz]:[s*tz,1,-s*tx],L=Math.hypot(...n);
    const w=.34,t=.53/Math.hypot(1,s);
    function pane(l,r,a,d,h,mat,color){
      builder.addQuad(mat,at(l,a,h),at(r,a,h),at(r,d,h),at(l,d,h),
        [0,0],[1,0],[1,1],[0,1],n.map(k=>k/L),color);
    }
    const border=[.30,.32,.32];
    const corners=[[-w,-t],[w,-t],[w,t],[-w,t]];
    for(let i=0;i<4;i++){
      const [x,y]=corners[i],[a,d]=corners[(i+1)%4];
      const p=front?y:x,q=front?x:y;
      const du=front?d:a,dv=front?a:d;
      const nx=(p+du)/2,nz=(q+dv)/2;
      builder.addQuad('anthraciteMetal',at(x,y,-.012),at(a,d,-.012),at(a,d,.035),at(x,y,.035),
        [0,0],[1,0],[1,.06],[0,.06],[(tx*nx-tz*nz)/Math.hypot(nx,nz),0,(tz*nx+tx*nz)/Math.hypot(nx,nz)],border);
    }
    pane(-w,w,-t,t,.035,'anthraciteMetal',border);
    pane(-w+.056,w-.056,-t+.05,t-.05,.049,'winGlassModern',[.74,.81,.89]);
  }
  for(const v of [2.25,3.2,5.2,6.1,8,8.9])light(1.0,v,true,.22,3.93);
  for(const u of [3.6,5.1,5.9,8.3,10.35,12.25,13.1,15.8,16.85,17.7,19.55,20.55])
    light(u,1.15,false,.07,4.06);
  for(const u of [15.9,16.75,17.8,19.6,20.55])light(u,7.3,false,8.92,4.06);
}
