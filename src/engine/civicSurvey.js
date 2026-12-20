import wings from '../data/school-wings.json' with {type:'json'};
import atlas from '../data/civic-survey.json' with {type:'json'};

// Campus footprints were matched to educational POIs/names and adjacent
// public-service wings. The list includes gyms and service wings. No single
// use is assumed from e.g. a commercial or residential-looking outline.
const independent = new Set([1490,2795,2812,2924,2972,3056,4048,4076,4165,4223,4641,4642,5138]);
const publicHalls = new Set([908,1223]);

export function civicType(b) {
  if (b.square || independent.has(b.i) || b.c==='retail') return null;
  if (wings[b.i]) return 'school';
  if (publicHalls.has(b.i)) return 'public';
  if (b.i===1123) return 'workshop';
  if (!['industrial','hall','commercial'].includes(b.c)) return null;
  if (b.use==='publicServices') return 'public';
  if (['residential','individualResidence','trade','office','commerceAndServices'].includes(b.use)) return null;
  if (b.c==='industrial'||b.c==='hall'||b.use==='industrial'||b.use==='agriculture') return 'workshop';
  return null;
}

// SRF1 cross sections give wall eaves relative to the raised street datum.
// Only change reviewed roofs, and preserve the original BU attributes.
export function prepareCivic(models) {
  for (const b of models) {
    const type=civicType(b);
    if (!type) continue;
    if (type==='workshop') {
      if (b.c==='commercial') b.c='industrial';
    } else if (b.c!=='historic' || [909,1795,2827].includes(b.i)) {
      b.c='commercial';
    }
    // On 909_17 the adjoining low sheds 912–914 cover the bottom
    // storey only. The upper two classroom rows are visible in SRF1.
    if (b.i===909 && b.f?.[17]) b.f[17]&=~1;
    const wing=wings[b.i];
    const flat=wing?.flat ?? ({3871:8.39,4104:7.19})[b.i];
    const h=flat ?? wing?.eave;
    if (!h || b.zbgis || !b.rf || (b.estimate?.source==='scan' && b.surveyRidge)) continue;
    b.h=h;
    b.estimate={source:'scan',h};
    b.calibrated=false;
    delete b.surveyRidge;
    delete b.rise;
    if (flat) b.rf={m:'flat'};
    if (b.i===909 || b.i===1795) b.r='roofBitumen';
    if (b.i===2827 || b.i===610 || b.i===1287) b.r='roofFlatWhite';
  }
}

const sequence=(start,step,count)=>Array.from({length:count},(_,i)=>start+step*i);
const split=(pairs,offset)=>pairs.flatMap(c=>[c-offset,c+offset]);

// Družstevná sports hall, wall 5. There are four lights per group.
// Passes 45 and 47 put the glazing behind two horizontal courses
// at about 2.75 and 3.73 m above their respective pavement levels.
// The exact reveal widths and frame thickness are estimates.
export const gym2525=[1.20,[
  1.05,2.47,3.87,5.38,6.90,8.34,9.77,11.23,12.71,14.15,
  15.59,17.08,18.57,20.03,21.47,22.93,24.41,25.88,27.34,28.79
],[[1.43,2.64],[2.87,3.61],[3.84,4.94]]];

