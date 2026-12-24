import {Color} from 'three';
import {localFacade47} from './retail47.js';

// OSM 1443203072 encloses a yard. The older GKÚ/NLC image shows
// construction. The April 2026 street section resolves separate silhouettes
// through the fence, with open sky between them. Preserve the editable site
// and its collision ring. The rear limit of the low roof is approximate.
const ring=[[-2781.74,-1591.81],[-2744.17,-1519.05],[-2650.39,-1567.46],[-2687.97,-1640.22]];
function matches(b){
  return b.i===6497&&b.west==='osm/1443203072'&&b.c==='industrial'&&
    b.rf?.m==='flat'&&!b.calibrated&&!b.zbgis&&!b.airborneRoof&&!b.square&&
    !b.ho?.length&&!b.f?.some(Boolean)&&b.p?.length===4&&
    ring.every(([x,z],i)=>b.p[i]?.[0]===x&&b.p[i][1]===z)&&
    Math.abs(b.yg-(b.groundShift||0)+.14-6.153)<.01;
}

export function prepareWestYard75(models){
  for(const b of models)if(matches(b)&&b.h===5.4&&!b.estimate&&!b.surveyRidge){
    Object.assign(b,{h:7.26,rise:1.10,surveyRidge:8.36,westYard75:true,
      estimate:{source:'scan',h:7.26}});
  }
}

const paint=s=>new Color('#'+s).toArray();
const steel=paint('647286'),slate=paint('445267'),zinc=paint('929ba6');
const concrete=paint('afaead'),pale=paint('d1d1cf'),rail=paint('566360');
const up=[0,1,0];
const neg=n=>n.map(x=>-x);

function perimeter(b,builder,base,dem){
  // Keep the plinth against the local terrain on all four sides. The
  // west extension DEM changes by almost 6 m over this single polygon.
  for(let i=0;i<4;i++){
    const g=localFacade47(b,i,builder,base),count=Math.ceil(g.L/2.5);
    const y=u=>dem.surfaceAt(...g.at(u,0))-base;
    for(let j=0;j<count;j++){
      const l=j*g.L/count,r=(j+1)*g.L/count;
      const a=y(l),c=y(r);
      g.box(l,l+.075,a-.26,a+2.18,-.086,0,steel);
      const panel=(low,high,tint,d)=>{
        const q=[g.p(l,a+low,d),g.p(r,c+low,d),g.p(r,c+high,d),g.p(l,a+high,d)];
        for(const n of [g.n,neg(g.n)])
          builder.addQuad('plasterClean',...q,[0,0],[1,0],[1,1],[0,1],n,tint);
      };
      panel(-.27,.28,concrete,-.035);
      for(const h of [.26,1.14,2.06])panel(h,h+.066,rail,-.045);
      // The closed entry reads as one pale rectangular field from the road.
      if(i===2&&l>59&&r<69){
        panel(.18,2.15,pale,-.062);
        continue;
      }
      for(let k=1;k<9;k++){
        const s=l+(r-l)*k/9,h=a+(c-a)*k/9;
        const q=[g.p(s,h+.27,-.043),g.p(s+.025,h+.27,-.043),
                 g.p(s+.025,h+2.09,-.043),g.p(s,h+2.09,-.043)];
        for(const n of [g.n,neg(g.n)])
          builder.addQuad('plasterClean',...q,[0,0],[1,0],[1,1],[0,1],n,rail);
      }
    }
  }
}

export function renderWestYard75(b,builder,base,dem,grid){
  if(!b.westYard75||!matches(b)||b.h!==7.26||b.surveyRidge!==8.36)return false;
  grid.addPolygon(b.p);
  perimeter(b,builder,base,dem);
  // U along source edge 1, V inwards and elevations relative to the
  // original street datum. The plinth only covers the visible level part.
  const f=localFacade47(b,1,builder,base),east=[f.a,0,f.c];
  const p=(u,v,h)=>f.p(u,h,-v);
  const box=(l,r,s,t,x,y,c)=>f.box(l,r,x,y,-t,-s,c);
  box(54,105.15,1,79,-2.36,-1.34,concrete);
  // Fold a plate over each measured section and close the ends. Interior
  // partitions below the roofline and the far side remain schematic.
  function cover(l,r,s,t,h1,h2,thick){
    const q=[p(l,s,h1),p(r,s,h1),p(r,t,h2),p(l,t,h2)];
    const lower=q.map(([x,y,z])=>[x,y-thick,z]);
    const add=(m,pts,n)=>builder.addQuad(m,...pts,[0,0],[(r-l)/4,0],[(r-l)/4,(t-s)/4],[0,(t-s)/4],n,slate,true);
    add('roofFlatWhite',q,up);add('plasterClean',lower,neg(up));
    for(const [i,n]of [f.n,east,neg(f.n),neg(east)].entries()){
      const j=(i+1)%4;
      add('plasterClean',[q[i],q[j],lower[j],lower[i]],n);
    }
  }
  // The gable at 72.5 m spans 11.6 m. The darker end continues at
  // least to U=50 m. The ridge is clearly visible between its two slopes.
  box(50,72.52,62.6,74.18,-1.58,2.42,pale);
  for(const [u,n]of [[50,neg(east)],[72.52,east]])
    builder.addTri('plasterClean',p(u,62.6,2.42),p(u,68.39,3.18),p(u,74.18,2.42),
      [0,0],[.5,1],[1,0],n,pale);
  cover(49.8,72.78,62.34,68.39,2.535,3.33,.16);
  cover(49.8,72.78,68.39,74.44,3.33,2.535,.16);
  // Four distinct end planes, separated by 9.9 to 10 m in the scan.
  // Avoid spanning these gaps with a roof across the whole site.
  for(const u of [55.74,65.66,75.61,85.51]){
    const tall=u>85,cap=tall?8.23:7.27,s=41.42,t=48.04;
    const depth=tall?4.3:.36;
    const l=u-depth,r=u+.11;
    box(l,r,s,t,-1.58,cap-.81,tall?concrete:zinc);
    for(const [x,n] of [[l,neg(east)],[r,east]]){
      builder.addTri('plasterClean',p(x,s,cap-.81),p(x,s,cap-.09),p(x,t,cap-.81),
        [0,0],[0,1],[1,0],n,tall?concrete:zinc);
    }
    builder.addQuad('plasterClean',p(l,s,cap-.81),p(r,s,cap-.81),p(r,s,cap-.09),p(l,s,cap-.09),
      [0,0],[1,0],[1,1],[0,1],f.n,zinc);
    if(tall)cover(l-.25,r+.43,39.86,49.52,8.36,7.36,.14);
    else cover(l-.06,r+.06,s-.12,t+.12,7.30,6.58,.11);
  }
  // Broad silhouettes only. Keep the high freestanding metalwork out
  // of the structural roof measurement, as for rooftop aerials.
  builder.antennaPass?.(true);
  for(const [x,z,h]of [[85.6,6.55,11.0],[95.55,6.55,11.22],[97.81,64.74,13.42]]){
    box(x-.46,x+.46,z-.46,z+.46,-1.52,h-.44,steel);
    box(x-.28,x+.28,z-.28,z+.28,h-.46,h,zinc);
  }
  box(85.7,95.46,6.31,6.79,8.33,8.82,steel);
  builder.antennaPass?.(false);
  return true;
}
