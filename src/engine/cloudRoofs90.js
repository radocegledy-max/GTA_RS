import {tomasovskaFront100,tomasovskaEave100} from './tomasovska100.js';
import {cloudDetails94} from './cloudDetails94.js';
import sections from '../data/cloud-roofs90.json' with {type:'json'};
import {jarna94} from './jarna94.js';
import {renderHouseSection} from './houseSections.js';

// Roof sections fitted strictly to registered SRF1 LiDAR returns
// (public/scan-tiles/), clipped to the exact cadastral footprints
// (see scripts/cloud_roofs90_check.py for support and residuals per roof).
export function prepareCloudRoofs90(models){
  for(const b of models){
    const s=sections[b.i];
    // With the full DEM loaded, the garage-zone datum is resampled
    // before roof fitting. The same 1188 ring then has a 3.88 m initial
    // eave instead of the rounded inventory's 3.89 m. Guard both inputs.
    const resampled=b.i===1188 && b.h===3.88 && s?.previous===3.89 &&
      Math.abs(b.yg+2.95670071)<1e-5;
    const extended=b.i===1690&&b.okruzna121;
    if(!s || (b.zbgis&&!extended) || b.square ||
       (b.sectionEave && b.cloudRoof90!==s) || b.roof46 || b.roofMesh44 ||
       b.roofMesh45 || b.airborneRoof || b.surveyedComplex || b.west ||
       b.ringHeights || b.ho?.length ||
       (!resampled && Math.abs(b.h-s.previous)>1e-4 && !(b.cloudRoof90===s && b.h===s.h)) ||
       b.p.length!==s.ring.length ||
       !b.p.every(([x,z],i)=>Math.hypot(s.ring[i][0]-x,s.ring[i][1]-z)<.00001))continue;
    b.h=s.h;
    b.estimate={source:'scan',h:s.h};
    b.calibrated=false;
    b.sectionEave=s.h;
    b.rf=s.crest-s.h<.05 ? {m:'flat'} : {m:'hip',e:b.p};
    b.surveyRidge=s.crest;
    b.rise=+(s.crest-s.h).toFixed(4);
    // A fitted albedo is calibrated to its own texture. Switching just
    // the texture here would change the observed colour.
    if(s.mat&&!b.roofFinish44)b.r=s.mat;
    // 2729 has green sheet metal. Convert the median sunlit SRF1
    // colour #778c72 to a linear multiplier for roofStanding85 (#3d4856).
    if(b.i===2729 && b.r==='roofStanding85' && s.crest===7.6085)
      b.roofFinish44={key:b.r,rgb:[3.95317,4.04687,1.80820]};
    // A continuous slope and raised centre straddle these cadastral
    // rings. Average the two orthophoto multipliers in linear space
    // to avoid a visible seam through the crown.
    if((b.i===4652||b.i===4655)&&b.r==='roofSlate'&&!b.roofFinish44)
      b.roofFinish44={key:b.r,rgb:[2.3255,1.9625,1.4975]};
    b.cloudRoof90=s;
    if(b.i===1438)tomasovskaFront100(b);
  }
}

export function renderCloudRoof90(b,yTop,builder,key,rgb,walls,ironPool){
  if(!b.cloudRoof90 || !b.sectionEave)return false;
  if(b.i===1438)walls=tomasovskaEave100(b,builder,yTop-b.h,key,rgb,walls);
  const rendered=renderHouseSection({...b,c:'house',roof46:b.cloudRoof90},yTop,builder,key,rgb,walls,ironPool);
  if(rendered)jarna94(b,builder,yTop);
  if(rendered)cloudDetails94(b,builder,yTop);
  return rendered;
}
