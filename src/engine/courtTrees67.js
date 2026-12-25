import {Matrix4} from 'three';

// Orthophoto GKÚ/NLC, 10 cm/pixel, intersected with individual SRF1
// passes (scripts/court_trees67_check.py). Render crown envelopes as
// vegetation. No adjustment of building contours, heights or audit flags.
// Where fences or roofs hide a trunk, set its axis under the visible crown
// in the free yard. Stem positions and species are estimates, except for
// the two trees along the front fence at 3079 measured in three passes
// and the tall tapering tree at 1061 with a visible trunk in pass 10.
export const courtCrowns67=[
  // 2151 and the return around 2070 / 2095, pass 20
  [-62.8,269.8,20.14,.718],[-65.6,276.8,19.96,.77],[-69.4,282.7,17.73,.715],
  [-67.45,296.55,15.18,.789],
  // 3079, passes 16, 20, 26. The rendered footprint is in yard64.
  [-10.1,169.7,17.35,.839],[-4.95,174.89,14.74,.613],[2.96,175.02,11.77,.65],
  // 3174, pass 20
  [148.3,24.8,12.71,.681],
  // 2473, pass 17
  [392.25,-136.1,15.12,.744],[390.45,-128.6,14.52,.671],[384.5,-126.25,14.76,.64],
  // 5434, pass 30
  [369.7,-252.55,12.17,.943],
  // Kúpeľná 14. The front photograph shows bare branches over the gate.
  // Two distinct crowns in pass 15 and the orthophoto. The trunks are
  // hidden, so both axes are estimates within the unobstructed garden.
  [112.75,532.28,10.81,.735],[105.18,538.57,15.09,.75],
  // Rear of Kpt. Šmála 11. The stem is occluded. Place it in
  // the garden under the lobe visible in run 49 and the orthophoto.
  [-1127.69,746.76,13.18,.875],
  // J. Kráľa 26 and K. Mikszátha 71. Stems in runs 48 and 32.
  // Three passes on the latter have different vertical registrations.
  // Use the densest run, which sees both the trunk and the crown.
  [-809.45,667.80,17.56,.488],[-206.68,-684.00,20.39,.597],
  // J. Kráľa 12 and Sedliacka 40. Rear canopies in passes 48
  // and 10. Approximate stem axes under the measured crowns.
  [-772.58,539.62,14.58,.878],[-1382.77,366.58,11.12,1.00],
  // 3046. Two crowns over the rear yard, seen in both runs 40 and 48.
  // Axes are estimates. The tree to the west is partly occluded.
  [-639.51,448.97,15.16,.896],[-646.59,445.56,14.18,.602],
  // 4637 Cukrovarská 51A. Two high points on the continuous canopy
  // behind the lean-to, with the taller eastern crown over the roof.
  [-584.85,-422.78,14.36,.786],[-579.06,-417.78,15.98,.886],
  // 1059 and 1061 Sedliacka 10 and 8. Rear gardens, then the street
  // companion of the tall conifer. Its stem is partly hidden by a fence.
  [-1170.24,255.60,18.60,.626],[-1164.42,243.15,16.12,.748],
  [-1158.68,260.15,20.13,.433],
  // Garage 1828. Two overlapping crowns behind the gates. Preserve
  // the smaller existing tree further south outside the roof outline.
  [-1277.22,822.63,20.20,.406],[-1281.01,820.22,17.95,.602],
  // 5043, hospital pavilion. Two crowns over opposite corners in the
  // GKÚ/NLC orthophoto. The front also masks the right of 5043_0.
  // Pass 47 fixes the heights. Trunk axes are estimated in the yard.
  [133.8,-202.3,20.14,.706],[159.3,-207.4,16.43,.784],
  // South of 2519 by P. Dobšinského. The branches of the larger
  // tree cross the low roof. Both stem areas are visible in run 39.
  [-313.67,627.84,15.08,.734],[-307.2,629.49,14.46,.58],
  // 4006 and 4027. Pass 40 has a full view of the canopies, pass 48
  // looks over the roofs from the opposite side. Keep the existing
  // street trees. Estimate these axes under the additional crowns
  // visible in GKÚ / NLC HRES, outside all the neighbouring walls.
  [-706.17,461.83,14.24,.63],[-701.15,456.50,15.03,.86],[-696.38,446.75,16.56,.73],
  [-751.5,560.83,12.89,.65],[-745.5,542.5,12.20,.76],
  [-737,523.2,11.55,.76],[-733.5,508.83,13.29,.74],
  // Dobšinského, GKÚ/NLC HRES and SRF1 pass 48. A broad crown
  // opposite 1282, centred on 63 returns low on the trunk.
  [-692.25,373.65,18.36,.53],
  // Dobšinského 38A. Pass 39 resolves the paired low crowns north
  // of the east wing. The west return is also visible in pass 40.
  [-378.17,703.83,12.85,.722],[-369.17,703.17,14.55,.604],
  [-347.72,682.15,21.88,.59],[-331.83,664.50,12.97,.575],
  [-325.17,687.50,13.89,.514],[-321.17,688.17,14.33,.519]
];

