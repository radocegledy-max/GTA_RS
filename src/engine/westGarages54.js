import west from '../data/sobotka.json' with {type:'json'};

// One roof plane per run on Západ, fitted on the isolated Západ 4
// checkpoint by scripts/west_garage_profiles54.py. The grade correction
// is shared by the entire run. The inner roof is absent or sparse on
// #6181, #6288, #6305, #6472 and #6326. Continue the observed run over
// these bays without representing it as an individual roof measurement.
// [IDs, X, Z, slope east, slope south, Y]. All distances are metres.
const runs=
[
  [[6163,6421,6457,6200,6108,6283,6399,6215],-1923.088,-177.368,0.060701,-0.063982,3.543],
  [[6124,6473,6365,6289,6094,6093,6282,6075,6148,6115,6180,6448,6247,6388,6401],-1927.44,-170.469,-0.050487,0.052361,3.9],
  [[6199,6220,6181,6288,6145,6305,6472,6326,6336,6407,6299,6230,6412,6294],-1936.624,-160.446,0.057757,-0.062529,4.151],
  [[6162,6259,6097,6334,6307,6138,6206,6261,6210,6298,6459,6379],-1941.24,-155.632,-0.062462,0.061073,4.108],
  [[6376,6443,6366,6315,6310,6168,6394,6347,6149,6123,6435,6231],-1949.087,-147.353,0.059827,-0.066893,4.089],
  [[6098,6522,6523,6526,6528,6529,6531,6530,6532,6533],-1966.808,-125.928,-0.080701,-0.045406,5.075],
  [[6515,6516,6517,6518,6519,6520,6521,6524,6525,6527],-1961.931,-119.97,0.084963,0.04768,4.835]
];

// [lower wall, upper wall] from registered SRF1. Checked against the
// unmasked part of 6098_0 and 6515_0/1 on the isolated Západ 4 scan.
// Leave the independent gate colours and all shared walls untouched.
const endPanels={
  6098:{0:['#7586a9','#7e8aab']},
  6515:{0:['#e0e4ed','#e9e8ec'],1:['#8b91b1','#9095b6']}
};

const inferred=new Set([6181,6288,6305,6472,6326]);
const plans=new Map(west.map(p=>[p.i,p]));
const roofs=new Map();
const vertices=new Map();
// Opposite roof runs meet at 13 vertices along the common back wall.
// Their independent fits differ by < 1 cm. Weld these across the crest
// even when only one garage is loaded into the renderer or the editor.
for(const [ids,x,z,dx,dz,y] of runs){
  for(const id of ids){
    const plan=plans.get(id);
    const corners=plan.p.map(([u,v])=>{
      const key=u+','+v;
      const level=y+(u-x)*dx+(v-z)*dz;
      const corner=vertices.get(key)??{sum:0,count:0};
      vertices.set(key,corner);
      corner.sum+=level;
      corner.count++;
      return corner;
    });
    roofs.set(id,corners);
  }
}

export function prepareWestGarages54(models){
  for(const b of models){
    const corners=roofs.get(b.i);
    if(!corners||!b.west||b.c!=='garage'||b.ho?.length||!Number.isFinite(b.yg))continue;
    const plan=plans.get(b.i);
    if(plan.garageEntry!==b.garageEntry||b.p.length!==corners.length||
      b.p.some(([u,v],k)=>u!==plan.p[k][0]||v!==plan.p[k][1]))continue;
    const levels=corners.map(v=>v.sum/v.count);
    const low=Math.min(...levels)-.08;
    b.h=low-b.yg-.14;
    b.rf={m:'shed'};
    b.garageSlope=levels.map(h=>h-low);
    b.rise=Math.max(...b.garageSlope);
    b.surveyRidge=b.h+b.rise;
    b.estimate={source:'scan',h:b.h};
    b.westGarage54=inferred.has(b.i)?'row':'section';
    if(endPanels[b.i]){
      b.sectionPaint={...b.sectionPaint};
      b.slopePaint={};
      for(const [edge,[wall,top]] of Object.entries(endPanels[b.i])){
        b.sectionPaint[edge]=wall;
        b.slopePaint[edge]=top;
      }
    }
    if(b.i===6124)b.sectionPaint={...b.sectionPaint,1:'#e0c7c8'};
  }
}
