import apertures from '../data/house-openings.json' with {type:'json'};
import offsets from '../data/house-openings52.json' with {type:'json'};

// The existing survey provides the layout. The depth change at the jambs and sills
// places the whole layout in metric coordinates on the original edge.
// [eave, along-wall correction, vertical correction, oriented end points, source]
const registrations = new Map();
for (const [key, correction] of Object.entries(offsets)) {
  const [id, edge] = key.split('_').map(Number);
  if (!registrations.has(id)) registrations.set(id, []);
  registrations.get(id).push([edge, correction, apertures[key]]);
}

export function prepareHouseFronts52(models) {
  for (const b of models) {
    const faces = registrations.get(b.i);
    if (!faces || b.c !== 'house' || b.square || b.zbgis || b.west) continue;
    for (const [edge, [height, du, dy, plan, source], prior] of faces) {
      if (!prior || prior[0] !== height || Math.abs(b.h - height) > .01 ||
          b.sectionWindows?.[edge] || !b.p[edge] || (b.f?.[edge] & 1)) continue;
      const [x,z] = b.p[edge], [a,c] = b.p[(edge+1)%b.p.length];
      if ([x,z,a,c].some((v,i)=>Math.abs(v-plan[i]) > .002)) continue;
      const length = Math.hypot(a-x,c-z);
      const [,openings,door] = prior;
      const fitted = openings.map(([l,s,r,t])=>[l+du,s+dy,r+du,t+dy]);
      if (fitted.some(([l,s,r,t])=>l < .14 || r > length-.14 || s < .4 || t > height-.26)) continue;
      (b.sectionWindows ??= {})[edge] = [height,fitted,door,source];
    }
  }
}
