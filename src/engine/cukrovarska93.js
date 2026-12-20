import {Color} from 'three';
import {roofBox} from './rimava.js';

// U along edge 0, V towards the opposite side. SRF1 tiles -12_-4
// and -13_-4. Keep both cadastral polygons intact. The roof and the
// columns follow measured offsets, including the last post beyond
// the edge of 4233. Only solid parts obstruct vehicles.
const paint=hex=>new Color('#'+hex).toArray();
const red=paint('bb253b'),blue=paint('537baa'),rail=paint('425671');
const silver=paint('ccd2d6'),white=paint('e3ded8'),gold=paint('dbb439');
const grey=paint('7c8085'),dark=paint('353940'),rose=paint('a62a42');
export function renderCukrovarska93(b,builder,grid){
  if((b.i!==4232&&b.i!==4233)||b.p?.length!==4||b.c!=='commercial'||b.ho?.length||b.airborneRoof)return false;
  const [x,z]=b.p[0],[a,c]=b.p[1],L=Math.hypot(a-x,c-z);
  const isBlue=b.i===4232;
  if(Math.abs(L-(isBlue?13.64:17.63))>.12)return false;
  const dx=(a-x)/L,dz=(c-z)/L,frame={x,z,dx,dz},base=b.yg+.14;
  const ring=(l,r,s,t)=>[[l,s],[r,s],[r,t],[l,t]].map(([u,v])=>[x+dx*u+dz*v,z+dz*u-dx*v]);
  const box=(l,r,s,t,y,h,col,key='plasterClean')=>
    roofBox(builder,frame,(l+r)/2,-(s+t)/2,base+y,base+h,r-l,t-s,key,col);
  const solid=(l,r,s,t,h,col)=>{
    box(l,r,s,t,-.42,h,col);
    grid.addPolygon(ring(l,r,s,t));
  };
  if(isBlue){
    // Photo 4232_2: four blue panels, narrower red corners and
    // horizontal joints. The other long face has a dark central bay.
    // The two lower returns stop at an open strip along V≈1..3.8.
    const d=b.h-4.65,clear=2.39+d;
    solid(.04,13.60,4.59,4.95,4.12+d,blue);
    for(const u of [.41,3.54,6.53,9.52,12.58])
      box(u-.036,u+.036,4.92,5.02,.04,4.12+d,rail);
    for(const h of [.88,1.72,2.56,3.4])
      box(.29,13.34,4.95,4.977,h,h+.025,rail);
    for(const [l,r] of [[.06,4.77],[8.73,13.57]])solid(l,r,-.12,.14,3.93+d,silver);
    solid(4.77,8.73,.63,.77,3.93+d,rail);
    box(4.77,8.73,-.12,.76,clear,3.93+d,blue);
    for(const [l,r] of [[.06,.39],[13.17,13.55]]){
      solid(l,r,.14,.87,clear,red);
      solid(l,r,3.94,4.59,clear,red);
      box(l,r,.14,4.6,clear,4.13+d,silver);
      for(const [lo,hi] of [[-.16,.16],[4.58,5.02]])
        box(l-.02,r+.02,lo,hi,-.09,4.56+d,red);
      for(const v of [.88,3.91]){
        box(l-.03,r+.03,v-.057,v+.057,.01,clear,gold);
        for(let j=0;j<4;j++)box(l-.035,r+.035,v-.062,v+.062,.22+j*.52,.42+j*.52,dark);
      }
    }
    // Ground levels differ between passes. The rear coping reads
    // 6.10 m above the scan datum, pavement 1.46..1.62 m.
    box(.02,13.61,-.16,4.98,3.93+d,4.51+d,blue);
    box(-.04,13.67,-.23,5.04,4.51+d,b.h-.015,red);
    box(.14,13.49,-.05,4.86,b.h-.016,b.h,grey,'roofBitumen');
    grid.addCeiling?.(ring(.04,13.60,.14,4.59),base+clear);
    return true;
  }

  // Bubble bay (OSM car_wash). Across both long faces the posts
  // align at 0.7, 5.7, 10.7, 13.5, 18.5 m. The 2.8 m equipment
  // room is solid between three drive-through bays. SRF1 pavement
  // is +.59, soffit 3.79, front fascia 4.59 and post tops 5.39.
  const d=b.h-5.13,clear=3.20+d,cap=4+d;
  const posts=[.71,5.72,10.73,13.51,18.55];
  for(const u of posts){
    solid(u-.14,u+.14,.37,6.04,clear,rose);
    for(const v of [.22,6.22]){
      solid(u-.21,u+.21,v-.17,v+.17,cap,red);
      box(u-.22,u+.22,v-.19,v+.19,.02,.21,grey);
      box(u-.23,u+.23,v-.20,v+.20,cap,4.72+d,red);
      box(u-.245,u+.245,v-.215,v+.215,4.72+d,4.80+d,silver);
    }
    box(u-.12,u+.12,.40,6.04,cap,4.74+d,white);
  }
  solid(10.87,13.37,.33,6.1,clear,grey);
  box(11.02,13.22,.28,.34,.11,clear-.17,silver);
  box(.50,18.77,.2,6.24,clear,cap,grey,'roofFlatWhite');
  for(const v of [.11,6.33]){
    box(.51,18.74,v-.10,v+.10,clear,cap,rose);
    box(.52,18.73,v-.11,v+.11,clear+.06,clear+.13,silver);
  }
  for(const u of [.71,18.55]){
    box(u-.17,u+.17,1.9,4.41,4.74+d,b.h,white);
  }
  grid.addCeiling?.(ring(.5,18.77,.01,6.43),base+clear);
  return true;
}
