// Two separate groups on Rožňavská, with measurements in metres above
// yg + 0.14. A projecting service bay is never part of a window run.
// [eave, ridge or 0 for flat, linear plaster RGB, accent RGB]
const survey = {
  3333: [14.71,0,    [.82,.75,.56],[.62,.17,.16]],
  3335: [14.88,0,    [.79,.79,.84],[.58,.038,.06]],
  3329: [14.94,16.8, [.66,.67,.67],[.13,.53,.30]],
  3332: [15.05,17.64,[.84,.77,.71],[.68,.17,.12]],
  3327: [17.12,20.43,[.76,.56,.39],[.38,.064,.06]],
  3325: [17.5,20.49, [.85,.76,.71],[.58,.29,.26]],
  3323: [16.54,0,    [.81,.55,.49],[.65,.25,.17]],
};

function run(L,positions,balconies=[],width=1.46) {
  return {windows:positions.map((t,j)=>[t*L,balconies.includes(j)?2.04:width]),balconies};
}

// The short ends of the 52 m plan have two columns on their eastern
// half (3332_8, 3335_10). See 3333_0, _5 and _9 for the western balconies.
function shortPlan(dx,dz,L) {
  if (Math.abs(dx)>Math.abs(dz)) return run(L,dx>0?[.51,.80]:[.20,.49],[],1.34);
  if (L>49) {
    // East side runs south to north. Double stacks flank each service bay.
    return run(L, Array.from({length:14},(_,j)=>(j+.5)/14),[1,5,8,12]);
  }
  if (L>18) return run(L,[.093,.255,.417,.583,.745,.907],[1,4]);
  return run(L,[.24,.53,.82],[1]);
}

// 3325_2 shows 17 axes on the southern face. The four stretches on the
// north side have 2/5/5/2 axes (3323_1, _5, _9 and 3327_13), with a
// separate unglazed end panel at either end (3327_2, _4 and 3325_3).
function longPlan(dx,dz,L) {
  if (Math.abs(dz)>Math.abs(dx)) return {windows:[]};
  if (L>54) return run(L,Array.from({length:17},(_,j)=>(j+1)/18),[0,4,6,10,12,16],1.38);
  if (L>14) return run(L,[.111,.305,.50,.695,.889],[],1.54);
  return run(L,[.317,.683],[],1.51);
}

export function prepareRoznavska(models) {
  for (const b of models) {
    const profile=survey[b.i];
    if (!profile) continue;
    const [h,ridge,paint,accent]=profile;
    const long=b.i===3323 || b.i===3325 || b.i===3327;
    // The highest points of 3327 follow both roof slopes, including the
    // short hip. On 3333 and 3335 they cluster at narrow aerials instead.
    b.c='cinziak';
    b.h=h;
    b.calibrated=false;
    b.estimate={h,source:'scan'};
    if (ridge) {
      b.rf={m:'hip',e:b.p};
      b.surveyRidge=ridge;
      b.rise=Math.round((ridge-h)*100)/100;
    } else {
      b.rf={m:'flat'};
      b.r='roofFlatWhite';
      delete b.rise;
      delete b.surveyRidge;
    }
    const edges={},tint={};
    const entrances=[];
    b.p.forEach(([x,z],i)=>{
      const [x2,z2]=b.p[(i+1)%b.p.length];
      const dx=x2-x,dz=z2-z,L=Math.hypot(dx,dz);
      if (L<5) {
        edges[i]={windows:[]};
        tint[i]=accent;
        return;
      }
      tint[i]=paint;
      edges[i]=long?longPlan(dx,dz,L):shortPlan(dx,dz,L);
      // Ground-level clearance beside the core, outside the balcony stacks.
      if (long ? dx < -14 && L<19 : dz>18 && L<25) {
        const windows=edges[i].windows;
        const slots=long && entrances.length ? [windows.length-2] : [0,windows.length-2];
        for (const j of slots) {
          const left=windows[j],right=windows[j+1];
          entrances.push({edge:i,x:(left[0]+left[1]/2+right[0]-right[1]/2)/2});
        }
      }
    });
    if(b.i===3333&&b.p.length===13){
      // 862/32–34, west side. Anchor the 3.60 m grid to the two
      // entrance positions, removing the local +0.8 m scan shift.
      // The middle pair on 3333_5 have three lights in every row.
      for(const [i,start,count] of [[0,3.33,3],[5,1.66,6],[9,1.89,3]]){
        const balconies=count===6?[1,4]:[1];
        const windows=Array.from({length:count},(_,j)=>
          [start+j*3.60,balconies.includes(j)?2.04:j===0||j===count-1?1.39:1.93]);
        edges[i]={windows,balconies,west862:true};
      }
    }
    // 3333 west and 3327 north have clearly separated ground-level
    // entrances on the projecting bays themselves. Only a doorway is
    // allowed there. Other entrances are estimated beside these bays.
    const doors={3333:[2,7],3327:[7,11,15]}[b.i];
    if (doors) {
      entrances.length=0;
      for (const edge of doors) {
        const [x,z]=b.p[edge],[u,v]=b.p[(edge+1)%b.p.length];
        entrances.push({edge,x:Math.hypot(u-x,v-z)/2,confirmed:true});
      }
    }
    b.series={family:long?'Rožňavská · 57 m':'Rožňavská · 52 m',
      floors:5,pitch:long?3.04:2.86,sill:long?2.36:.97,
      edges,tint,entrance:entrances[0],entrances,loggia:accent};
  }
}

