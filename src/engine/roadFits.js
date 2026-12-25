const roadCfg = {
  trunk:          ['roadMarked', 10.2, false, 0.190, true],
  primary:        ['roadMarked', 9.2,  true,  0.185, true],
  primary_link:   ['roadMarked', 7.5,  false, 0.184, true],
  secondary:      ['roadMarked', 8.0,  true,  0.180, true],
  secondary_link: ['roadMarked', 6.5,  false, 0.179, true],
  tertiary:       ['roadMarked', 7.2,  true,  0.175, true],
  tertiary_link:  ['roadPlain',  6.0,  false, 0.174, true],
  residential:    ['roadPlain',  6.0,  true,  0.170, true],
  living_street:  ['roadPlain',  5.2,  false, 0.168, true],
  unclassified:   ['roadPlain',  5.2,  false, 0.165, true],
  service:        ['roadPlain',  4.2,  false, 0.160, true],
  pedestrian:     ['cobble',     5.4,  false, 0.135, false],
};

// Fitted access lanes use the same width for asphalt, junction pads
// and sidewalk clearance. Retain the source highway type for navigation.
import {applyRoadAreas53} from './roadAreas53.js';
import {applyRoadFits58} from './roadFits58.js';

export function streetProfile(road) {
  const cfg=roadCfg[road.t]??['roadPlain',4.6,false,.160,true];
  if(road.width==null && road.sidewalk==null)return cfg;
  return [cfg[0],road.width??cfg[1],road.sidewalk??cfg[2],cfg[3],cfg[4]];
}

