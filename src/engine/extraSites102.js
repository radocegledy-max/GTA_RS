import {hall4085} from './hall4085.js';
import {shed2798} from './shed2798.js';
import {treeIsland2797} from './treeIsland2797.js';
import {roofBox} from './rimava.js';
import {localFacade47} from './retail47.js';

// Exact ring guards in openSites102 keep the measured surfaces out of
// user-edited plans. Geometry is checked in scripts/extra_sites102_check.py.
// Source polygons remain independently selectable even on continuous ground.
export const extraSites102={
  2797:treeIsland2797,
  2798:shed2798,
  4085:hall4085,
  // GKÚ Bratislava and NLC, 1st & 2nd cycle and HRES. 5937 still
  // has a roof on the older images. In HRES only the overgrown lines
  // remain. At the other five sites there is no roof in any cycle.
  // Keep the source rings and the address point at 6062 in the register.
  48:{c:'industrial',source:'ortho',h:0,render:ground,
    evidence:'Na C 854/2 vidno na 53 m dlhej čistine pri lesnej ceste trávu a stromy. V ZBGIS na tomto mieste chýba obrys budovy.',
    ring:[[-1671.2,1412.8],[-1675.3,1408.2],[-1717.4,1440.1],[-1713.2,1444.7]]},
  1706:{source:'ortho',h:0,render:ground,
    evidence:'C 869/6 je priemyselný dvor. Na páse popri hale vidno podklad dvora a trávu.',
    ring:[[-1019.1,1031.9],[-1007.4,1023.3],[-1009.9,1019.9],[-1021.5,1028.6]]},
  4600:{source:'ortho',h:0,render:ground,
    evidence:'Na C 2548 pri ulici K. Mikszátha vidno záhradu pri konci dlhej sivej strechy. ZBGIS tu eviduje obytný objekt bez výšky.',
    ring:[[-406.8,-380.4],[-411.4,-376.5],[-405.7,-369.5],[-400.8,-373.2]]},
  5814:{c:'hall',zbgis:'607CA0E6-1C1A-4202-A70F-551ECB51C3EB',source:'ortho',h:0,render:ground,
    evidence:'C 2780/8 · ZBGIS Building.3572172 má údaj 6 m. Prvé dve snímkovania ukazujú porast, HRES odkrytú plochu nadväzujúcu na priemyselný dvor.',
    ring:[[-1410.4518,-858.6382],[-1357.49,-856.5337],[-1356.9904,-869.2556],[-1409.9522,-871.3601]]},
  5937:{c:'hall',zbgis:'B56C7AC0-F79F-4AD2-BE89-E2BA1ED18170',source:'ortho',h:0,render:ground,
    evidence:'Na C 3803/1 je severne od dlhej haly namiesto staršej úzkej strechy pás prerastený trávou. ZBGIS uvádza výšku 3 m.',
    ring:[[1758.7464,1903.7501],[1777.8505,1913.1641],[1778.7636,1911.2912],[1759.6594,1901.877]]},
  6062:{source:'ortho',h:0,render:ground,
    evidence:'Sobôtka · na C 4335/3 pri súpisnom čísle 4845 vidno trávnik medzi dvomi domami. ZBGIS nemá údaj o výške.',
    ring:[[-2479.48,-333.61],[-2485.1,-331.28],[-2480.86,-320.96],[-2475.18,-323.31]]},
  6425:{source:'ortho',h:0,render:ground,
    evidence:'Sobôtka · na C 4396/3 je predzáhradka s chodníkom. Červenohnedá strecha patrí susednému pôdorysu 6389.',
    ring:[[-2233.08,-474.12],[-2238.01,-468.15],[-2234.96,-465.88],[-2234.37,-466.68],[-2227.19,-461.33],[-2227.8,-460.51],[-2225.77,-459],[-2222.02,-464.06],[-2227.85,-468.51],[-2226.77,-469.94]]},
  54:{ring:[[-1552.2,1071.6],[-1557,1074.1],[-1552.7,1081.1],[-1548,1078.6]],h:0,render:slab},
  525:{ring:[[1043,1083.7],[1039.9,1081.3],[1029.6,1094.1],[1032.7,1096.6]],h:0,render:lawn},
  585:{ring:[[-1391.2,321.9],[-1394.4,318],[-1399.5,321.5],[-1395.8,325.8]],h:0,render:yard},
  2828:{c:'commercial',ring:[[-20.6,608.2],[-7,615.8],[13.2,579.2],[2,573.1],[-12.1,598.5],
    [-30.1,588.5],[-34.6,596.6],[-18.9,605.2]],h:0,render:lot},
  2829:{ring:[[1.7,602.8],[7.9,606.2],[20.7,583.2],[14.5,579.7]],h:1.75,render:lot},
  1212:{c:'commercial',source:'ortho',h:0,render:ground,
    evidence:'Na C 2416/1 vidno pri kruhovom objazde staré spevnené pásy prerastené trávou.',
    ring:[[-847.6,-154],[-825.7,-140.5],[-816.4,-134.4],[-813,-139.8],[-822.1,-145.4],[-821.4,-146.4],[-821.1,-147.7],[-833.9,-158.7],[-841.4,-164.1]]},
  1660:{source:'ortho',h:0,render:ground,
    evidence:'Na C 2/1 vidno záhradu. Dva body skenu nad trávnikom ležia v tom istom mieste, obvod stavby nezachytili. ZBGIS uvádza výšku 6 m.',
    ring:[[-1271.4,841],[-1274.1,846.4],[-1263.5,851.5],[-1260.8,846.3]]},
  3184:{source:'ortho',h:0,render:ground,
    evidence:'Na C 1157/177 je svetlá betónová plocha napojená na asfaltový dvor.',
    ring:[[417.2,924.1],[413.6,927.9],[423.2,936.9],[426.8,933.1]]},
  5407:{source:'ortho',h:0,render:ground,
    evidence:'Na C 306/2 pokračuje trávnik popri vyjazdených koľajach.',
    ring:[[-28.3,-326.5],[-23.1,-322.1],[-18,-328.1],[-23.1,-332.5]]},
  6324:{source:'ortho',h:0,render:ground,
    evidence:'Sobôtka · na C 2847/14 vidno v staršom cykle strechu, v novšom trávnatú plochu. ZBGIS uvádza 5 m.',
    ring:[[-2285.24,-765.74],[-2266.78,-766.48],[-2267.23,-777.63],[-2285.69,-776.89]]},
  6422:{c:'ancillary',source:'ortho',h:0,render:ground,
    evidence:'Sobôtka · na C 2847/15 vidno v staršom cykle strechu, v novšom otvorený dvor. ZBGIS uvádza 5 m.',
    ring:[[-2267.98,-751.92],[-2267.76,-749.5],[-2252.2,-749.56],[-2251.91,-758.16],[-2268.08,-758.4]]},
  3052:{c:'industrial',source:'ortho',h:0,render:cleared,
    ring:[[493.8,784.7],[486,792.4],[513,819.8],[520.9,812]]},
  5755:{c:'hall',zbgis:'3C69A193-2B90-476C-AEC2-B7BEB235555A',source:'ortho',h:0,render:ground,
    evidence:'C 470/3 pri čerpacej stanici. V troch snímkovaniach GKÚ a NLC je viditeľný pás trávy s hranou oplotenia. BU 3 m. V pôdoryse chýbajú body SRF1.',
    ring:[[78.8573,-881.3143],[82.1561,-879.5962],[84.0039,-883.1535],[80.6944,-884.881]]},
  3951:{c:'garage',source:'ortho',h:0,render:ground,
    evidence:'C 2399/20, otvorená plocha popri hranici dvora. V pôdoryse nie sú skenované fasády. Pozdĺžne uložené prvky nemajú v troch cykloch obrys stálej garáže.',
    ring:[[-1672.1,-402.2],[-1678.7,-407.5],[-1680.6,-405.1],[-1674,-399.8]]},
  3960:{source:'ortho',h:0,render:ground,
    evidence:'C 4151/50, spevnený dvor s meniacou sa polohou techniky na troch snímkach. V skene sú oddelené skupiny bodov bez súvislého obvodu domu.',
    ring:[[-1653.4,-373.4],[-1662.1,-380.6],[-1663.3,-379.9],[-1665.9,-376.9],[-1656.8,-369.4]]},
  3833:{source:'ortho',h:0,render:cleared,
    ring:[[528.9,817.1],[521.3,824.5],[527.2,830.6],[534.8,823.3]]},
  3042:{c:'commercial',raw:'industrial',ring:[[-543,655.2],[-540.5,644.3],[-620.7,624.6],[-621,626.2],
    [-624.1,625.4],[-626.6,636.1],[-543.4,656.6]],h:2.08,render:boundary},
  5703:{c:'garage',zbgis:'1C5CAFF1-3164-406D-8FAD-6EFBAA09EE73',
    ring:[[620.9594,-125.5244],[626.3135,-119.8826],[629.5208,-122.9738],[624.1436,-128.6642]],
    h:0,render:lawn},
};

