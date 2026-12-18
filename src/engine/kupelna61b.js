import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// Kúpeľná 2. XGRIDS 1776946833.566489, 1778490844.538267 and SRF1.
// Three depth bands appear in the courtyard elevation. The green gate is
// ahead of the low return, the red attic shutter belongs to the inset
// gable. The lower parts of the windows behind the gate are concealed.
// The drawing preserves the cadastral wall and its original collision ring.
const paint=x=>new Color('#'+x).toArray();
const pale=paint('dfdcd2'),shadow=paint('665653'),wall=paint('b9aba2');
const cap=paint('bfb7b8'),iron=paint('403a38'),red=paint('8c2930');
const green=paint('22533e'),light=paint('386a4c');
export function renderKupelna61b(b,i,builder,base,sectionWalls,grid){
  const s=b.roof46;
  if(i!==0||b.i!==2757||b.c!=='house'||b.zbgis||b.west||b.h!==3.3||b.p.length!==7||
    s?.crest!==7.2404||s.v?.length!==99||b.sectionWindows?.[i]||(b.f?.[i]&1)||
    [...b.p[0],...b.p[1]].some((v,j)=>Math.abs(v-[154.1,446.5,151.3,451.9][j])>.001))return false;
  const f=localFacade47(b,0,builder,base),{box,face,L,n,p}=f;
  if(sectionWalls)sectionWalls[0]={tint:wall,exposed:true,street:false};
  const cuts=[{l:.88,r:2.41,b:1.04,t:2.76},{l:2.85,r:4.34,b:1.04,t:2.74}];
  perforatedWall(builder,f.at(0,0),[f.a,f.c],n,L,base,-3,b.h,cuts,wall);
  for(const {l,r,b:y,t} of cuts){
    f.side(l,y,t,-.16,0,1,shadow);f.side(r,y,t,-.16,0,-1,shadow);
    f.slab(l,r,y,-.16,0,[0,1,0],pale);f.slab(l,r,t,-.16,0,[0,-1,0],shadow);
    box(l,r,y,t,-.193,-.16,pale);
    face(l+.063,r-.063,y+.07,t-.067,-.147,undefined,'winGlassModern');
    for(const fraction of (l<1?[.72]:[.30,.71])){
      const x=l+(r-l)*fraction;
      box(x-.026,x+.026,y+.05,t-.05,-.149,-.093,pale);
    }
    box(l-.07,r+.07,y-.06,y,-.15,.048,pale);
  }
  // The actual gable uses the new seam vertices. The coincident edge
  // closes the vertical step without putting a second roof underneath.
  const pt=([x,z,y])=>[x,base+y,z];
  const [A,B,C]=s.v.slice(-3).map(pt);
  builder.addTri('plasterClean',A,B,C,[0,0],[1.51,0],[.73,.58],n,wall);
  const a=f.p(0,3.737,0),c=f.p(L,3.737,0);
  const top=([x,y,z])=>[x,y+.027,z];
  builder.addQuad('plasterClean',a,c,top(B),top(A),[0,0],[2,0],[2,.8],[0,.8],[0,1,0],cap,true);
  box(0,L,3.63,3.739,-.024,.11,shadow);
  for(let x=.39;x<L-.025;x+=.40)box(x,x+.016,3.735,3.759,-1.835,-.003,stone);
  box(2.15,2.93,3.736,5.16,-1.87,-1.815,shadow);
  box(2.192,2.89,3.769,5.12,-1.815,-1.779,red);
  box(2.186,2.896,4.40,4.43,-1.779,-1.759,paint('73252a'));
  box(2.80,2.84,4.22,4.32,-1.759,-1.725,iron);
  // One pedestrian leaf, two wide leaves, narrow return. Avoid using
  // wood texture projections or real photographs as gate materials.
  for(const u of [.047,.524,5.56,L-.045])box(u-.045,u+.045,-.06,2.47,.36,.48,iron);
  for(const [l,r] of [[.08,.48],[.594,2.61],[2.645,5.503],[5.615,L-.063]]){
    box(l,r,.192,2.45,.406,.456,green);
    for(let x=l+.066;x<r-.033;x+=.154)face(x,x+.019,.194,2.449,.46,light);
    box(l,r,2.433,2.47,.384,.48,light);
  }
  box(2.659,2.699,1.04,1.24,.46,.51,pale);
  box(2.55,2.696,1.194,1.224,.49,.54,stone);
  const [x,z]=f.at(L/2,.424);
  grid?.addOrientedBox?.(x,z,L/2,.066,Math.atan2(-f.c,f.a));
  return true;
}
const stone=paint('837974');
