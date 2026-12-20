// Axis centres and crossbars in the SRF1 roof sections. Heights in metres
// from the street datum. The tubes and mounting brackets share the profile
// of the earlier surveyed aerials. No inference from facade colour or use.
// [x,z,eave,tip,[[level,yaw°,lateral offset,start,end],...],use,p0x,p0z]
const surveyed={
  1034:[-1363.78,379.53,3.49,10.09,[
    [8.33,87,-.59,-1.51,1.48],[8.77,3,.02,-1.07,.17]],'house',-1380.8,351.6],
  1610:[-735.17,550.08,3.74,14.51,[
    [10.19,90,-.64,-1.05,.77],[10.99,46,-.57,-.75,1.81]],'commercial',-737.8,563.2],
  2527:[363.39,378.56,15.48,25.20,[
    [22.32,-44,.44,-1.17,.77],[23.28,1,-.17,-1.70,.64],[24.48,-25,.06,-.29,.77]],'commercial',396.5,405.1],
  // Seven plain uprights on Lidl. Run 20 resolves two by the
  // entrance and five following the slope and the high eave. Run 24
  // confirms their positions relative to each other, not their datum.
  3208:[-2.61,353.74,6.25,10.26,[],'retail',9.9,325.1,[
    [-2.69,350.94,9.78],[4.25,358.08,8.98],[11.46,362.10,8.98],
    [17.34,365.62,8.98],[1.87,341.92,8.66],[5.25,335.93,8.34]]],
  3859:[959.52,1006.99,9.59,16.16,[[13.96,45,0,-1.36,.43]],'house',960.4,1016.9],
  4372:[-490.33,-461.89,4.89,11.47,[[10.37,-86,-.58,-1.30,1.10]],'commercial',-495.7,-471.9],
  4635:[-550.61,-476.08,6.92,12.17,[[11.51,20,.64,-1.12,1.89]],'house',-550.8,-469.1],
  4731:[-22.54,-275.93,9.74,20.44,[
    [16.81,-74,-.44,-.99,.87],[17.36,-83,-.59,-1.05,.82]],'commercial',-7.9,-260.7],
  4743:[-77.43,-220.13,7.99,16.03,[[14.16,-24,0,-1.82,.05]],'house',-72.4,-230.1],
  // Povstania 15. Two isolated returns above a one-metre gap at
  // 21.07 and 21.62 are excluded from this continuous vertical run.
  4747:[-46.52,-241.61,11.8,20.07,[[18.97,-88,.59,-1.08,.79]],'house',-57.2,-241.6],
  4928:[397.79,-238.72,5.15,13.02,[[11.74,34,.13,-.56,.65]],'commercial',387.1,-233.7],
  4938:[78.59,-424.80,5.26,11.50,[
    [9.90,57,-.52,-1.07,1.79],[10.70,16,0,-.93,.93],[11.50,87,.25,-1.62,.66]],'house',78,-430.5],
  // 3236. The seven paired levels at the top of each shaft sit
  // immediately behind the front trim. Pass 19 resolves no arms.
  5576:[670.908,-345.684,4.58,6.12,[],'commercial',694.3,-357.4,[[684.828,-345.524,6.12]]],
  5071:[436.51,-284,7.89,14.05,[[12.77,85,.57,-1.33,2.25]],'commercial',417.4,-310.8],
};

export function roofAerial66(b){
  if(b.i===5576&&(b.p?.length!==7||b.p[5][0]!==665.3||b.p[5][1]!==-345.3||
     b.p[6][0]!==694.3||b.p[6][1]!==-345.3||b.zbgis||b.square||b.rf?.m!=='flat'))return;
  if(b.i===3208&&(!b.hostinskeho65||b.w!=='retailLidl'||b.h!==6.25||
     b.surveyRidge!==7.49||b.rf?.m!=='shed'||b.p?.length!==7||
     b.p[1][0]!==-4.4||b.p[1][1]!==350.3||b.p[2][0]!==-2.8||b.p[2][1]!==356))return;
  const entry=surveyed[b.i];
  if(entry&&b.c===entry[5]&&b.p?.[0]?.[0]===entry[6]&&b.p[0][1]===entry[7])return entry;
}