// Subdivide and drape the two ground triangles of each rectangular strip
// over the same DEM as the wheels. UVs stay aligned across adjacent strips.
function strip(f,dem,key,l,r,s,t,tint,step=2){
  const nx=Math.ceil((r-l)/step),nz=Math.ceil((t-s)/step);
  const p=(u,v)=>{
    const [x,z]=f.at(u,v);
    return [x,dem.surfaceAt(x,z),z];
  };
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
    const a=l+(r-l)*i/nx,b=a+(r-l)/nx,c=s+(t-s)*j/nz,d=c+(t-s)/nz;
    f.builder.addQuad(key,p(a,c),p(a,d),p(b,d),p(b,c),
      [a/5,c/5],[a/5,d/5],[b/5,d/5],[b/5,c/5],[0,1,0],tint);
  }
}
// GKÚ Bratislava, NLC. Compare Ortofoto_2cyklus (2020–22) with
// Ortofoto_hres in the same 168 m square centred on game (523,807).
// The rusted ridge on C 1172/4 and the parapet on C 1172/5, visible
// with shadows in the older image, are absent in HRES. The slab grid
// and grass margins continue across the old outlines. Preserve both
// registry objects. Neither has a scan inside its perimeter. The third
// roof at 3845 has conflicting wall returns, so leave that one alone.
function cleared(b,builder,dem){
  const f=localFacade47(b,0,builder,0);
  const slab=(l,r,s,t,tint=[1.49,1.48,1.38])=>strip(f,dem,'roadPlain',l,r,-t,-s,tint);
  if(b.i===3833){
    slab(0,3.33,0,8.48,[1.34,1.33,1.25]);
    strip(f,dem,'grass',3.33,3.55,-8.48,0);
    slab(3.55,f.L,0,8.48);
    return;
  }
  strip(f,dem,'grass',0,1.1,-38.45,0);
  strip(f,dem,'grass',9.85,f.L,-38.45,0);
  // Approximate joint spacing from the aerial view. Vehicle and camera
  // collision remain clear across all exposed paving and narrow seams.
  for(let i=0;i<14;i++){
    const s=i*2.15,t=s+2.08;
    slab(1.1,6.65,s,t);
    slab(6.65,6.82,s,t,[.75,.78,.62]);
    slab(6.82,9.85,s,t);
    slab(1.1,9.85,t,s+2.15,[.83,.87,.7]);
  }
  slab(1.1,9.85,30.1,38.45,[1.07,1.05,.97]);
}