// Local U in metres along the original footprint. Each group has a width,
// centres, and optionally its own [sill, head] pairs. Empty records mark
// blind walls. Reconstructed portions have source=model even where the
// pitch was measured in the visible portion. Avoid repeating a neighbouring
// classroom through solid gym walls, recesses, service wings and portals.
// K. Mikszátha 269/1, edge 13. Atlas 4503_13 and SRF1 show a small
// horizontal light on the left of each floor, three tall lower singles,
// a double unit to the right of the steps and two rows of wider lights.
export const mikszath13=[
  [1.14,[2.32],[[2.86,3.67],[6.57,7.36],[10.32,11.06]]],
  [1.22,[5.19,8.66,11.21],[[2.86,4.98]]],
  [2.34,[16.97],[[2.86,4.98]]],
  [2.34,[5.20,8.18,11.16,14.18,16.97],[[6.57,8.64],[10.32,12.28]]]
];
// The gym has no middle strip of windows. The classroom behind
// the tree follows the three-metre pitch on either side. For the
// last seven axes of 4506 the scan is too sparse to confirm a layout.
const floors4504=[[2.32,4.41],[10.04,12.68]],floors4506=[[2.91,4.76],[7.07,8.99]];
export const mikszathWings={
  '4504_2': [[2.46,[3.38,6.34,...sequence(12.37,3,7),33.31],floors4504]],
  '4505_3': [[2.32,[2.97,5.97,11.97,14.97,17.97],[[2.32,4.51],[6.46,8.62]]],
    [2.32,[8.97],[[2.32,4.51],[6.46,8.62]],'model'],
    [2.16,[23.93],[[6.46,8.62]]],[1.76,[26.73],[[6.46,8.62]]],
    [.97,[27.02],[[2.41,3.83]]]],
  '4506_1': [[1.56,[1.03,3.68,6.35,9.04,16.39,19.05,21.72,24.38,27.04],floors4506],
    [2.02,[12.65],floors4506],[1.47,sequence(29.76,2.69,7),floors4506,'model']]
};
// Daxnerova. Recesses in SRF1 on the two sides continue through the
// street floor. On the central wings the wider single sits between
// pairs 2 and 4. The outermost pair changes sides across the entrance.
// Heights are relative to the raised street datum. Widths include jambs.
export const daxnerovaRows=[[2.52,4.86],[7.24,9.59],[11.68,13.97]];
const daxnerova=(wide,narrow)=>[[1.49,wide,daxnerovaRows],[1.02,narrow,daxnerovaRows]];
export const daxnerovaSides={
  '4801_86':daxnerova([2.28,9.82,13.19,20.62],[5.48,6.86,16.17,17.62]),
  '4801_89':daxnerova([3.05,10.58],[6.15,7.53,13.82,15.23,17.89,19.26]),
  '4801_93':daxnerova([9.99,17.58],[1.22,2.63,5.47,6.89,13.11,14.54]),
  '4801_96':daxnerova([6.26,14.1],[1.67,3.06,9.48,10.87])
};

// South return of Šrobárova 11/12, SRF1 t_0_1. Four pairs, with a
// 3.26 m pitch across the solid central strip. Below the low belt
// coverage is sparse. Continue the small lights as an estimate.
const axes3111=[2.05,3.8,6.11,7.88,11.14,12.86,15.14,16.87];
export const south3111=[
  [.91,axes3111,[[.74,2.30]],'model'],
  [1.25,axes3111,[[3.64,6.06],[8.26,10.66]]]
];

// Dobšinského, building 3669. The 12.36 m cap and three courses
// in SRF1 include a local ground offset of ~.20 m on wall 2.
// U start, light count at 1.50 m pitch, sill, head, reveal depth.
// Mark the hidden continuation on 0, the far end of the middle row
// on 2 and the obscured middle row on 3 as modelled.
export const ribbons1287=[
  [[.18,20,5.26,7.60,.21,'model'],[.18,20,8.85,10.94,.18,'model']],
  [[.75,12,1.66,3.99,.18],[.75,16,5.26,7.60,.17],[.75,16,8.85,10.94,.15]],
  [[6.24,2,1.98,3.99,.16],[.24,20,5.26,7.60,.21,'model'],[.24,20,8.85,10.94,.20]],
  [[.6,12,2.02,3.99,.22],[.6,12,5.26,7.60,.18,'model'],[.6,12,8.85,10.94,.18]]
];

// Okružná 5_0. Three distinct window courses in SRF1. Pier centres
// are resolved for the last ten bays. Continue the pitch at the
// unobserved far end as model only.
const piers5=[1.54,4.50,7.46,10.42,13.38,16.34,19.30,21.80,24.80,
  27.80,30.77,33.80,36.98,39.86,42.84,45.75,48.36];
