// Batch evaluator for roof_sections.py. Use exactly the skirt triangulation
// used by buildings3d.js. No browser, textures or renderer are involved.
import earcut, {deviation} from 'earcut';
import fs from 'node:fs';

function score({points, outer, h, crest}, decks) {
  const xy = outer.flat(), starts = [];
  for (const [ring] of decks) {
    starts.push(xy.length / 2);
    xy.push(...ring.flat());
  }
  const indices = earcut(xy, starts, 2);
  if (!indices.length || deviation(xy, starts, 2, indices) > 1e-6) return null;
  const vertices = xy.length / 2;
  const predicted = new Float64Array(points.length).fill(crest);
  const height = i => i < outer.length ? h : crest;
  for (let t = 0; t < indices.length; t += 3) {
    const a=indices[t], b=indices[t+1], c=indices[t+2];
    if (a>=vertices || b>=vertices || c>=vertices) return null;
    const x=xy[a*2], z=xy[a*2+1];
    const ux=xy[b*2]-x, uz=xy[b*2+1]-z, vx=xy[c*2]-x, vz=xy[c*2+1]-z;
    const det = ux*vz-uz*vx;
    if (Math.abs(det) < 1e-8) return null;
    for (let j = 0; j < points.length; j++) {
      const px=points[j][0]-x, pz=points[j][1]-z;
      const u=(px*vz-pz*vx)/det, v=(pz*ux-px*uz)/det;
      if (u>=0 && v>=0 && u+v<=1) predicted[j]=height(a)*(1-u-v)+height(b)*u+height(c)*v;
    }
  }
  // One side of each 2 m checkerboard cell is held out from fitting.
  const sums=[0,0], n=[0,0];
  for (let i=0;i<points.length;i++) {
    const [x,z,y]=points[i], fold=(Math.floor(x/2)+Math.floor(z/2))&1;
    sums[fold]+=Math.abs(predicted[i]-y);
    n[fold]++;
  }
  return n[0]>=25 && n[1]>=25 ? sums.map((v,i)=>v/n[i]) : null;
}

const result={};
for(const job of JSON.parse(fs.readFileSync(0,'utf8'))) {
  const scores = job.options.map(k=>score(job,k));
  if(!scores[0])continue;
  let best=0;
  for (let i=1;i<scores.length;i++) {
    if(scores[i] && scores[i][0] < scores[best][0]) best=i;
  }
  // Accept only if the held-out cells improve in both absolute and
  // relative terms and the new surface follows the returns closely.
  if(best && scores[best].every((error,j)=>
    error < .85 && error < scores[0][j]-.20 && error < scores[0][j]*.80)) {
    result[job.id] = {best, before:scores[0][1], after:scores[best][1]};
  }
}
process.stdout.write(JSON.stringify(result));
