// Registered SRF1 roof sections. Values are absolute Y in the city datum.
// Adjacent units remain separate models, but roofs in one run use the same
// plane. A plane is [IDs, X, Z, tx, tz, Y, longitudinal slope, cross slope].
// Slopes are vertical metres per metre in the local orthonormal basis.
// Isolated canopy points, wires and the upper repeated pass at 1913–1932
// were not used as roof evidence. Neither footprints nor BU records change.
const runs = [
  // Facing rows near #3708. The two sides meet over the shared back wall.
  // Both sections run through 14 units, with 92–367 inliers per parcel.
  [[3701,3708,3698,3679,3703,3693,3681],708.402,261.214,.60,-.80,.520,-.049,0],
  [[3711,3675,3713,3688,3690,3700,3715],708.402,261.214,.60,-.80,.831,.044,-.001],
  // #3729. Use the connected low band, not the high isolated foliage.
  // A second pass on the eastern side produces wider vertical scatter.
  [[3759,3735,3720,3767,3752,3729],682.486,352.139,.6097,-.7926,-.38,-.068,-.003],
  [[3775,3770,3785,3738,3755,3778],682.486,352.139,.6097,-.7926,-.057,.05,-.009],
  // Two long straight rows. Weak pitches but consistent absolute elevations
  // across all party walls despite several decimetres of DEM variation.
  [[2137,2018,2001,2111,2131,2127,2102,2012,2110,2123],-305.70,665.25,.0167,-.9999,-2.914,-.022,.001],
  [[3095,3097,3093,3087,3187,3188,3098,3089,3085,3094,3092,3189,3091,
    3190,3083,3100,3103,3088,3096,3090,3193,3192,3084,3191],-291.824,688.85,.9999,-.0161,-2.755,-.035,0],
  // Upward grade along the two opposing garage rows. There is a step in
  // the roof at 3499/3553. The four end bays have their own surveyed bands.
  [[3568,3584,3547,3561,3502,3540,3537],706.899,119.215,.0995,-.995,2.407,.047,.006],
  [[3544,3581,3565,3506,3524,3588,3527],706.899,119.215,.0995,-.995,2.66,-.051,.008],
  [[3499,3553],706.899,119.215,.0995,-.995,2.74,.052,0],
  [[3531],706.899,119.215,.0995,-.995,2.87,-.056,0],
  [[3569],706.899,119.215,.0995,-.995,2.63,0,0],
  // Different metal roof heights in the same row. The high blue line
  // above 4401/4454 crosses both buildings and is unrelated to their roofs.
  [[4401],-619.3,-719,.7776,.6287,6.34,.035,0],
  [[4454],-619.3,-719,.7776,.6287,5.93,.065,0],
  [[4314,4359,4343],-619.3,-719,.7776,.6287,6.22,.044,0],
  [[4369,4429,4408,4339],-619.3,-719,.7776,.6287,5.88,.047,0],
  [[4667,4660,4672,4668],-386.46,-639.66,.8321,.5547,6.71,.082,-.006],
  [[4853,4851,4847,4852],-99.128,-277.716,.6324,-.7747,4.99,-.032,-.008],
  // Individual roofs. 1447 has two photographed gate walls. A continuous
  // lintel slopes from 4.55 to 3.70 m. Ignore the two peaks of the adjacent house.
  [[1447],-1175.433,729.153,.766,.643,1.035,-.065,0,'roofSlate'],
  [[2815],170.449,255.832,.587,-.81,2.02,.009,-.204,'roofSlate'],
  [[3166],414.25,-37.45,.604,-.797,5.20,.005,.145,'roofSlate'],
  [[5435],284.75,-234.85,.034,.999,9.16,-.036,.333,'roofFlatWhite'],
  [[5879],530.30,-394.101,.655,.756,9.647,-.026,.276,'roofFlatWhite'],
  [[599],-1154.7,385.1,.707,-.707,-.09,0,.047],
  [[3245],721.67,308.964,.819,.573,.048,.031,0],
  [[4874],295.243,-403.553,.742,-.671,9.048,.062,-.023],
];
const planes=new Map();
for(const [ids,...plane] of runs)for(const id of ids)planes.set(id,plane);

// [eave Y, ridge Y, roof finish, gable eave edge or inner strip].
// Hidden reverse slopes are inferred. Limit partial fits to observed tops.
// The short crest at 4838 is oblique to the walls, as in the orthophoto.
// At 1603 only the near pitch is clear, so cap the central section at its
// last samples instead of extrapolating a further 1.8 m to the centre.
const pitches={
  1603:[-1.54,-.22,'roofSlate',[[-826.161,822.225],[-828.453,827.115],[-825.339,828.575],[-823.047,823.685]]],
  1742:[.95,3.15,'roofSlate',0], // lower of the repeated slopes
  1865:[.66,3.12,'roofTerra',0], // continues the pitch of 1667
  2833:[-2.25,-.11,'roofSlate',[[45.371,604.585],[45.450,604.676],[49.766,600.922],[49.687,600.832]]],
  4838:[8.13,11.02,'roofTerra',[[-177.013,-358.573],[-175.828,-356.058],[-175.756,-356.154],[-176.940,-358.669]]],
  5957:[3.62,6.04,'roofSlate',[[-1332.578,751.666],[-1332.661,751.753],[-1328.380,755.813],[-1328.297,755.726]]],
  5973:[-2.19,.25,'roofSlate',[[-928.971,489.252],[-928.862,489.302],[-925.892,482.853],[-926.001,482.802]]],
};

export function prepareGarageProfiles46(models) {
  for(const b of models) {
    if(b.c!=='garage'||b.square||b.west||b.airborneRoof||!Number.isFinite(b.yg))continue;
    const plane=planes.get(b.i), pitch=pitches[b.i];
    if(!plane&&!pitch)continue;
    const base=b.yg+.14;
    if(plane) {
      const [x,z,tx,tz,y,du,dv,material]=plane;
      const levels=b.p.map(([a,c])=>y+(a-x)*(tx*du-tz*dv)+(c-z)*(tz*du+tx*dv));
      const low=Math.min(...levels)-.08;
      b.h=low-base;
      b.r=material??b.r;
      b.garageSlope=levels.map(level=>level-low);
      b.rise=Math.max(...b.garageSlope);
      b.rf={m:'shed'};
    } else {
      const [eave,peak,material,ridge]=pitch;
      b.h=eave-base;
      b.r=material??b.r;
      b.rise=peak-eave;
      if(typeof ridge==='number'){
        b.rf={m:'hip',e:b.p};
        b.garageGable={edge:ridge};
      }else b.rf={m:'mansard',e:b.p,k:[[ridge,[]]]};
    }
    b.surveyRidge=b.h+b.rise;
    b.estimate={source:'scan',h:b.h};
    b.calibrated=false;
  }
}