export const okruzna5=piers5.slice(1).map((right,j)=>{
  const left=piers5[j];
  return [right-left-.34,[(left+right)/2],[[.83,2.71],[4.07,6.23],[7.67,9.86]],
    j<6?'model':'survey'];
});
export const okruznaEnd=[[3.54,6.23],[7.10,9.85]];

const sections={
  ...daxnerovaSides,
  '5_0': okruzna5,
  '5_1': [[2.42,[9.78],okruznaEnd]],
  '6_0': [],
  '6_1': [[2.24,split([3.62,9.78,15.78],1.28)]],
  '909_17': [[2.42,sequence(1.63,2.96,10),[[5.87,7.8],[9.1,11]],'model']],
  '1122_13': [],
  '1123_9': [],
  '1123_10': [[.62,[7.06,9.39,11.44],[[2.11,3.39]]]],
  '1223_0': [],
  '1223_1': [[2.78,sequence(2.05,3.02,22),[[5.62,7.56]]]],
  '1223_2': [],
  '1223_7': [
    [2.78,sequence(1.62,3.01,18),[[5.67,7.41]]],
    [2.13,[2,5,8,11,14,17,20,23,30.88,33.6,47.26],[[2.72,3.63]]]
  ],
  '1278_4': [[1.65,[9.4],[[4.75,6.45]]]],
  '1280_5': [
    [2.26,[1.34,3.98,6.59,9.55,12.11,14.86,17.83,20.52,23.07]],
    [2.26,sequence(25.93,2.66,7),null,'model']
  ],
  '1280_22': [[2.06,[2.15,4.94,7.27,9.92,12.49,14.93,17.61,20.16,22.71,25.26,27.82,30.38,32.93,35.42,37.98]]],
  '1282_3': [],
  '1285_1': [],
  '1631_2': [[1.03,[15.06,16.76,21.36,23.19],[[1.7,2.55]]]],
  '1725_2': [[1.08,[5.64,7.56,11.67,13.43],[[5.51,6.69]]]],
  '1795_5': [[2.39,[10.34,13.21,16.3,19.27,22.26,25.15]],[2.05,[27.55]]],
  '1795_19': [[2.52,[5.4,8.5,11.4,14.37,17.38,20.46],[[3.8,8.4]]]],
  '2024_1': [],
  '2024_5': [[2.35,sequence(8.66,3,5),[[1.55,3.21],[5.16,6.51],[8.29,9.64]]]],
  '2525_0': [], '2525_1': [], '2525_2': [], '2525_4': [], '2525_5': [gym2525], '2525_6': [],
  '2526_2': [[2.26,[4.87,7.75,10.8,13.91,16.99,19.93,22.94]]],
  '2529_7': [[2.27,[2.66,5.66,8.7,11.71,14.69]]],
  '2827_18': [[1.89,[4.93,8.03,11.14],[[6.44,8.16]]],[3.14,[7.43],[[3.43,4.17]]]],
  '2827_23': [[1.09,[.96,6.96,12.96,18.96,24.96],[[1.45,3.34],[5.42,7.78]]],
    [2.82,[3.87,9.87,15.87,21.87,27.87],[[1.45,3.34],[5.42,7.78]]],
    [2.82,[33.88],[[5.42,7.78]]]],
  '3111_1': [[1.38,[2.25,4.62,6.51,8.92,11.42,13.88,16.02,18.28]]],
  '3111_31': south3111,
  '3255_1': [[.93,[1.97,4.59,6.14,7.58,9.12,10.64,12.08,13.61,15.21,19.1,21.18,22.43,23.91,25.39,26.99,28.59,30.21],[[2.15,2.88]]]],
  '3871_7': [],
  '3871_6': [[.79,[14.63,15.86],[[2.4,3.37],[4.02,5.1],[6.01,6.95]]],[.81,[17.37,18.62],[[2.4,3.37]]]],
  '4083_1': [[1.63,[...sequence(5.18,3,13),...sequence(47.86,3,8)],[[6.97,9.03]]],
    [1.63,sequence(76.03,3,10),[[6.97,9.03]],'model']],
  '4083_8': [[1.87,[19.54,22.08,24.64,28.51],[[3.48,4.65],[6.18,7.85],[8.29,9.13]]]],
  '4094_0': [],
  '4094_3': [[2.28,split([8.24,14.4,20.33,26.5,32.42,38.39,44.31,50.43,56.39,62.26,68.51],1.29),[[6.98,8.29]]]],
  '4096_4': [],
  '4096_10': [],
  '4102_0': [],
  '4102_2': [],
  '4104_3': [],
  '4104_6': [[2.22,split([3.21,9.26,15.42,21.32,27.43,33.38,39.17,46.19,52.07],1.22),[[4.9,5.85]]]],
  '4188_2': [],
  '4188_3': [],
  '4196_10': [[1.82,[2.97,5.31,14.94,17.19],[[2.54,4.1],[6.36,7.92]]],
    [2.26,[8.78],[[6.36,7.92]]]],
  '4196_15': [[2.15,sequence(1.61,2.65,10),[[2.46,4.02],[6.32,7.79]]]],
  '4503_0': [[1.87,[1.9,...sequence(7.86,3,10),...sequence(40.9,3,13)]]],
  '4503_3': [[.96,[2.59,6.37,9.78],[[6.53,8.1]]],[.81,[4.87],[[2.67,4.36]]]],
  '4503_13': mikszath13,
  '4503_17': [[2.16,[3.12]]],
  '4504_1': [],
  ...mikszathWings,
  '4709_3': [[1.26,[1.25,4.02,6.76,9.63,12.36],[[2.03,3.8],[6.32,8.13]]]],
  '4801_98': [[1.51,[4.93,7.86,11.43,14.41,17.72],[[7.5,9.56],[11.6,13.78]]]],
  '5133_0': [],
  '5133_9': []
};

