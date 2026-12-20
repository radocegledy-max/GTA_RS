import {prepareAmfiGate70} from './amfiGate70.js';
import {prepareWestCourt76} from './westCourt76.js';
import {rebaseKosickaPump} from './kosickaPump.js';
import {prepareWestWorks} from './westWorks.js';
import {prepareYardWing66} from './yardWing66.js';
import {prepareYard64} from './yard64.js';
import {prepareNorthCourts62} from './northCourts62.js';
import {prepareWestGable60} from './westGable60.js';
import {prepareDostojevskeho60} from './dostojevskeho60.js';
import {prepareHurbanova60} from './hurbanova60.js';
import {prepareTormas5273} from './tormas5273.js';
import {prepareHousesBu60} from './housesBu60.js';
import {prepareCukrovarska59} from './cukrovarska59.js';
import {preparePremises51} from './premises51.js';
import {addDostojevskehoYard} from './dostojevskehoYard.js';
import {addChapel} from './chapel.js';
import {addYard895} from './yard895.js';
import {addRimavaCanopy} from './rimavaCanopy.js';
import {addHalls2730} from './halls2730.js';
import {addPivovarska136} from './pivovarska136.js';
import {addTomasovska135} from './tomasovska135.js';
import {addTolsteho134} from './tolsteho134.js';
import {addTolsteho133} from './tolsteho133.js';
import {addPutru132} from './putru132.js';
import {addMladeze131} from './mladeze131.js';
import {addNova130} from './nova130.js';
import {addKrajna129} from './krajna129.js';
import {addZahradnicka128} from './zahradnicka128.js';
import {addGorkeho127} from './gorkeho127.js';
import {addTrzna125} from './trzna125.js';
import {addKrala124} from './krala124.js';
import {addOkruzna123} from './okruzna123.js';
import {addTomasova122} from './tomasova122.js';
import {addOkruzna121} from './okruzna121.js';
import {addOuterHalls} from './outerHalls.js';
import {addWestHall} from './westRestaurant.js';
import {addYardDepot50} from './yardDepot50.js';
import {rybarskaShopOutline} from './rybarskaShop.js';
import places from '../data/place-labels.json' with {type:'json'};
import {addSouthernBuildings} from './southBuildings.js';
import {addMinorStructures} from './minorStructures.js';
import {addSobotka} from './sobotka.js';
import {addNarcisovaSolar} from './narcisovaSolar.js';
import {rebaseNarcisova} from './narcisovaGround.js';
import {rebaseGarageZone} from './garageGrade.js';
import {prepareBodona} from './bodona.js';
// Reviewed gaps in rs-buildings-3d. Plans come directly from OSM. The
// orthophoto confirms separate roofs and supplies only a roof colour class.
// [id, rendering preset, roof, street-edge mask, ZBGIS peak metres or 0,
//  intersection over union of the OSM and nearest ZBGIS building plans].
// Small garages also represent garden sheds without a known use.
const reviewed = [
  [39, 'cinziak', 'grey', 108725, 13, 0.865],
  [40, 'house', 'white', 10, 5, 0.884],
  [43, 'cinziak', 'grey', 109237, 13, 0.888],
  [57, 'garage', 'white', 0, 0, 0.000],
  [487, 'garage', 'terra', 8, 0, 0.000],
  [492, 'hall', 'white', 2, 3, 0.671],
  [539, 'hall', 'white', 163, 4, 0.706],
  [543, 'garage', 'white', 0, 2, 0.893],
  [1510, 'garage', 'white', 0, 0, 0.497],
  [1514, 'garage', 'white', 0, 0, 0.000],
  [3302, 'garage', 'white', 0, 0, 0.000],
  [3840, 'house', 'terra', 0, 0, 0.531],
  [4708, 'garage', 'terra', 8, 0, 0.683],
  [5444, 'garage', 'grey', 0, 3, 0.718],
  [5455, 'garage', 'white', 0, 3, 0.567],
  [5466, 'house', 'white', 0, 3, 0.540],
  [5471, 'house', 'white', 0, 3, 0.574],
  [5472, 'house', 'grey', 0, 5, 0.511],
  [5474, 'garage', 'grey', 0, 3, 0.800],
  [5478, 'garage', 'white', 0, 0, 0.473],
  [5484, 'garage', 'grey', 1, 0, 0.441],
  [5486, 'garage', 'grey', 0, 0, 0.181],
  [5489, 'house', 'terra', 0, 4, 0.590],
  [5501, 'garage', 'grey', 0, 3, 0.634],
  [5598, 'garage', 'terra', 0, 0, 0.325],
  [5608, 'garage', 'terra', 0, 3, 0.547],
  [5610, 'garage', 'terra', 0, 3, 0.641],
  [5612, 'garage', 'grey', 0, 0, 0.449],
  [5613, 'garage', 'grey', 0, 0, 0.000],
  [5615, 'garage', 'white', 0, 4, 0.523],
  [5619, 'house', 'grey', 0, 3, 0.577],
  [5626, 'garage', 'grey', 0, 0, 0.121],
  [5627, 'garage', 'white', 0, 0, 0.476],
  [5632, 'garage', 'grey', 0, 3, 0.630],
];
const roofs = {white:'roofFlatWhite', terra:'roofTerra', grey:'roofBitumen'};
const walls = {hall:'industrialWall', garage:'garageWall', house:'svHouse', cinziak:'svCinziak'};