// Access streets often inherit the general 4.2 / 6 m road style even
// where the surveyed frontages are closer together. Widths here are fits
// to available clearance, not assertions about legal road boundaries.
// Indices refer to the base OSM followed by the Sobôtka extension. Keep
// every shared junction and retain the original way for inspection.
export function applyRoadFits(osm) {
  function fit(id,x,z,width,change,neck) {
    const road=osm.roads[id];
    if(!road || road.p[0][0]!==x || road.p[0][1]!==z || road.fitted)return;
    const source=road.p;
    osm.roads[id]={...road,fitted:true,sourceP:road.sourceP??source,
      p:change?change(source):source,width,neck};
  }
  // P. Dobšinského. The school access on the old centreline ends
  // inside the north wing. HRES and SRF1 show the paved driveway along
  // the south edge of #3081, north of the fence and the play area.
  fit(323,-382.8,642.8,4.6,p=>[p[0],[-382.31,647.98],[-381.64,651.19],
    [-379.68,656.95],[-378.35,659.52],[-376.23,660.78],[-373.18,661.07],
    [-356.66,661.21],[-341.86,661.44]]);
  if(osm.roads[323]?.fitted&&osm.roads[323].p[0][0]===-382.8){
    // Position of the kerb, including the row of nose-in parking bays.
    osm.roads[323].apron=[[-384.45,648.06],[-382.63,655.14],[-378.30,667.44],
      [-339.72,668.15],[-339.51,659.09],[-371.48,658.73],[-373.55,651.24],
      [-377.26,647.82],[-381.55,645.45]];
  }
  // Bus terminal. The access lane is in the open corridor between
  // island 3114 and the transverse bus, 7.5 m from the island axis.
  // Leave the two common nodes at the crossings and the west fork.
  fit(197,545,-92.5,4.8,p=>[p[0],p[1],[536.44,-91.08],[531.76,-98.38],
    [528.49,-103.47],[489.06,-130.83],[483.08,-133.71],[480.29,-135.52],
    p[6],p[7],p[8]]);
  // Okružná 98. Follow the narrow asphalt beside both surveyed
  // posts and the wall. Retain the junction and the wider approach.
  fit(141,-1064,868.7,5.2,p=>[p[0],p[1],[-1067.67,900.48],[-1068.79,908.52],
    [-1070.11,915.45],[-1071.19,921.40],[-1073.10,930.24],...p.slice(3)],
    [3.15,27,42,-1068.79,908.52]);
  // Rožňavská 3327, 3325. SRF1 ground sections put the tree line on
  // the north side and three projecting cores on the south. The original
  // axes left as little as 0.61 m between a core and the middle of a lane.
  fit(557,583.8,136.8,3.1,p=>[p[0],[594,136.73],[616.3,138.4],[639,140.2],[651,141.55],p[3]]);
  fit(559,579.1,182.9,3.0,p=>[p[0],[590,182.64],[611.9,184.5],[635,186.5],[648,188.03],p[3]]);
  // The last points of 8 and 556 are blind ends 0.4 m and 1.24 m
  // from walls 42 and 3717. Leave a bumper length clear at each.
  fit(8,-1316.3,1971.1,4.2,p=>[...p.slice(0,-1),[-1370.75,2028.8]]);
  // The other Rožňavská approaches follow the same row of entrance bays.
  fit(548,592.9,352.2,3.3);
  fit(285,565.7,440.1,3.2,p=>[p[0],[524.2,497.6],...p.slice(1)]);
  fit(556,616.3,369.6,3.1,p=>[p[0],[627,355.85],[650.7,322.9],[659.62,309.7]]);
  // Štadion – Športová: only 3.72 m between BU 841 and 842. Centre
  // the lane through the gap and taper out beyond the corner of 843.
  fit(89,-1212.5,-47.7,3.0,p=>[p[0],p[1],[-1128.42,-2.36],p[3]]);
  fit(125,-1125.9,3.4,3.55);
  fit(124,-1091.7,20.9,6,p=>[p[0],[-1087.15,22.72],[-1079.1,24.37],
    [-1064.1,31.25],[-1049.5,38.94],...p.slice(2)],[3.1,33,50]);
  // Services hugging the north and west walls of 4876, 2542, 908, 4233.
  fit(987,254.2,-308.7,3.3,p=>[p[0],[252.68,-323.5],[251.8,-340.6]]);
  fit(281,-16.9,185.3,3.2,p=>[p[0],[-16.1,177.5],[-14.99,151],...p.slice(3)]);
  fit(173,-1212.5,-47.7,3.2,p=>[p[0],p[1],[-1228.75,-60.16],[-1245.3,-68.5],
    [-1258.75,-75],[-1260.4,-82.06],...p.slice(6)]);
  fit(693,-954.5,-253.6,3.2,p=>[p[0],p[1],[-947.38,-268.6],[-978.38,-278.6],...p.slice(4)]);
  // The north-east service road follows the museum's entire long
  // wall. The original axis passed within 0.9 m of that wall.
  fit(878,-64.2,-210.9,3.5,p=>[p[0],[-59.74,-207.2],[-33.50,-175.98],[-9.20,-146.86],p[4]]);
  // Parallel service frontages 3463, 4196, 3054 and the line
  // of garage doors at 2544–2555. These require no axis correction.
  fit(612,800.4,-16.6,3.05);
  fit(784,-745.2,-611.6,3.2);
  fit(471,558.2,837.4,3.6);
  fit(284,-43.7,149.6,3.15);
  // Offset away from 5409 and 4801. On the adjacent alley, 4781
  // and 4735 stand only 3.05 m apart at the bend.
  fit(965,-546.1,-694.6,3.2,p=>[p[0],p[1],[-526.55,-718.22],[-518.9,-727.63]]);
  fit(919,-229.1,-439.1,3.4,p=>[p[0],[-225.02,-443.89],[-130.42,-571.09],p[3]]);
  fit(920,-65.9,-302.8,2.75,p=>[p[0],p[1],[-52.51,-320.29],p[3]]);
  // 3862: shift just the long side of the enclosed service loop.
  fit(598,1037.7,879.7,3.5,p=>[p[0],p[1],[1014.88,865.94],[973.87,825.16],...p.slice(4)]);
  // The connection of the two ways at 4230 was aligned with a divider
  // wall. Both ends of the same crossing move to the first open wash bay.
  const west=[-1482.53,-520.6],east=[-1475.83,-520.2];
  fit(695,-1482.4,-522.7,3.7,p=>[west,[-1487.73,-520.9],...p.slice(2,5),[-1470.63,-519.8],east]);
  fit(729,-1475.7,-522.3,3.7,()=>[east,west]);
  // The last pump row at 4234 extends to U=20.865. Follow its open
  // side near U=22.95 without displacing either branch into the pumps.
  fit(767,-1295.3,-301.1,3.35,p=>[p[0],[-1304.32,-300.98],[-1314.37,-301.97],
    [-1318.21,-302.45],...p.slice(2)]);
  // Narrow setbacks at 520, 763 and 3233. Keep the existing junction
  // nodes and move only the part of the street facing each projecting corner.
  fit(65,814.3,1182.8,4.2,p=>[p[0],p[1],[786.4,1168.45],[777.15,1164.68],...p.slice(2)]);
  fit(129,-817.1,135,3.1,p=>[...p.slice(0,5),[-853.83,191.96],p[5]]);
  fit(571,727.3,527.8,3.2,p=>[...p.slice(0,3),[717.96,605.17],[711.53,614.05],...p.slice(3)]);
  // At 3252 the BU southeast corner stands 1.82 m from way 584.
  // Curve the 4.2 m service lane across the surfaced apron, keeping
  // both the junction with 583 and the original terminal nodes.
  fit(584,694.7,977.1,4.2,p=>[p[0],p[1],[681.45,992.65],[673.2,1001.1],p[2]]);
  // Service lanes by 6096, 3875 and 4482. At 6096 the original route
  // left only 41 cm from the axis to the extension's southern corner.
  fit(688,-1416.1,-1071.5,4.2,p=>[...p.slice(0,12),[-1917.4,-1148.74],[-1927.4,-1148.84],...p.slice(13)],[3.3,9,25,-1922,-1149]);
  fit(574,818.3,719.7,3.4,p=>[...p.slice(0,3),[856.43,667.5],[856.55,659.5],p[5]]);
  fit(964,-504.6,-710.9,3.25,p=>[p[0],[-513.5,-709.64],[-517.7,-709.61],p[1]]);
  // The spur ends between staggered corners of 4703 and 4704.
  // Align it within the 4.97 m gate, keeping the node with way 948.
  fit(947,-214.5,-199.4,3.2,p=>[p[0],[-220.48,-204.78],[-228.07,-212.75],
    [-239.11,-225.01],[-240.14,-229.6],[-242.47,-232.34]]);
  // Malá, S. Kollára and Tehlová. The OSM axis is nearly parallel
  // to the front walls, but a full 6 m strip would enter the houses.
  fit(100,-1228.9,323.3,5,p=>[p[0],[-1217.78,334.68],[-1194.53,356.47],
    [-1151.3,396.69],...p.slice(1)]);
  fit(106,-1425.9,233.1,5,p=>[p[0],[-1421.34,226.92],[-1399.75,202.52],...p.slice(3)]);
  fit(107,-1439.7,848.7,5,p=>[p[0],[-1400.3,821.53],[-1360.97,799.78],...p.slice(3)]);
  // The loop around 6183 is the continuation of the fitted service
  // approach 1073. At 6327 the gap to 6495 is 6.83 m. The 5942 garage
  // service lane has a dead end, shared only at its western entry.
  // The earlier alignment crossed the red east return of #6183. Follow
  // the edge of C 2848/17 clear of Building.2618087, bending back to
  // the surfaced southern apron. Keep both junctions of the OSM loop.
  fit(1073,-2251.5,-683.4,3.5,p=>[...p.slice(0,4),[-2230.45,-688.55],
    [-2227.46,-686.15],[-2226.74,-677.35],[-2227.13,-673.35],
    [-2229.15,-666.15],...p.slice(5)]);
  fit(1172,-2366.3,-617,4.8);
  fit(1072,-2271.2,-643.4,3.5,p=>[p[0],p[1],[-2248.53,-652.6],[-2251.55,-678],p[2]]);
  fit(1069,-2493.9,-936.6,4.7,p=>[...p.slice(0,5),[-2512,-880.68],[-2521,-879.28],
    [-2527,-879.73],[-2540,-882.3],p[7]]);
  fit(1079,-1851.3,-151.6,3.3,p=>[...p.slice(0,3),[-1833.85,-113.58],[-1819.15,-100.42]]);
  // Round 2 road-fit audit: verified 0-collision width fits clear of building colliders.
  fit(269,-137.2,428.1,4.4);
  fit(105,-697.2,208,4.6);
  fit(961,-459.9,-604.2,5.2);
  fit(738,-1123.7,-974.9,3.3);
  fit(960,-509.8,-643.4,3.3);
  fit(493,-129.6,191.4,3.3);
  fit(501,299.6,-142.1,3.3);
  applyRoadFits58(osm);
  applyRoadAreas53(osm);
}

export function streetWidthAt(road,x,z,width) {
  if(!road?.neck)return width;
  const [narrow,start,end,x0=road.p[0][0],z0=road.p[0][1]]=road.neck;
  const d=Math.hypot(x-x0,z-z0);
  return narrow+(width-narrow)*Math.min(1,Math.max(0,(d-start)/(end-start)));
}
