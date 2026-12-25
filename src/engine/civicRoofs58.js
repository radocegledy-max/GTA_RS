import {squareMesh,drawSquareRoof} from './squareRoofMesh.js';
import {prepareSvatoplukova4704,lights4704} from './svatoplukova4704.js';
import {renderPublicRoof46} from './publicRoofs46.js';

// U,V follow the indicated long edge. GKÚ HRES fixes plan geometry
// and finish. Align each new roof to its
// registered footprint rather than pulling in a neighbouring parapet.
const ridge=(v,lo,hi,h)=>[[0,h/(v-lo),-lo*h/(v-lo)],[0,-h/(hi-v),hi*h/(hi-v)]];
const hip=(w,d,h,cut=d/2)=>[...ridge(d/2,0,d,h),[h/cut,0,0],[-h/cut,0,w*h/cut]];
const box=(l,r,s,t,h)=>[[0,0,h],[50,0,-50*l],[-50,0,50*r],[0,50,-50*s],[0,-50,50*t]];
const plans={
  // The primary classroom hall has a continuous red hip with a short
  // central ridge. No ridge samples survive the street scan. Keep its
  // surveyed 11.44 m wall and estimate pitch from the matching school hips.
  5:[4,2,'commercial',[hip(49.51,19.15,3.2,9.3)]],
  1722:[4,2,'commercial',[hip(43.49,18.92,3.2,9.24)]],
  // Raised bay opposite the mast. The steep interruption spans
  // U=6.1..13.4. The two sides of the raised bay can be seen in HRES.
  // Airborne scan (DMP 1.0, 2019–2020) in this frame: eave 17.05 m, ridge
  // 18.7 m at V=9.7 (rise 1.7, not the 3.2 borrowed from the other school
  // hips), hip ends reach the ridge 10.3 m in, and the bay stands on the
  // wall of edge 0 (V=19.37 in this frame) back to V=11.77, with a nearly
  // level top at 19.2–19.6 m.
  1724:[4,0,'commercial',[
    hip(49.36,19.37,1.7,10.3),
    box(6.1,13.4,11.77,19.37,2.4)
  ]],
  // End of the red ridge against a white equipment terrace. The long
  // box front is measured at U=40.9 and 11.74 m above the local datum.
  // Two narrow returns at U=37.3..38.3 reach 12.62 m.
  1725:[10,1,'commercial',[
    [...ridge(10.59,1.19,20.05,2.36),[.252,0,0],[-40,0,40*36.84]],
    box(37.24,40.94,3.34,10.4,3.11),box(37.28,39.98,10.4,15.78,2.23),
    box(42.08,43.32,3.45,12.67,2.23),box(37.21,38.18,.99,3.36,3.99),
    box(37.3,38.26,16.3,17.13,3.99)
  ]],
  // 3155_2-0 and 3155_2-1 show an uninterrupted horizontal parapet.
  // Three measured edges reach 7.72 m, the back only 6.60 m. One red
  // sheet drains to the rear in HRES. Lip width and fall are estimated.
  3155:[4,0,'house',[
    [[0,-.96/5.1393312,.96]],
    [[0,0,1.12],[0,-40,9]],
    [[0,0,1.12],[-40,0,11]],
    [[0,0,1.12],[40,0,-432.8]]
  ]]
};

export function prepareCivicRoofs58(models){
  for(const b of models){
    // Šrobárova 736/15. The two halves of one SRF1 roof plane give
    // rises of 0.462 and 0.452 m per metre. Retain the independent BU
    // top rather than applying a vertical shift to the merged scans.
    if(b.i===2413&&b.c==='house'&&b.p.length===4&&b.rf?.e?.length===4&&
        b.rf.m==='hip'&&!b.airborneRoof&&!b.ho?.length&&!b.sectionEave){
      b.r='roofBrownTile';
      b.h=4.46;
      b.rise=2.44;
      b.surveyRidge=6.9;
      b.estimate={source:'scan',h:b.h};
      b.calibrated=false;
      continue;
    }
    if(b.i===4704)prepareSvatoplukova4704(b);
    const s=plans[b.i];
    if(!s||b.p.length!==s[0]||b.c!==s[2]||!b.rf||b.airborneRoof||b.ho?.length||b.sectionEave)continue;
    if(b.i===3155){
      // In each of two strips at street level SRF1 gives +1.00 m.
      // Use differences from this local foot, not raw game elevations.
      b.h=5.6;
      b.x='#bfc6ce';
      b.estimate={source:'scan',h:b.h};
      b.calibrated=false;
    }
    const [,edge,,planes]=s;
    const [x,z]=b.p[edge],[a,c]=b.p[(edge+1)%b.p.length];
    const len=Math.hypot(a-x,c-z),dx=(a-x)/len,dz=(c-z)/len;
    const u=Math.min(...b.p.map(([X,Z])=>(X-x)*dx+(Z-z)*dz));
    const v=Math.min(...b.p.map(([X,Z])=>(Z-z)*dx-(X-x)*dz));
    const wings=planes.map(wing=>wing.map(([s,t,h])=>[s,-t,b.h+h-s*u-t*v]));
    b.rf={m:'hip'};
    b.r='roofTerra';
    b.civicRoof58=squareMesh(b,{edge,eave:b.h,wings});
    b.surveyRidge=Number(b.civicRoof58.top.toFixed(2));
    b.rise=Number((b.surveyRidge-b.h).toFixed(2));
  }
}

export function renderCivicRoof58(b,builder,top,key,color){
  const profile=b.civicRoof58,square={color:b.x||'#d4d0c7'};
  if(b.i===4704)lights4704(b,builder,top);
  if(b.i===1724)renderPublicRoof46(b,builder,top);
  const emit=(cells,material,tint)=>drawSquareRoof(builder,{...b,square,squareRoof:{...profile,cells}},top,material,tint);
  if(b.i!==1725&&b.i!==3155)return emit(profile.cells,key,color);
  const flat=([,[s,t]])=>!s&&!t;
  emit(profile.cells.filter(flat),b.i===3155?'anthraciteMetal':'roofFlatWhite');
  emit(profile.cells.filter(cell=>!flat(cell)),key,color);
}