// U starts at the original OSM edge. SRF1 resolves breaks between the
// four wide trusses on edge 3. The other long side is partially occluded
// by the hall. Preserve the same axes there. No high ribbon on the ends.
// The street face of the hall is obscured by trees. Its reconstructed
// bays share the court-side spacing. Sash subdivisions are approximate.
export function school610Bays(i,L){
  const cells=[];
  function row(centres,width,sill,head,panes,source='model'){
    for(const x of centres){
      if(x-width/2<.15||x+width/2>L-.15)continue;
      cells.push({kind:'window',l:x-width/2,r:x+width/2,b:sill,t:head,panes,source});
    }
  }
  const bank=(n,pitch,centre=L/2)=>Array.from({length:n},(_,k)=>centre+(k-(n-1)/2)*pitch);
  if(i===3)row([2.94,8.74,14.74,20.74],5.01,3.98,6.34,6,'survey');
  if(i===5)row([3.05,9.12,15.18],4.93,3.98,6.34,6);
  if(i===0 || i===6 || i===10){
    const axes=i===0 ? bank(8,6.04) : i===6 ? [2.91,8.96,15.01,20.05] : [4.1];
    const w=i===6 ? 4.36 : 5.46;
    row(axes,w,2.52,4.7,5);
    row(axes,w,5.04,7.19,5);
  }
  // Športová. Edge 36: pass 24 resolves two narrow openings every
  // 3.60 m. The court side on 18 has six tall lights per 7.2 m bay
  // in pass 8. Repeat the visible ends behind trees and over the
  // unobserved far end. Sills are relative to each local roof cap.
  if(i===18||i===36){
    for(let k=0;k<4;k++){
      const y=1.30+3.31*k;
      if(i===18)row(bank(8,7.2),6.54,y,y+2.03,6);
      else row(bank(16,3.6).flatMap(u=>[u-.975,u+.975]),.90,y,y+2.03,1);
    }
  }
  // Blue stair tower. Passes 8 and 48 see the high half-landings,
  // pass 24 shows all five triple lights at a 3.30 m pitch.
  if(i===33)for(let k=0;k<5;k++){
    const y=1.46+3.30*k;
    row([4.12],2.96,y,y+.71,3,'survey');
  }
  if([11,12,13,17,37].includes(i)){
    const axes=bank(Math.floor(L/3.03),3.03);
    for(const y of [1.01,4.41,7.81,11.21])row(axes,2.56,y,y+1.91,3);
  }
  if(i===27){
    // Short, high first opening. The dark opening at 3.9–6.4 m
    // continues down to grade, and is drawn as a solid gate.
    row([1.51],2.21,2.37,3.21,3,'survey');
    row([9.11],1.53,1.26,3.07,2,'survey');
    row([12.53],1.77,1.24,3.07,2,'survey');
  }
  if([14,15,16,21,24,30].includes(i)){
    const axes=bank(Math.floor(L/3.35),3.35);
    row(axes,2.15,1.08,2.82,3);
    if(i<=16)row(axes,2.15,4.16,5.84,3);
  }
  return cells;
}

