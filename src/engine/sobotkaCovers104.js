// Orthophoto GKÚ/NLC, Sobôtka. Unbroken seams across two adjoining
// roofs (or one partial repair on #6451). Fraction from the north edge
// and per-zone linear RGB multipliers in the sobotka_homes convention.
// Register to the BU ring. Leave all gables, walls and heights unchanged.
const covers={
  6275:[[-2461.53,-727.80],.493,[667,812,868],[431,525,589]],
  6277:[[-2348.30,-610.45],.515,[290,339,363],[380,497,579]],
  6373:[[-2474.32,-678.03],.523,[888,426,371],[410,526,583],[388,424,418]],
  6417:[[-2519.78,-711.88],.516,[778,910,945],[1120,1130,1187]],
  6418:[[-2526.51,-683.19],.536,[534,714,796],[1120,1130,1187]],
  6430:[[-2334.60,-636.42],.544,[1120,1130,1187],[845,966,994]],
  6451:[[-2495.23,-659.74],.662,[373,482,516],[629,762,806]]
};

export function coverSource104(b){
  const site=covers[b.i];
  if(!site||b.rf?.m!=='flat'||!b.west?.startsWith('bu/')||b.c!=='house')return;
  const n=[6277,6373,6430].includes(b.i)?6:4;
  if(b.p.length===n && b.p[0].every((v,k)=>v===site[0][k]))return site;
}
const point=(a,b,t)=>a.map((v,k)=>v+t*(b[k]-v));
const len=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);

export function roofCovers104(b){
  const source=coverSource104(b);
  if(!source)return;
  const [,t,north,south,wing]=source;
  const [a,c,d,e,f,g]=b.p;
  if(b.i===6373){
    // Isolate the small dark return north of the red cover.
    const tip=point(c,a,len(d,e)/len(c,a));
    const east=point(tip,a,t),west=point(f,g,t);
    return [[[c,d,e,tip],wing],[[tip,e,f,west,east],north],[[east,west,g,a],south]];
  }
  if(b.i===6277){
    const east=point(d,c,t),u=len(e,f)/(len(e,f)+len(f,g)),west=point(f,g,(t-u)/(1-u));
    return [[[d,e,f,west,east],north],[[east,west,g,a,c],south]];
  }
  if(b.i===6430){
    const dist=t*(len(d,e)+len(e,f)+len(f,g));
    const east=point(c,a,t),west=point(e,f,(dist-len(d,e))/len(e,f));
    return [[[c,d,e,west,east],north],[[east,west,f,g,a],south]];
  }
  const east=point(c,a,t),west=point(d,e,t);
  if(b.i===6451){
    const joint=point(west,east,.5),edge=point(e,a,.5);
    return [[[c,d,west,joint,edge,a],north],[[west,e,edge,joint],south]];
  }
  return [[[c,d,west,east],north],[[east,west,e,a],south]];
}