// GKÚ Bratislava, NLC. Match Ortofoto_hres and Ortofoto_2cyklus on
// the registered polygons. HRES shows bare ground where the older
// Sobôtka roofs stood. No nearby SRF1 returns at wall height support
// the registered 5 m. Keep these records open for a street-level check.
// Surface transitions are approximate. No guessed curbs or barriers.
function ground(b,builder,dem){
  const f=localFacade47(b,b.i===6422||b.i===48?1:0,builder,0);
  switch(b.i){
    case 48:
      return strip(f,dem,'grass',0,f.L-.55,-6.12,0,[.84,.77,.59]);
    case 1706:
      strip(f,dem,'roadPlain',0,2.95,-4.08,0,[1.52,1.36,1.24]);
      return strip(f,dem,'grass',2.95,f.L,-4.08,0,[1.29,.94,.52]);
    case 4600:
      return strip(f,dem,'grass',.09,f.L,-9,0,[.86,.89,.76]);
    case 5814:
      // The surface to the west continues over the old 53 m BU ring.
      // GKÚ/NLC HRES sample centre (-1384,-864), extent 94 m.
      strip(f,dem,'roadPlain',0,36.8,-12.73,0,[1.54,1.51,1.35]);
      return strip(f,dem,'roadPlain',36.8,f.L,-12.73,0,[1.16,1.13,1.03]);
    case 5937:
      return strip(f,dem,'grass',0,f.L,-2.07,0,[1.26,.94,.66]);
    case 6062:
      return strip(f,dem,'parkLawn',0,f.L,-11.15,0,[.94,1,.84]);
    case 6425:
      // The path crosses towards the north-west end of the house.
      strip(f,dem,'roadPlain',0,6.42,-1.23,0,[1.5,1.5,1.37]);
      strip(f,dem,'parkLawn',.17,6.38,-3.48,-1.23);
      strip(f,dem,'roadPlain',.08,1.33,-7.5,-3.48,[1.46,1.42,1.29]);
      strip(f,dem,'roadPlain',1.33,2.43,-14.9,-3.48,[1.52,1.49,1.34]);
      strip(f,dem,'parkLawn',2.43,5.75,-12.1,-3.48);
      return strip(f,dem,'roadPlain',2.43,5.75,-14.9,-12.1,[1.52,1.49,1.34]);
    case 1660:
      return strip(f,dem,'grass',0,5.86,-11.72,0,[1.09,.86,.61]);
    case 5407:
      // v55: no patch. The terrain already carries the 2024 orthophoto of
      // this lawn; the meadow quads laid over it showed as a dark rectangle.
      return;
    // GKÚ/NLC, three ortho cycles. At C 2399/20 there are loose
    // materials, at C 4151/50 changing groups of parked machinery.
    // Neither BU nor SRF1 identifies a fixed envelope at either site.
    // Retain both source plans for review, clear the solid colliders
    // and avoid baking movable equipment into the ground surface.
    case 5755:
      return strip(f,dem,'grass',0,f.L,-3.98,0,[.8,.87,.69],.4);
    case 3951:
      return strip(f,dem,'roadPlain',0,f.L,-3.04,0,[1.34,1.31,1.22],.4);
    case 3960:
      return strip(f,dem,'roadPlain',0,f.L,-5.15,0,[1.47,1.43,1.32],.4);
    case 3184:
      strip(f,dem,'roadPlain',0,1.66,-13.12,0,[1.47,1.51,1.42]);
      strip(f,dem,'roadPlain',1.66,2.77,-13.12,0,[1.34,1.39,1.31]);
      return strip(f,dem,'roadPlain',2.77,5.16,-13.12,0,[1.44,1.48,1.4]);
    case 6324:
      return strip(f,dem,'grass',0,f.L,-11.15,0,[.96,.89,.73]);
    case 6422:
      return strip(f,dem,'grass',0,f.L,-8.55,0,[1.12,.93,.68]);
    case 1212:
      // Long strip next to the roundabout tapers from 11.85 to 6.07 m.
      // Keep the narrower end inside the old ring.
      for(const [l,r,d,green] of [
        [0,2.7,11.65,true],[2.7,7.36,11.32],[7.36,9.3,11.15,true],
        [9.3,14,10.38],[14,18.55,9.69],[18.55,20,9.45,true],
        [20,22.26,9.08],[22.26,25.72,8.52,true],[25.72,36.8,6],
      ])strip(f,dem,green?'grass':'roadPlain',l,r,-d,0,
        green?[1.02,.87,.61]:l>25?[1.01,.98,.79]:[1.32,1.29,1.16]);
  }
}