// ZŠ Dr. Clementisa. Edge 30 has a high, windowless gable above
// its first three lights. The three following lights belong to the
// adjoining single-storey service range. SRF1 over edge 8 resolves
// a ribbon above the recessed approach. The divisions of long bands
// and repeats of the teaching module behind trees are estimates.
export function clementisaBays909(i,L){
  const cells=[];
  const row=(xs,w,b,t,source='model',rail=.28)=>{
    for(const x of xs)if(x-w/2>=.14&&x+w/2<=L-.14)
      cells.push({x,w,b,t,source,rail});
  };
  if(i===30)row([8.96,11.21,13.46,17.16,19.29,21.42],1.92,1.81,3.54,'survey');
  if(i===6)row([21.19],2.22,5.55,7.23,'survey');
  if(i===8)row([8.97],9.02,5.52,7.17,'survey');
  if(i===10)row([2.5],4.47,5.52,7.17,'survey');
  if(i===12)row(sequence(1.63,2.95,5),2.42,5.52,7.17);
  if(i===13){
    row(sequence(2.12,2.99,6),2.42,5.58,7.31);
    row([14.08,17.07],2.42,1.98,3.69);
  }
  if(i===20)row([1.54,4.27],2.38,1.96,3.76);
  if(i===21||i===25||i===29||i===27){
    const n=i===21?12:i===25?9:i===29?4:1;
    const pitch=(L-.56)/n;
    for(const [b,t] of [[2.34,4.29],[5.87,7.8],[9.1,11.14],[12.7,14.8]]){
      if(i===21&&b>12)continue;
      row(sequence(.28+pitch*.5,pitch,n),Math.min(2.42,pitch-.36),b,t);
    }
  }
  if(i===35)row([15.49],28.65,2.13,5.92,'model',[.22,.72]);
  return cells;
}

// Original edge 12 ends in a projecting, solid stairwell. Its
// first six bays stop short of that corner. The third-storey strip
// above the foliage is visible in SRF1. Hidden rows use the same
// teaching module, while gym walls 0 and 1 retain plain returns.
export function school1795Bays(i,L){
  const cells=[];
  const row=(xs,w,b,t)=>xs.forEach(x=>{
    if(x-w/2>=.14&&x+w/2<=L-.14)cells.push({x,w,b,t,source:'model'});
  });
  if(i===12||i===14||i===16){
    const axes=i===16?[1.53,8.52]:sequence(1.58,i===12?2.92:3.07,6);
    for(const [b,t] of [[1.46,3.38],[5.01,6.93],[8.49,10.32]])
      row(axes,2.4,b,t);
  }
  if(i===4||i===7||i===8||i===10){
    const n=i===4?8:i===8?6:5;
    for(const [b,t] of [[2,3.84],[5.74,7.69]])
      row(sequence(1.54,i===8?2.8:2.94,n),2.37,b,t);
  }
  return cells;
}

