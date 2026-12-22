// Normalised U spans follow rs-buildings-3d edge order. Each key is the
// matching field of view in rs-scan-facades. Spans are estimated from
// visible piers/frames, not from an assumed distance between storefronts.
// Heights are metres above the building datum and are capped at the eave.
const glass = (a,b,count=1,top=2.92,sill=.54) => ({a,b,count,top,sill,kind:'shop',gap:.115});
const windows = (a,b,count,sill,top,gap=.42) => ({a,b,count,top,sill,kind:'window',gap});
const gate = (a,b,top=3.24) => ({a,b,count:1,top,sill:.46,kind:'gate',gap:0});
const plans = new Map();
const key = (id,edge) => id+'_'+edge;
function wall(id,edge,door,...rows) {
  plans.set(key(id,edge),{door,rows});
}

// Neighbourhood stores, service counters, car wash and mixed-use premises.
// Keep individual piers, high windows and service doors distinct.
wall(561,9,.655, glass(.025,.54,3,2.85,.94), glass(.79,.94,1,2.85,.94));
wall(848,1,.644, glass(.06,.594,6,3.35,.95), glass(.743,.816), glass(.886,.98),
  windows(.06,.68,7,5.9,7.77,.68),windows(.74,.82,1,5.9,7.77),windows(.88,.99,1,5.9,7.77));
wall(848,3,.966, gate(.134,.295),gate(.306,.471), windows(.49,.95,6,2.77,3.52,.11),
  windows(.136,.757,4,6.03,7.66,2.48));
wall(934,4,null, glass(.153,.852,12,3.7,1.35),windows(.02,.12,3,4.2,4.94,.09),
  windows(.88,.98,3,4.2,4.94,.09));
wall(934,5,null, glass(.287,.972,2));
wall(934,9,.412, glass(.333,.36),glass(.465,.49));
for (const edge of [18,22,23]) {
  wall(934,edge,null,windows(.018,.982,edge===23?16:4,3.75,4.56,.12));
}
wall(1229,1,.466, glass(.074,.36,2,2.13),glass(.572,.857,2,2.13));
wall(2115,4,.495, glass(.012,.435,4,3.62), glass(.555,.988,4,3.62));
wall(2382,1,.522,glass(.03,.112,1,4.34,.99),glass(.147,.229,1,4.34,.99),
  glass(.264,.346,1,4.34,.99),glass(.381,.463,1,4.34,.99),windows(.5,.935,8,3.68,4.98,.24));
wall(2385,2,.366,glass(.165,.27,1,2.81,.64),glass(.54,.65,1,2.81,.64),glass(.718,.826,1,2.81,.64));
wall(2385,3,null);
wall(2396,1,.788,glass(.18,.505,4,2.97,.91),glass(.584,.71,2),glass(.865,.925),
  windows(.172,.494,4,4.72,6.3,.12),windows(.58,.924,4,4.72,6.3,.12));
wall(2397,0,.595, windows(.054,.11,1,2.24,2.98,0),windows(.222,.34,1,2.24,2.98,0),
  windows(.45,.5,1,2.24,2.98,0),glass(.74,.904,1,2.67,1.08));
wall(2397,6,.87,glass(.04,.235,2,2.78,.93));
wall(2428,2,.259,windows(.072,.18,1,1.72,3.89,.1),windows(.307,.731,4,1.72,3.89),
  windows(.793,.897,1,1.72,3.89),windows(.055,.907,6,5.66,7.71,.76));
wall(2485,2,.551,glass(.247,.468,4,3.03,1.06), glass(.613,.722,2,3.03,1.06),glass(.745,.979,4,3.03,1.06),
  windows(.227,.952,8,4.42,5.73,.19));
wall(2564,11,.275,glass(.583,.905,2,2.92,1.06),windows(.033,.954,3,5.2,7.32,1.09));
wall(3131,4,.37,glass(.068,.194),glass(.549,.67),glass(.785,.919));
wall(4165,2,.563,glass(.197,.267),glass(.285,.352),glass(.397,.467),
  glass(.611,.688),glass(.693,.994,4));
wall(4227,0,.874,gate(.106,.56,3.53));
wall(4227,2,.294,gate(.487,.847,3.43));
wall(4235,0,.446,glass(.013,.316,4,3.4),glass(.338,.387,1,3.4),glass(.503,.55,1,3.4),
  glass(.569,.881,4,3.4));