// Narrow, tapering crowns. The heights include a
// correction for the depth of the stem base below the terrain.
export const courtSpires67=[
  [146.6,29,18.48,.414],[135.5,-255,21.35,.476],
  // 130 stem samples between 1.3 and 3.2 m above the house datum.
  [-1154.23,254.17,24.64,.405],
  // 3046. Independent passes put the narrow crown at 17.38 m.
  [-622.18,468.34,17.81,.475],
  // 4010. The crown spans the east roof in 1628_7. Both passes
  // give P99 at 19.58 m over the entrance datum.
  [-649.83,530.83,19.92,.427],
  // Three stems along the south of 1286, then the crowns near 1282.
  // Pass 48 gives separate trunks and peaks where the old estimate
  // represented a single tree. The rear courtyard axes are estimates.
  [-787.85,383.35,19.86,.415],[-777.78,384.21,18.74,.423],
  [-767.68,391.58,17.08,.433],[-707.17,331.83,17.54,.403],
  [-706.18,344.55,20.29,.425],[-702.05,347.75,20.49,.408],
  [-689.83,398.83,17.74,.435],
  // Dobšinského 38A, north fence and both sides of the east wing.
  [-333.50,670.83,20.93,.353],[-325.83,708.17,18.63,.428],[-310.83,671.50,18.40,.439]
];
export const spireCards67=27;

// Reuse the city's leaf instances, trunk material and contact shadow.
// Seven decreasing tiers follow the measured taper.
// All broadleaf trees keep their original, stable instance numbers.
export function emitSpire67(mesh,dummy,tint,start,x,y,z,h,w){
  const radius=.38*h*w;
  let index=start;
  for(let tier=0;tier<7;tier++){
    const s=tier/6,top=tier===6;
    const r=radius*(1-.82*s);
    const count=top?3:4;
    for(let j=0;j<count;j++){
      const angle=Math.PI*2*j/count+tier*1.12;
      const d=top?0:r*.36;
      const v=top ? .952 : .26+.123*tier;
      dummy.position.set(x+Math.cos(angle)*d,y+h*v,z+Math.sin(angle)*d);
      dummy.rotation.set(top ? .08 : .36+.06*(j%2),Math.PI*.5-angle,.034*(j-1));
      dummy.scale.set(top ? .39*radius : r*1.78,h*(top ? .096 : .313-.121*s),1);
      dummy.updateMatrix();
      mesh.setMatrixAt(index,dummy.matrix);
      tint.setHex(j%2?0x527949:0x61815a).multiplyScalar(.82+s*.29);
      mesh.setColorAt(index++,tint);
    }
  }
  return index;
}

// The top corner of a rotated leaf card may overshoot the measured
// canopy by several metres. Fit the Y envelope of only the surveyed
// crowns to their measured top, keeping a clear trunk below the branches.
export function fitCourtCrown67(mesh,first,end,y,h,depth=h<11 ? .53 : .55){
  const matrix=new Matrix4();
  let bottom=Infinity,top=-Infinity;
  for(let i=first;i<end;i++){
    mesh.getMatrixAt(i,matrix);
    const m=matrix.elements;
    const half=(Math.abs(m[1])+Math.abs(m[5]))*.5;
    bottom=Math.min(bottom,m[13]-half);
    top=Math.max(top,m[13]+half);
  }
  // Keep the smaller crown clear of the low shed behind the gate.
  // The trunk ends at 48% of H and still overlaps the lowest leaf.
  const span=depth*h/(top-bottom);
  const fit=new Matrix4().makeScale(1,span,1).setPosition(0,y+h-span*top,0);
  for(let i=first;i<end;i++){
    mesh.getMatrixAt(i,matrix);
    mesh.setMatrixAt(i,matrix.premultiply(fit));
  }
}
