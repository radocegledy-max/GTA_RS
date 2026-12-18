import {roofBox} from './rimava.js';

// Registered SRF1 strips, the isolated west11 checkpoint, façade atlas
// and GKÚ/NLC orthophoto. The U axes follow each run of separate parcels.
// The canopy behind the fronts of 4315 and 4717 is not a roof sample.
const east=new Set([4309,4488,4277,4453,4484,4387,4350,4341,4357,4459,4464,
  4285,4379,4439,4471,4311,4367,4463,4338,4315,4365,4404,4419,4446,4292,
  4331,4395,4430,4289,4384,4469]);
const north=new Set([4724,4720,4727,4722,4714,4716,4729,4712,4723,4725,4717,4718,4713,4715,4726]);
const court=new Set([1328,1292,1299,1304,1309,1295,1302,1307,2371]);
const lots={
  1306:[-699,415.5,1.48],
  1315:[-673,423.6,2.51],
  1327:[-650,430.6,2.48],
};

// Fixed edges of the earlier individual roof fits. At the two ends of
// each partly occluded strip the new bays must meet the existing surveys.
const joints=new Map([
  ['-131.5,-552.6',9.123],['-136.6,-556.4',8.615],
  ['-687.5,419.1',-1.243],['-689.2,424.8',-1.444],
  ['-664.4,426.2',-1.263],['-666.1,431.9',-1.519],
  ['-655.8,428.9',-1.305],['-657.5,434.5',-1.536],
  ['-618.4,440.3',-1.343],['-620.1,446',-1.564],
]);
const clamp=t=>Math.max(0,Math.min(1,t));
function fit(b,x0,z0,dx,dz,profile,min,max){
  const local=b.p.map(([x,z])=>[(x-x0)*dx+(z-z0)*dz,(z-z0)*dx-(x-x0)*dz]);
  if(!local.every(([u,v])=>u>=min&&u<=max&&Math.abs(v)<3.7))return;
  const levels=local.map(([u,v],i)=>joints.get(b.p[i].join(','))??profile(u,v));
  const low=Math.min(...levels)-.08;
  const h=low-b.yg-.14;
  if(h<1.95||h>3.5)return;
  b.h=h;
  b.garageSlope=levels.map(y=>y-low);
  b.rise=Math.max(...b.garageSlope);
  b.surveyRidge=h+b.rise;
  b.rf={m:'shed'};
  b.garageBank56=true;
}

export function prepareGarageBanks56(models){
  for(const b of models){
    if(b.c!=='garage'||b.zbgis||b.west||b.ho?.length||b.garageSlope||b.garageGable||
       b.p.length<4||b.p.length>5||!Number.isFinite(b.yg))continue;
    if(b.i>=1913&&b.i<=1932){
      // A section along every party wall used to descend by 1.36 m.
      // west11 shows a single ridge over the twenty doors. Keep the
      // measured crest and use the 1.10 m eave in world coordinates.
      if(b.rf?.m!=='mansard'||b.p.length!==4||!Number.isFinite(b.surveyRidge)||
         Math.abs(b.yg+.14+b.surveyRidge-2.29)>.01||
         b.p.some(([x,z])=>x< -1536||x> -1484||z<408||z>465))continue;
      b.h=1.10-b.yg-.14;
      b.rise=1.19;
      b.garageGable={edge:1};
      b.rf={m:'hip',e:b.p};
      b.garageBank56=true;
    }else if(b.rf?.m!=='flat')continue;
    else if(east.has(b.i)){
      // Front course rises with the lane. The crossfall is visible
      // at 4438–4319. Taper it out behind the obscured western end.
      fit(b,-158.054,-522.567,.59973635,-.80019767,(u,v)=>{
        const front=u<-22?8.82+.0066*u:u< -5?8.68:u<18?8.88:
          8.88+.32*clamp((u-18)/6);
        return front-.49*clamp((u-13)/20)*clamp((3.2-v)/6.36);
      },-69,41);
    }else if(north.has(b.i)){
      // Under the trees there is no reliable rear scan. Carry the
      // front course through the depth. 4726 is a separate end bay.
      fit(b,102.593,-340.77166667,-.69824288,-.71586094,
        u=>8.02+.22*clamp((u+33)/18)+.30*clamp((u-3)/8),-42,15);
    }else if(court.has(b.i)){
      // Continue the shallow pitch between the adjacent measured bays.
      fit(b,-702.7485,417.5655,.95621898,.29265213,
        (u,v)=>-1.39-.041*v-.00052*u,14,92);
    }else if(lots[b.i]){
      const [x,z,height]=lots[b.i];
      if(b.p.length!==4||Math.hypot(x-b.p[0][0],z-b.p[0][1])>.001)continue;
      // Preserve source ID and selectable cadastral outline. These are
      // open plots between garaged runs, like the planted beds in utility49.
      b.openLot56=true;
      b.c='terrace';
      b.h=height;
      delete b.rise;
      delete b.surveyRidge;
    }else continue;
    if(!b.garageBank56&&!b.openLot56)continue;
    b.estimate={source:'scan',h:b.h};
    b.calibrated=false;
  }
}

// Parcels 4050/31, /22, /14: no linked BU structure. SRF1 has ground
// across the middle and separate boundary returns. Close the boundaries
// only. The rear thicket on /31 is approximated by a short planted strip.
export function renderOpenLot56(b,builder,dem,grid){
  if(!b.openLot56||!lots[b.i])return false;
  const y=b.yg+.14;
  const side=(i,h,hedge=false)=>{
    const [x,z]=b.p[i],[a,c]=b.p[(i+1)%4],L=Math.hypot(a-x,c-z);
    const dx=(a-x)/L,dz=(c-z)/L,axis={x,z,dx,dz};
    const pt=(u,d)=>[x+dx*u-dz*d,z+dz*u+dx*d];
    const d=hedge?.45:.125;
    grid.addPolygon([pt(0,0),pt(L,0),pt(L,-d),pt(0,-d)]);
    if(hedge){
      for(const [j,t] of [.71,.9,.76,1,.94,.78,.85].entries()){
        const u=(j+.5)*L/7;
        roofBox(builder,axis,u,-d*.5,y-.23,y+h*t,L/7+.002,d,'grass',[.52,.62,.34]);
      }
    }else{
      roofBox(builder,axis,L/2,-d*.5,y-.24,y+h,L,d,'concreteFence');
    }
  };
  side(3,b.h,b.i===1306);
  if(b.i!==1306)side(1,Math.min(b.h-.1,b.i===1315?2.03:2.08));
  const q=b.p.map(([x,z])=>[x,dem.surfaceAt(x,z)+.036,z]);
  const uv=q.map(([x,,z])=>[x/3,z/3]);
  builder.addQuad(b.i===1315?'plinthArch':'grass',...q,...uv,[0,1,0]);
  return true;
}