wall(4406,1,.225,glass(.316,.986,8,2.61,.78));
wall(4542,0,.306,glass(.09,.18,1,2.81),glass(.5,.773,1,2.81,.92), windows(.037,.851,4,4.65,6.34,.47));
wall(4914,8,.542,glass(.112,.242,2,2.98),glass(.336,.466,2,2.98));
wall(4927,2,.322,glass(.175,.251,1,3.08,.94),glass(.431,.516,1,3.08,.94),
  glass(.58,.66,1,3.08),glass(.696,.785,1,3.08,.94),windows(.86,.979,1,1.35,2.97,.13));
wall(4927,4,.156,glass(.274,.495,1,3.08,.94));

// Additional coloured point projections along B. Bartóka, Cukrovarská
// and the western retail district. Do not copy these to the rear walls.
wall(2382,0,.906,glass(.526,.852,4,3.76),windows(.197,.47,5,3.68,4.98,.24));
wall(2385,1,null,windows(.216,.4,4,1.95,2.88,.37),windows(.426,.749,5,1.95,2.88,.66));
// Bartóka. Independent axes in the colour section, including the
// masonry pier between the grocery doorway and the second display.
wall(2391,1,.371,glass(.089,.274,1,2.49,.52),glass(.453,.623,1,2.49,.52),
  ...[.142,.356,.546,.822].map(u=>windows(u-.052,u+.052,1,5.03,6.93)));
wall(2395,1,.465,glass(.12,.391,2,2.57,.49),glass(.663,.877,2,2.57,.49),
  ...[.325,.778].map(u=>windows(u-.067,u+.067,1,5.27,7.39)));
wall(2397,1,null,glass(.314,.59,4,3.78,.78), glass(.619,.885,2,3.78,.78));
wall(2397,3,.304,glass(.024,.121),glass(.568,.758));
wall(2397,7,.35,windows(.245,.31,1,2.2,2.97), windows(.413,.589,3,2.2,2.97,1.12),
  glass(.616,.787,3,3.21,1.36),glass(.813,.867));
wall(2406,2,.359,glass(.108,.303,3),glass(.403,.601,3),glass(.619,.948,5,2.92,1.09));
wall(2485,3,.72,windows(.221,.287,1,1.27,2.54),windows(.309,.649,5,1.27,2.54,.21));
wall(3108,3,.104,windows(.244,.438,2,1.32,2.77,.67),windows(.655,.887,2,1.32,2.77,.86));
wall(3108,4,.314,glass(.373,.534,2),glass(.581,.965,6));
wall(3108,6,.488,glass(.061,.289),glass(.689,.917));
wall(3108,8,.353,glass(.013,.099,2,3.21),glass(.172,.261,2,3.21),glass(.454,.546,2,3.21),
  glass(.597,.684,2,3.21),glass(.729,.851,3,3.21),glass(.889,.955,1,3.21));
// Two continuous strips. 3668_0 shows 12 and 14 bays either side
// of the landing. The SRF1 depth changes at 5.4 and 7.2 m show a
// second uninterrupted strip. Its subdivisions follow the lower pitch.
wall(3668,0,.485,windows(.008,.392,12,1.83,3.56,.105),windows(.536,.992,14,1.83,3.56,.105),
  windows(.008,.992,30,5.41,7.18,.105));
wall(4053,0,.433,glass(.063,.143,1,3.24,1.12),glass(.192,.268,1,3.24,1.12),
  glass(.321,.372,1,3.24,1.12),glass(.494,.545,1,3.24,1.12),glass(.591,.81,4,3.24,1.12),glass(.859,.946,1,3.24,1.12));
wall(4226,3,null,gate(.091,.28),gate(.322,.51));
wall(4228,0,.298,glass(.013,.252,3,3.39),glass(.354,.821,5,3.39),windows(.598,.803,3,4.87,5.91,.13));
wall(4228,4,null);
wall(4231,0,.496,...[.067,.385,.613,.768,.923].map(u=>windows(u-.028,u+.028,1,1.13,2.28)));
wall(4231,7,.371,glass(.02,.319,3,3.5),glass(.489,.981,5,3.5));
wall(4231,15,null,gate(.184,.45));
wall(4406,0,null,windows(.076,.94,11,1.42,2.09,.12));
wall(4502,4,.612,glass(.046,.525,3,3.68,1.13),glass(.7,.984,2,3.68,1.13));
wall(4502,1,null,windows(.189,.51,2,2.74,3.64,3.44),windows(.822,.95,2,2.74,3.64));
wall(4502,5,null,windows(.698,.87,3,2.74,3.64,.98));
wall(4914,6,null,windows(.156,.26,1,1.05,2.67),windows(.441,.538,1,1.05,2.67),windows(.659,.757,1,1.05,2.67));
wall(4914,7,null,windows(.25,.36,1,1.05,2.67),windows(.562,.669,1,1.05,2.67));
wall(5068,1,.181,glass(.275,.99,5,3.87,1.18));
wall(5120,0,.839,gate(.15,.273),glass(.293,.395,1,3.02,1.26),glass(.464,.546,1,3.02,1.26),
  gate(.573,.678),glass(.711,.761,1,3.02,1.26),glass(.92,.978));
