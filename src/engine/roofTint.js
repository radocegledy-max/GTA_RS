import mean from '../data/roof-albedo.json' with {type:'json'};
import {roofSurvey} from './roofSurvey.js';

// Survey multipliers were calculated for the original roof texture. When a
// new roof type is fitted, conserve mean linear reflectance per channel.
export function roofTint(b) {
  const measured=roofSurvey[b.i] ?? b.orthoRoofRgb;
  if (!measured) return null;
  const from=mean[b.originalRoof],to=mean[b.r];
  if (!from || !to || from===to || !roofSurvey[b.i]) return measured.map(c=>c/1000);
  return measured.map((c,i)=>c/1000 * from[i]/to[i]);
}