export function civicLayout(b,edge,L,groundAt,street,entry) {
  const type=civicType(b);
  if (!type) return null;
  const wall=b.i+'_'+edge, wing=wings[b.i], observed=atlas[wall];
  // Public-service use also covers clinics, offices, historic premises etc.
  // Leave their original layouts in place unless better evidence exists.
  if (type==='public' && !publicHalls.has(b.i) && !observed) return null;
  const cells=[];
  if (L<1.6 || b.h<2.1) return cells;
  function add(center,w,sill,head,source='survey') {
    const l=center-w/2,r=center+w/2;
    if (l<.14 || r>L-.14 || head>b.h-.26 || sill<.51 || head-sill<.43 || w<.45) return;
    if (sill<Math.max(groundAt(l),groundAt(center),groundAt(r))+.14) return;
    if (cells.some(q=>Math.max(l-q.r,q.l-r,sill-q.t,q.b-head)<.15)) return;
    cells.push({kind:'window',l,r,b:sill,t:head,source});
  }
  if(b.i===1287&&b.p.length===4){
    for(const [u,n,lo,hi,,source] of ribbons1287[edge])add(u+.75*n,1.5*n,lo,hi,source);
    return cells;
  }
  if(b.i===1795&&b.p.length===20&&edge!==5&&edge!==19){
    for(const q of school1795Bays(edge,L))add(q.x,q.w,q.b,q.t,q.source);
    return cells;
  }
  if(b.i===909&&edge!==17&&b.p.length===36){
    for(const q of clementisaBays909(edge,L))add(q.x,q.w,q.b,q.t,q.source);
    return cells;
  }
  if(b.i===610){
    // Sectioned wings can rise above the principal eave. Consumers
    // requesting one facade only receive the rows below that eave.
    for(const q of school610Bays(edge,L)) add((q.r+q.l)/2,q.r-q.l,q.b,q.t,q.source);
    return cells;
  }
  if (sections[wall]) {
    for (const [width,centres,rows,source] of sections[wall]) {
      for (const x of centres) for (const [s,t] of rows??wing.rows) add(x,width,s,t,source);
    }
    return cells;
  }
  if (observed) {
    for (const [l,s,r,t] of observed.boxes) add((l+r)/2,r-l,s,t);
    if (cells.length || !observed.boxes.length) return cells;
  }
  if (wing) {
    if (L<wing.minRun) return cells;
    const floors=Math.max(1,Math.round(b.h/3.6)), step=b.h/floors;
    const rows=wing.rows??Array.from({length:floors},(_,j)=>[(j+.26)*step,(j+.75)*step]);
    const n=Math.max(1,Math.round((L-.54)/wing.pitch)), pitch=(L-.54)/n;
    for (let j=0;j<n;j++) {
      for (const [s,t] of rows) {
        if (entry && j===0 && s<2.45) continue;
        add(.27+(j+.5)*pitch,Math.min(pitch-.42,wing.width),s,t,'model');
      }
    }
  } else if (type==='workshop' || publicHalls.has(b.i)) {
    // Use high bands on long service walls only. Short returns, sheds,
    // gable ends and loading portals need room for the wall and gate.
    if (L<13 || b.h<4.2 || b.i===1223) return cells;
    const n=Math.floor((L-1.6)/5.94), pitch=(L-1.6)/n;
    const h=Math.min(1.48,b.h*.19), head=b.h-Math.min(1.25,b.h*.16);
    for (let j=0;j<n;j++) {
      const centre=.8+(j+.5)*pitch;
      if (entry && Math.abs(centre-L/2)<4.4 && head-h<3.75) continue;
      for (const x of [centre-1.25,centre+1.25]) add(x,2.27,head-h,head,'model');
    }
  }
  return cells;
}