function slab(b,builder,dem){
  // The concrete rectangle itself survives in both the overhead photo
  // and 235 near-grade samples. There is no upright perimeter.
  const f=localFacade47(b,0,builder,0);
  strip(f,dem,'roadPlain',0,f.L,-8.14,0,[1.55,1.52,1.44]);
}
function lawn(b,builder,dem){
  const f=localFacade47(b,0,builder,0);
  strip(f,dem,'parkLawn',0,f.L,b.i===525?-16.42:-4.44,0);
}
function yard(b,builder,dem,grid){
  const f=localFacade47({p:[b.p[2],b.p[1]]},0,builder,0);
  strip(f,dem,'grass',0,f.L,.02,5.22,[.88,.75,.49]);
  // One strip of vegetation along the parking side, not a closed house.
  const a=f.at(0,-.12),c=f.at(f.L,-.55);
  const hedge=localFacade47({p:[a,c]},0,builder,0);
  const levels=[2.5,2.1,2.29];
  levels.forEach((v,i)=>{
    const s=i*hedge.L/3,t=(i+1)*hedge.L/3;
    const floor=dem.surfaceAt(...hedge.at((s+t)/2,0));
    const {x,z,a:dx,c:dz}=hedge;
    roofBox(builder,{x,z,dx,dz},(s+t)/2,0,floor-.2,floor+v,t-s,.52,'grass',[.41,.54,.27]);
  });
  barrier(hedge,grid,0,hedge.L,.26);
}
function barrier(f,grid,s,t,d){
  grid.addPolygon([f.at(s,-d),f.at(s,d),f.at(t,d),f.at(t,-d)]);
}