// Reviewed SRF1 cross-sections over former garage presets. ZBGIS also
// identifies the first five as dwellings. The last two are small gabled
// outbuildings. Retain their surveyed footprints including any recesses.
// [wall height, ridge height, roof finish, inner deck in XZ]. The break
// lines are approximations inside the measured outlines, not surveyed CAD.
const pitched = {
  1047:[3.48,6.90,'roofSlate',[
    [-1254.41,307.01],[-1254.69,307.27],[-1243.77,319.15],[-1243.52,318.93],[-1249.94,311.67]]],
  1348:[4.12,6.91,'roofTerra',[
    [-927.18,382.83],[-926.97,382.65],[-929.66,379.96],[-929.89,380.16]]],
  1489:[3.31,7.44,'roofTerra',[
    [-850.07,608.29],[-854.32,606.69],[-856.37,611.90],[-851.95,613.58]]],
  4640:[4.78,7.78,'roofTerra',[
    [-549.44,-425.80],[-549.53,-425.69],[-543.56,-420.67],[-547.58,-417.10],
    [-544.84,-413.54],[-539.55,-417.70],[-544.57,-421.58]]],
  5447:[2.92,5.23,'roofSlate',[
    [717.78,-1156.88],[718.15,-1157.62],[717.71,-1157.82],[717.37,-1157.08]]],
  5807:[2.86,4.21,'roofFlatWhite',[
    [638.73,-1103.58],[642.36,-1102.92],[642.39,-1103.11],[638.76,-1103.77]]],
  5890:[3.47,4.72,'roofTerra',[
    [784.52,933.58],[789.09,938.23],[789.38,937.93],[784.82,933.28]]],
};

function fitGarageSurvey(b) {
  let profile = pitched[b.i];
  if (b.i>=1913 && b.i<=1932 && b.p.length===4) {
    // All twenty units share a continuous pitched roof, perpendicular to
    // the long axis of each individual footprint. Several passes repeat
    // the same road, wall and slope at offsets up to 1.8 m. Use the pass
    // nearest the DEM (road around -2.0 m) and keep the ridge level.
    const [a,d,c,e] = b.p;
    const mix = (p,q,t) => p.map((x,k) => x+(q[k]-x)*t);
    const ridge = (t,s) => mix(mix(a,d,t),mix(e,c,t),s);
    const base = b.yg+.14;
    profile = [.93-base,2.29-base,'roofBitumen',[
      ridge(.492,.003),ridge(.508,.003),ridge(.508,.997),ridge(.492,.997)]];
  }
  if (!profile) return;
  const [h,top,finish,deck] = profile;
  if (pitched[b.i] && b.i!==5807 && b.i!==5890) {
    b.c='house';
    b.w='svHouse';
  }
  b.h = h;
  b.r = finish;
  b.rise = top-h;
  b.surveyRidge = top;
  b.rf = {m:'mansard',e:b.p,k:[[deck,[]]]};
  b.estimate = {source:'scan',h};
  b.calibrated = true;
}

// The old generic mansards overestimate both roofs. At 2606 the scan
// contradicts ZBGIS (2 m). SRF1 tiles t_4_6 to t_5_7 show the eave at
// 4.20 m on edge 0 and a roof plane reaching 5.48 m at 2.4 m depth.
// At 542 no laser profile is available. The orthophoto shows a long
// low agricultural ridge. Allow a usable wall at the uphill end even
// where the coarse terrain spans almost 3 m across that one building.
function fitLowRoofs(models) {
  for (const b of models) {
    fitGarageSurvey(b);
    if (b.i!==2606 && b.i!==542) continue;
    const surveyed = b.i===2606;
    b.h = surveyed ? 4.2 : 2.72;
    b.rise = surveyed ? 1.28 : .92;
    b.rf = {m:surveyed?'mansard':'hip',e:b.rf.e||b.p,
      ...(surveyed ? {d:b.rf.d,k:b.rf.k} : {})};
    b.estimate = {source:surveyed?'scan':'peak',h:b.h};
    b.calibrated = true;
  }
}