// Local coordinates are (along, across, height) from the plan's minimum
// projected corner. For the 52 m plans +U is south, +V is west. For the
// 57 m plans +U is east, +V is south. The centre and top use SRF1 returns.
// Thin vertical returns are represented by aerials. Broad clusters get
// capped stacks. Their cross sections and metal caps are estimates.
const rooftop = {
  3333: {masts:[[14.94,5.63,21.67]],stacks:[[13,9.87,16.55],[17.04,9.84,15.75],
    [37.99,9.83,15.75],[42.76,9.85,16.23]]},
  3335: {masts:[[46.81,5.58,19.76]]},
  3332: {masts:[[48.24,5.66,19.31]],stacks:[[42,9.6,19.14]]},
  3323: {stacks:[[11.86,12.08,18.71],[30.89,3.8,18.23],[31,12,18.23],
    [46.89,3.93,18.23],[49.91,3.94,18.55],[50.12,12.09,18.23]]},
};

export function renderRoznavska(b,builder,base) {
  const hardware=rooftop[b.i];
  if (!hardware || !b.series) return;
  const [h]=survey[b.i];
  let ux=1,uz=0,length=0;
  b.p.forEach(([x,z],i)=>{
    const [x2,z2]=b.p[(i+1)%b.p.length];
    const d=Math.hypot(x2-x,z2-z);
    if (d<=length) return;
    const sign=b.i===3323 ? Math.sign(x2-x):Math.sign(z2-z);
    ux=sign*(x2-x)/d;
    uz=sign*(z2-z)/d;
    length=d;
  });
  const a=Math.min(...b.p.map(([x,z])=>x*ux+z*uz));
  const c=Math.min(...b.p.map(([x,z])=>z*ux-x*uz));
  const at=(u,v,y)=>[(u+a)*ux-(v+c)*uz,base+b.h+y-h,(u+a)*uz+(v+c)*ux];
  function prism(u,v,bottom,top,width,material) {
    const r=width/2;
    const quad=(p,q,s,t,normal)=>builder.addQuad(material,p,q,s,t,
      [0,0],[1,0],[1,1],[0,1],normal);
    const corners=y=>[at(u-r,v-r,y),at(u-r,v+r,y),at(u+r,v+r,y),at(u+r,v-r,y)];
    const low=corners(bottom),high=corners(top);
    const normals=[[-ux,0,-uz],[-uz,0,ux],[ux,0,uz],[uz,0,-ux]];
    for(let i=0;i<4;i++) {
      const j=(i+1)%4;
      quad(low[i],low[j],high[j],high[i],normals[i]);
    }
    quad(...high,[0,1,0]);
    quad(...low.reverse(),[0,-1,0]);
  }
  for(const [u,v,top] of hardware.stacks??[]) {
    prism(u,v,h-.02,top-.12,.62,'trimWhite');
    prism(u,v,top-.12,top,.76,'anthraciteMetal');
  }
  builder.antennaPass?.(true);
  for(const [u,v,top] of hardware.masts??[]) {
    const foot=b.rf.m==='hip'?b.surveyRidge-.32:h+.48;
    prism(u,v,h-.02,foot,.38,'anthraciteMetal');
    prism(u,v,foot,top,.086,'anthraciteMetal');
  }
  builder.antennaPass?.(false);
}