function lot(b,builder,dem,grid){
  // 1776945838.086187 and 1776945843.982514 look across both former
  // footprints. Follow the measured gravel field up to the street wall.
  const f=localFacade47({p:[[-7,615.8],[13.2,579.2]]},0,builder,0);
  const surface=(a,c,l,r)=>strip(f,dem,'roadPlain',a,c,l,r,[1.34,1.03,.82]);
  if(b.i===2828){
    surface(.22,41.72,-12.73,.02);
    surface(3.21,12.58,-32.73,-12.73);
    return;
  }
  surface(7.46,33.94,.02,11.02);
  const edge=localFacade47(b,1,builder,0);
  const wall=localFacade47({p:[edge.at(4,2.72),edge.at(26.2,2.74)]},0,builder,0);
  // Keep the low gap next to the drive. The brush above the wall is
  // discontinuous and must not become a 4 m wall.
  for(let i=0;i<6;i++){
    const s=wall.L*i/6,t=wall.L*(i+1)/6;
    const floor=dem.surfaceAt(...wall.at((s+t)/2,0));
    wall.box(s,t,floor-.24,floor+1.75,-.08,.08,[.21,.17,.14]);
  }
  barrier(wall,grid,0,wall.L,.08);
}
function boundary(b,builder,dem,grid){
  const f=localFacade47(b,5,builder,0);
  strip(f,dem,'parkLawn',.17,85.45,-11.86,-.41);
  // Two narrow returns, running along the road and perpendicular at the
  // west end. 11 separate longitudinal profiles support the slight skew.
  const corner=f.at(.09,-.27);
  for(const end of [f.at(85.44,-.45),f.at(.11,-10.51)]){
    const face=localFacade47({p:[corner,end]},0,builder,0);
    const count=Math.ceil(face.L/8);
    for(let i=0;i<count;i++){
      const s=face.L*i/count,t=face.L*(i+1)/count;
      const floor=dem.surfaceAt(...face.at((s+t)/2,0));
      face.box(s,t,floor-.35,floor+2.08,-.095,.095,[.21,.26,.18]);
    }
    barrier(face,grid,0,face.L,.095);
  }
}