export function addOutbuildings(models, osmBuildings, dem) {
  rebaseGarageZone(models,dem);
  rebaseNarcisova(models,dem);
  fitLowRoofs(models);
  const existing = new Set(models.map(b => b.i));
  for (const [i,c,colour,street,peak,iou] of reviewed) {
    const ring = osmBuildings[i]?.p;
    if (existing.has(i) || !ring || ring.length < 3) continue;
    if (ring.some(([x,z]) => Math.max(Math.abs(x),Math.abs(z)) > dem.half)) continue;
    const p = ring.map(([x,z]) => [x,z]);
    // Renderer expects outward normals (-dz,dx).
    const signed = p.reduce((area,[x,z],k) => {
      const [u,v] = p[(k+1)%p.length];
      return area+x*v-z*u;
    },0);
    if (signed > 0) p.reverse();
    const f = p.map((_,k) => street & (1<<k) ? 2 : 0);
    const y = p.map(([x,z]) => dem.heightAt(x,z));
    const y0 = Math.min(...y), yg = y.reduce((a,b) => a+b,0)/y.length;
    const rise = c==='garage' ? .08 : .42;
    // No sidewalk on the service road by 492 and 539. Nearest wall
    // clearances to the asphalt are 1.32 and 1.80 m. The long agricultural
    // hall at 539 also needs clearance on its higher, northern end.
    const h = i===539 ? 2.8 : peak ? Math.round((peak-(yg-y0)-rise)*100)/100 : 2.8;
    const source = !peak ? 'outbuilding' : iou>=.7 ? 'bu' : 'partial';
    models.push({i,c,p,f,y0,yg,h,l:0,w:walls[c],r:roofs[colour],
      ...(i===539 ? {rf:{m:'hip',e:p},rise:.85} : {rf:{m:'flat'}}),
      x:c==='garage'?'#c8c5bc':'#e7dfce',estimate:{source,h},calibrated:iou>=.7 && !!peak,
      outbuilding:true});
  }
  prepareBodona(models,osmBuildings,dem);
  addSobotka(models,osmBuildings,dem);
  addMinorStructures(models,osmBuildings,dem);
  addSouthernBuildings(models,osmBuildings,dem);
  addYardDepot50(models,osmBuildings,dem);
  addWestHall(models,osmBuildings,dem);
  addDostojevskehoYard(models,osmBuildings,dem);
  addChapel(models,osmBuildings,dem);
  addYard895(models,osmBuildings,dem);
  addRimavaCanopy(models,osmBuildings,dem);
  addHalls2730(models,osmBuildings,dem);
  addOuterHalls(models,osmBuildings,dem);
  addOkruzna121(models,osmBuildings,dem);
  addTomasova122(models,osmBuildings);
  addOkruzna123(models,osmBuildings);
  addKrala124(models,osmBuildings);
  addTrzna125(models,osmBuildings);
  addGorkeho127(models,osmBuildings);
  addZahradnicka128(models,osmBuildings);
  addKrajna129(models,osmBuildings);
  addNova130(models,osmBuildings);
  addMladeze131(models,osmBuildings,dem);
  addPutru132(models,osmBuildings);
  addTolsteho133(models,osmBuildings);
  addTolsteho134(models,osmBuildings);
  addTomasovska135(models,osmBuildings);
  addPivovarska136(models,osmBuildings);
  addNarcisovaSolar(models,osmBuildings,dem);
  preparePremises51(models,osmBuildings,dem);
  prepareCukrovarska59(models,osmBuildings,dem);
  prepareWestGable60(models,osmBuildings,dem);
  prepareNorthCourts62(models,osmBuildings,dem);
  prepareDostojevskeho60(models,osmBuildings,dem);
  prepareHurbanova60(models,osmBuildings,dem);
  prepareTormas5273(models,osmBuildings);
  prepareHousesBu60(models,osmBuildings,dem);
  prepareYard64(models,osmBuildings,dem);
  rebaseKosickaPump(models,dem);
  prepareWestWorks(models,osmBuildings,dem);
  prepareYardWing66(models,osmBuildings,dem);
  prepareWestCourt76(models,osmBuildings);
  prepareAmfiGate70(models,osmBuildings,dem);
  if(osmBuildings[917])osmBuildings[917]={...osmBuildings[917],p:rybarskaShopOutline()};
  // Search labels for photographed locations, without changing source files.
  for(const [id,n] of Object.entries(places)){
    const raw=osmBuildings[id];
    if(raw && !raw.n)osmBuildings[id]={...raw,n};
  }
}
