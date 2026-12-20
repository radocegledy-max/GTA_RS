import earcut from 'earcut';
import {Color} from 'three';

// Four facing rows. Across the two SRF1 driveways the low edges read
// y=0.65–0.87 and the high edges y=2.2–2.4 in world coordinates.
// Ignore the shorter, displaced second pass over the middle pair.
// Each unit keeps its footprint, gate, collider and editable height.
function court(b) {
  const u=([x,z])=>.74651327*(x+1485.95)-.66537052*(z-409.85);
  const x=b.p.map(u);
  const middle=x.reduce((s,v)=>s+v,0)/x.length;
  const front=(middle<6 || (middle>16 && middle<25)) ? 1 : -1;
  let entry=-1,best=-Infinity;
  b.p.forEach(([a,c],i)=>{
    const [d,e]=b.p[(i+1)%b.p.length];
    const len=Math.hypot(d-a,e-c);
    if(len<2.35)return;
    const direction=(-.74651327*(e-c)-.66537052*(d-a))*front/len;
    if(direction>best){entry=i;best=direction;}
  });
  if(entry<0 || best<.88)throw Error('Garage threshold changed: '+b.i);
  const values=x.map(v=>-v*front);
  const low=Math.min(...values), span=Math.max(...values)-low;
  b.garageEntry=entry;
  b.f=b.f.map((flag,i)=>i===entry?2:flag&1);
  b.h=.65-b.yg-.14;
  b.rise=1.72;
  b.garageSlope=values.map(v=>.08+(v-low)/span*1.64);
  b.rf={m:'shed'};
  b.r='roofBitumen';
  b.surveyRidge=b.h+b.rise;
  b.estimate={source:'scan',h:b.h};
  b.calibrated=false;
}

// Measured eaves and modelled crests above the street, then ridge endpoints.
// Independent horizontal roof bands are used where the scan is incomplete.
// INSPIRE use is transferred only to matching sections of the same building.
const sections={
  // The red slope in 2649 rises from 2.6 to 5.27 m across the garage.
  // Pairs are inset from the end walls. The obscured reverse is inferred.
  2649:[2.57,5.22,'garage','roofTerra',[291.734,542.707],[288.778,547.811]],
  // The BU plan at 5977 is correct but its height ends near the eaves.
  // Both the SRF1 red band and the orthomosaic show the short hip ends.
  5977:[3.18,4.78,'garage','roofTerra',[616.051,-364.641],[612.759,-361.386]],
  // The pink roof at 4095 rises from 4.1 m to 5.6 m over the first 7 m.
  // Its two BU footprints are office and commerce, covering 98% of the plan.
  4095:[4.08,5.75,'commercial','roofTerra',[-827.155,-969.914],[-860.965,-942.37]],
  // The adjacent commercial wing has a continuous 5 m parapet.
  5576:[4.58,5,'commercial','roofBitumen'],
  // The south end of the trade building on Dr. V. Clementisa has a narrow
  // pitched centre flanked by four shorter sections with a flat roof.
  1856:[3.48,3.90,'commercial','roofBitumen'],
  1857:[3.67,4.09,'commercial','roofBitumen'],
  1858:[3.61,4.03,'commercial','roofBitumen'],
  1860:[3.48,3.90,'commercial','roofBitumen'],
  1859:[4.08,5.11,'commercial','roofBitumen',[-1592.112,123.523],[-1602.911,113.314]],
  // Two residential sections of the 8 m BU footprint at B. Bartóka 1053/34.
  // Use the coherent lower pass, not the echoes rising to 10–12 m.
  3136:[5.70,7.98,'house','roofTerra',[-28.958,195.61],[-29.604,204.49]],
  3212:[4.43,6.32,'house','roofTerra',[-29.649,204.707],[-30.142,211.49]],
  // The partial pitches over these extensions agree with the 6 m BU rows.
  3340:[4.39,6.10,'house','roofSlate',[536.535,-64.436],[533.165,-59.814]],
  4997:[4.43,6.09,'house','roofSlate',[63.16,-618.482],[60.672,-614.27]],
  // Ancillary volumes. 5057 has a second set of high returns crossing the
  // registered lower pitch. Use the lower plane rather than the 8.8 m echo.
  5057:[4.28,6.85,'garage','roofSlate',[313.33,-163.664],[307.15,-168.164]],
  5343:[4.64,5.45,'garage','roofTerra',[-323.482,-966.365],[-324.698,-960.283]],
  2824:[2.78,4.49,'garage','roofTerra',[169.74,249.85],[166.684,247.57]]
};

export function applyGarageSurvey(models) {
  for(const b of models) {
    if(b.i>=947 && b.i<=1023 && b.c==='garage') {
      court(b);
      continue;
    }
    // Photo 1653_0 shows the timber end. Across the 3.8 m span,
    // the two planes meet at 3.35 m, below a separate narrow return.
    if(b.i===1653 && b.c==='garage' && b.p.length===4 && !b.zbgis){
      b.h=2.14;
      b.rise=1.21;
      b.surveyRidge=3.35;
      b.rf={m:'hip',e:b.p};
      b.garageGable={edge:0};
      b.estimate={source:'scan',h:b.h};
      b.calibrated=false;
      continue;
    }
    const section=sections[b.i];
    if(!section || (b.zbgis && b.i!==5977) || b.square)continue;
    const [h,crest,category,material,a,c]=section;
    b.c=category;
    b.r=material;
    if(category!=='garage')b.w='plasterClean';
    b.h=h;
    b.estimate={source:'scan',h};
    b.calibrated=false;
    if(a) {
      // A 96 mm strip inside the measured plan closes both roof slopes
      // with the same triangulator used by other survey profiles.
      const dx=c[0]-a[0],dz=c[1]-a[1],s=.048/Math.hypot(dx,dz);
      const side=([x,z],k)=>[x-dz*s*k,z+dx*s*k];
      const strip=[side(a,1),side(c,1),side(c,-1),side(a,-1)];
      b.rise=crest-h;
      b.surveyRidge=crest;
      b.rf={m:'mansard',e:b.p,k:[[strip,[]]]};
    } else {
      delete b.rise;
      delete b.surveyRidge;
      b.rf={m:'flat'};
    }
  }
}

export function renderGarageSurvey(b,yTop,builder,roofKey,roofRgb) {
  if(!b.garageSlope)return false;
  const high=b.p.map(([x,z],i)=>[x,yTop+b.garageSlope[i],z]);
  const uv=high.map(([x,,z])=>[x/3,z/3]);
  const ids=earcut(b.p.flat());
  for(let i=0;i<ids.length;i+=3) {
    const [a,c,d]=ids.slice(i,i+3);
    builder.addTri(roofKey,high[a],high[d],high[c],uv[a],uv[d],uv[c],[0,1,0],roofRgb,true);
  }
  high.forEach(([x,y,z],i)=>{
    const j=(i+1)%high.length;
    const [u,v,w]=high[j];
    const len=Math.hypot(u-x,w-z);
    const n=[(z-w)/len,0,(u-x)/len];
    const top=b.slopePaint?.[i];
    builder.addQuad('plasterClean',[x,yTop,z],[u,yTop,w],high[j],high[i],
      [0,0],[len/3,0],[len/3,(v-yTop)/3],[0,(y-yTop)/3],n,top?new Color(top).toArray():[.67,.66,.63],true);
  });
  return true;
}