wall(5295,1,.488,glass(.274,.437,2),glass(.548,.62),windows(.131,.172,1,1.21,2.7),windows(.746,.933,4,1.21,2.7));

// Large halls have solid service, delivery and sign walls. Only explicitly
// described sections are punctured. In particular a 'retail' OSM tag is
// insufficient evidence for windows on any particular face.
const halls = new Set([934,2000,2075,2078,3051,3056,3208,4057,4076,4077,4223,4227,4231]);
wall(2075,3,.45,glass(.37,.431,2,3.27),glass(.469,.527,2,3.27),gate(.794,.843,3.21));
wall(2075,5,.336);
wall(2075,6,.489);
wall(2078,0,null,glass(.012,.94,10,3.45),glass(.012,.94,10,6.15,3.59));
wall(2078,15,null,glass(.048,.986,10,3.45),glass(.048,.986,10,6.15,3.59));
wall(2078,17,.563,glass(.026,.387,2,3.45),glass(.737,.975,1,3.45),glass(.026,.975,4,6.15,3.59));
wall(2078,18,null,glass(.093,.907,1,3.45),glass(.093,.907,1,6.15,3.59));
wall(2078,1,.604, windows(.656,.718,2,1.03,2.82),windows(.741,.794,2,1.03,2.82),
  windows(.929,.963,1,1.03,2.82),windows(.734,.82,3,5.61,6.75));
wall(2078,14,.118,glass(.263,.355,3),glass(.48,.602,4),glass(.725,.853,4));
wall(3051,0,.37);
wall(3051,3,.392,glass(.266,.376,4,3.77),glass(.408,.997,21,3.77));
wall(3051,4,.58, glass(.004,.124,3,3.77),glass(.233,.555,7,3.77),glass(.605,.996,9,3.77));
wall(3051,5,.207,glass(.101,.196,5,3.77),glass(.218,.298,4,3.77),glass(.401,.829,23,3.77));
wall(3051,7,.755,...[.134,.212,.254,.306,.523,.662].map(u=>windows(u-.005,u+.005,1,.97,2.88,.28)));
wall(3051,9,null,gate(.137,.268,3.52));
wall(3051,13,.09,windows(.791,.834,1,1.23,2.56));
wall(3051,14,.373,windows(.155,.222,1,.96,2.71),windows(.617,.69,1,.96,2.71),windows(.851,.907,1,.96,2.71));
wall(3051,15,.799,windows(.685,.72,1,1.13,2.47));
wall(3208,1,.514);
wall(3208,2,.633,glass(.004,.061,2,3.96),windows(.349,.391,1,1.16,2.39));
wall(4057,0,.39,glass(.292,.337,1,3.37),glass(.443,.484,1,3.37));
wall(4057,9,null,glass(.181,.829,9,3.91,.96));
wall(4076,1,.097,windows(.137,.157,1,1.01,2.44),windows(.332,.348,1,1.01,2.44),windows(.724,.747,1,1.01,2.44));
wall(4076,2,.187);
wall(4076,3,.213,glass(.003,.192,7,3.6),glass(.229,.792,22,3.6),glass(.823,.994,6,3.6));
wall(4077,1,.29,windows(.05,.088,2,1.22,2.39),windows(.111,.148,2,1.22,2.39));
wall(4077,2,.631,glass(.29,.572,3,3.12),glass(.693,.973,3,3.12));
wall(4077,7,.213,windows(.835,.893,3,.88,2.09));
wall(4077,8,.405,gate(.14,.269,2.4),gate(.585,.715,2.4));
wall(4077,26,.305,gate(.115,.211,2.49),gate(.414,.509,2.49),gate(.592,.668,2.49),gate(.742,.829,2.49));
wall(4223,0,.414,glass(.007,.393,11,3.74),glass(.435,.605,5,3.74),glass(.618,.983,10,3.74));
wall(4223,2,.36,windows(.48,.59,4,1.13,2.26,.72));
wall(4223,5,.389,glass(.152,.374,8,3.74),glass(.405,.79,15,3.74),glass(.897,.987,3,3.74));

// Neither of these two has a facade image. Model just an entrance by
// the parking area and the pharmacy/locker POIs on the Kaufland side.
// Do not count either building as photographically confirmed.
const inferred = new Set([2000,3056]);
wall(2000,1,.241,glass(.097,.226,5,3.46),glass(.256,.307,2,3.46));
wall(3056,0,.512,glass(.229,.438,2,3.18),glass(.586,.807,2,3.18));

