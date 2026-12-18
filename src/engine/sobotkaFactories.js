// SRF1 tiles t_-31_-17 and t_-31_-18: project onto b.p[3] →
// b.p[0] (edge 2 in the rotated audit ring). The 22 cm scan grid resolves
// twelve dark, recessed axes. Centres are the median across all three
// rows. Use a common width per row rather than fitting voxel noise.
const centres=[3.99,6.17,8.31,10.41,12.57,14.74,16.90,19.04,21.15,23.31,25.47,27.63];
// Bottom, top and width in metres. In the scan the apron runs 1.45–1.89 m
// above the model datum. Subtract the local 1.60 m offset from the wall
// section, not from either terrain model or the whole point cloud.
const rows=[[.59,2.15,.75],[3.85,4.83,.65],[6.41,7.36,.67]];

export function sobotkaFactoryBays(b,edge,seg) {
  if(edge!==3) return null;
  // Colour changes at the centre of the gable sit on a continuous
  // surface at 6375. No recess or window grid survives the depth test.
  if(b.i===6375) return [];
  if(b.i!==6364) return null;
  const scale=b.h/8.1;
  const bays=[];
  for(const [row,[sill,head,width]] of rows.entries()) {
    for(const [axis,x] of centres.entries()) {
      // The final pair in the middle row starts two scan bands lower.
      const bottom=Math.max(.46,(row===1 && axis>=10 ? 3.37 : sill)*scale);
      const top=Math.min(b.h-.18,head*scale);
      const l=x-width/2, r=x+width/2;
      if(l>.15 && r<seg-.15 && top-bottom>=.32) {
        bays.push({l,r,b:bottom,t:top,kind:'window'});
      }
    }
  }
  return bays;
}