export function retailFront(b,edge) {
  return !inferred.has(b.i) && !!plans.get(key(b.i,edge))?.rows.some(row=>row.kind==='shop');
}

export function retailDoor(b,edge) {
  const door=plans.get(key(b.i,edge))?.door;
  if (door==null) return null;
  const [x,z]=b.p[edge], [u,v]=b.p[(edge+1)%b.p.length];
  return door*Math.hypot(u-x,v-z);
}

export function retailLayout(b,edge,L,groundAt) {
  const plan=plans.get(key(b.i,edge));
  if (!plan) return halls.has(b.i)?[]:null;
  const source=inferred.has(b.i)?'model':'survey';
  const cells=[];
  for (const {a,b:end,count,sill,top,kind,gap} of plan.rows) {
    const step=(end-a)*L/count;
    for (let j=0;j<count;j++) {
      const l=Math.max(.165,L*a+j*step+(j?gap*.5:0));
      const r=Math.min(L-.165,L*a+(j+1)*step-(j+1<count?gap*.5:0));
      const bottom=Math.max(sill,groundAt(l)+.13,groundAt(r)+.13);
      const t=Math.min(b.h-.27,top);
      if (r-l<.34 || t-bottom<.4) continue;
      cells.push({kind,l,r,b:bottom,t,source});
    }
  }
  return cells;
}

// Linear tint for opaque cladding. Keep surveyed colours on all other faces.
export function retailPaint(b,edge) {
  if (b.i===2000) return [.686,.701,.724];
  if (b.i===2075 && [3,4,5].includes(edge)) return [.57,.04,.027];
  return null;
}

// [left, right, underside, projection] along the same edge as the glazing.
const canopies={
  '2000_1':[.068,.43,3.86,2.44],
  '2075_3':[.346,.553,3.9,1.31],
  '2385_2':[.258,.495,3.04,1.17],
  '3051_3':[.253,1,4.13,2.09], '3051_4':[0,1,4.13,2.09], '3051_5':[0,1,4.13,2.09],
  '3051_9':[0,.365,3.88,1.72], '3051_14':[.031,.561,3.33,1.66],
  '3056_0':[.185,.851,3.53,1.33],
  '4076_3':[0,1,4.05,1.94], '4077_2':[.276,1,3.49,1.38],
  '4223_0':[0,1,4.13,1.98], '4223_5':[0,1,4.13,1.98],
  '4228_0':[0,.846,3.74,1.28], '4231_7':[0,1,3.9,1.75],
};

export function retailTrim(builder,b,edge,origin,tangent,n,L,base) {
  const canopy=canopies[key(b.i,edge)];
  if (!canopy && b.i!==2000 && b.i!==3056) return;
  const [tx,tz]=tangent;
  const at=(u,h,d)=>[origin[0]+tx*u+n[0]*d,base+h,origin[1]+tz*u+n[2]*d];
  function slab(l,r,low,high,depth,rgb) {
    const p=at(l,low,0), q=at(r,low,0), s=at(r,high,0), t=at(l,high,0);
    const a=at(l,low,depth), c=at(r,low,depth), d=at(r,high,depth), e=at(l,high,depth);
    const face=(A,B,C,D,normal)=>builder.addQuad(rgb?'plasterClean':'anthraciteMetal',
      A,B,C,D,[0,0],[1,0],[1,1],[0,1],normal,rgb);
    face(a,c,d,e,n);
    face(p,q,c,a,[0,-1,0]);
    face(t,s,d,e,[0,1,0]);
    face(p,a,e,t,[-tx,0,-tz]);
    face(q,c,d,s,[tx,0,tz]);
  }
  if ((b.i===2000||b.i===3056) && b.h>4.8) {
    // Limit brand colour to a shallow fascia. The service elevations are
    // panelised rather than another row of displays and upstairs dwellings.
    const red=b.i===2000?[.64,.019,.018]:null;
    slab(0,L,b.h-.88,b.h-.31,.093,red);
    const panels=Math.round(L/4.4);
    for(let i=1;i<panels;i++){
      const u=i*L/panels;
      const start=canopy && u>=canopy[0]*L && u<=canopy[1]*L ? canopy[2]+.32:.38;
      if (start<b.h-.9) slab(u-.014,u+.014,start,b.h-.9,.015,[.34,.36,.38]);
    }
  }
  if (canopy && b.h>canopy[2]+.48) {
    const [a,z,h,depth]=canopy;
    slab(a*L,z*L,h,h+.24,depth);
    slab(a*L,z*L,h+.24,h+.31,depth+.045,[.65,.67,.68]);
  }
}
