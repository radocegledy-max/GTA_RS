import albedo from '../data/roof-albedo.json' with {type:'json'};
import sections from '../data/house-sections48.json' with {type:'json'};

// Street-facing and courtyard wings measured separately in SRF1.
// Absolute plan coordinates are tied to the source polygon. Leave earlier
// bespoke meshes, calibrated wall levels and subsequent local edits intact.
export function prepareHouseSections48(models){
  for(const b of models){
    const s=sections[b.i];
    if(!s || b.roof46 || b.c!=='house' || b.zbgis || b.square || b.sectionEave || b.airborneRoof ||
       b.roofMesh44 || b.roofMesh45 || b.ringHeights || b.ho?.length ||
       !['hip','mansard'].includes(b.rf?.m) || b.p.length!==s.edges ||
       Math.abs(b.h-s.previous[0])>.01 ||
       !b.p.every(([x,z])=>s.v.some(([u,v])=>Math.hypot(u-x,v-z)<.00002)))continue;
    if(s.h!==b.h){
      b.h=s.h;
      b.calibrated=false;
      b.estimate={source:'scan',h:s.h};
    }
    b.sectionEave=s.h;
    if(b.i===1155||b.i===4332)b.r="roofFlatWhite";
    if(b.i===828)b.r="roofBitumen";
    if(fronts[b.i]){
      if(b.i===2946)b.r="roofBitumen";
      if(b.i===2147)b.r="roofFlatWhite";
      b.sectionWindows={...b.sectionWindows,...fronts[b.i]};
    }
    // Preserve the measured linear colour when switching roof materials.
    const f=b.roofFinish44;
    if(f && b.r!==f.key && albedo[f.key] && albedo[b.r])
      b.roofFinish44={...f,key:b.r,rgb:f.rgb.map((v,i)=>v*albedo[f.key][i]/albedo[b.r][i])};
    b.rf={m:'hip',e:b.p};
    b.surveyRidge=s.crest;
    b.rise=s.crest-s.h;
    b.roof46=s;
  }
}

// Distances in metres along the cadastral wall, in the same orientation as
// the atlas. Independent vertical levels from the full SRF1 returns. The
// previous image crops for 2946 stop below the upper row of windows.
const fronts={
  4332:{1:[8.86,[[3.54,3.96,5.15,4.45]],null,"photo+SRF1"]},
  2946:{
    6:[8.29,[[1.81,2.25,3.39,3.61],[1.49,5.75,3.86,7.23]],null,'photo+SRF1'],
    8:[8.29,[[1.91,2.25,3.91,3.58],[2.12,5.76,3.57,7.22]],null,'photo+SRF1'],
    10:[8.29,[[1.02,2.23,2.61,3.60],[.65,5.76,2.97,7.22]],null,'photo+SRF1'],
    11:[8.29,[],null,'SRF1'],
  },
  2147:{
    // North recess above the garage. Panoramas 1776946945.596765 and
    // 1776946947.295707 show the pair on both levels. The neighbouring
    // walls have no openings in their visible upper halves. No guess at
    // the concealed strip below the garage roof.
    0:[8.36,[],null,'pano+SRF1'],
    2:[8.36,[[.41,3.20,1.00,3.82],[1.53,3.20,2.1,3.82],
      [.41,6.22,1.00,6.84],[1.53,6.22,2.1,6.84]],null,'pano+SRF1'],
    4:[8.36,[],null,'pano+SRF1'],
    5:[8.36,[
      [1.01,.44,2.58,.94],[3.57,.44,5.21,.94],[7.02,.44,9.52,.94],
      [1.02,2.40,2.55,3.73],[3.70,2.40,5.15,3.73],[7.02,2.40,9.44,3.73],
      [1.07,5.47,2.55,6.83],[3.79,5.47,5.12,6.83],[6.06,4.49,10.36,7.17],
    ],null,'photo+SRF1'],
    6:[8.36,[
      [5.66,3.00,6.28,3.69],[6.65,3.00,7.18,3.69],
      [5.66,6.20,6.28,6.90],[6.65,6.20,7.18,6.90],
    ],null,'photo+SRF1'],
  },
};

const outline2147='[[112.1,485.5],[107.2,482.8],[107,483.2],[104.9,482],[105.2,481.6],[100.7,479.2],[95.3,488.9],[101.9,492.1],[101.7,492.5],[106.7,495.2],[109,490.9],[110,491.5],[111.2,489.4],[110.2,488.9]]';
const profiles2147=Object.fromEntries(Object.entries({...fronts[2147],8:[8.36,[],null,'SRF1',[101.7,492.5,106.7,495.2]]})
  .map(([i,v])=>[i,JSON.stringify(v)]));
// Keep the custom reveals off modified geometry and manually edited cells.
export function mlynskaWall2147(b,i){
  if(b.i!==2147||b.c!=='house'||b.zbgis||b.west||b.square||b.ho?.length||b.airborneRoof||
    b.h!==8.36||b.sectionEave!==8.36||b.rf?.m!=='hip'||b.roof46?.crest!==8.46||
    JSON.stringify(b.p)!==outline2147||(b.f?.[i]&1))return null;
  const wall=b.sectionWindows?.[i];
  return wall&&profiles2147[i]===JSON.stringify(wall)?wall[1]:null;
}

// Recessed loggia on Mlynská. At 4.5–5.4 m, facade returns are at d≈0.
// At 5.5–7.1 m the same 4.3 m opening reaches a back wall at d≈−0.95 m.
// Reuse pooled glazing and ironwork. Leave the housing collision hull intact.
export function renderHouseLoggia48(b,edge,cell,box,trim,glass,iron,panel){
  if(b.i!==2147 || edge!==5 || !b.roof46 || cell.l!==6.06 || cell.r!==10.36)return false;
  const w=cell.r-cell.l,h=cell.t-cell.b,u=(cell.l+cell.r)/2,y=(cell.t+cell.b)/2;
  const d=.95, curb=Math.min(.91,.34*h);
  box(trim,u,y,-d-.035,w,h,.07);
  for(const sign of [-1,1]){
    box(trim,u+sign*(w-.065)/2,y,-d/2,.065,h,d);
    box(trim,u,y+sign*(h-.066)/2,-d/2,w,.066,d);
    box(iron,u+sign*(w-.15)/2,cell.b+curb/2,-.07,.04,curb,.04);
  }
  box(glass,u,y+.09,-d+.03,w-.49,h-.55,.038);
  box(panel,u,cell.b+curb/2,-.087,w-.11,curb-.05,.06);
  box(iron,u,cell.b+curb,-.06,w-.1,.047,.061);
  box(iron,u,cell.b+.04,-.05,w-.1,.051,.07);
  return true;
}

// Okružná, house 1155. Only the raised volume carries this second floor.
// This wall starts above the shared eave datum. The 25 cm depth slices in
// SRF1 place the second recess at 1.45–3.37 m along edge 2, 5.4–6.7 m high.
export function houseUpper48(b,edge,from,to,base,top,builder,tint){
  if(b.i!==1155 || edge!==2 || !b.roof46 || from>1.41 || to<3.41 || top-base<3)return false;
  const [x,z]=b.p[edge],[xx,zz]=b.p[edge+1],length=Math.hypot(xx-x,zz-z);
  const tx=(xx-x)/length,tz=(zz-z)/length,n=[-tz,0,tx];
  const pt=(u,h,d=0)=>[x+tx*u-tz*d,base+h,z+tz*u+tx*d];
  const quad=(key,a,c,d,e,norm,col)=>builder.addQuad(key,a,c,d,e,[0,0],[1,0],[1,1],[0,1],norm,col);
  const rect=(l,r,s,h,d=0,k='plasterClean')=>quad(k,pt(l,s,d),pt(r,s,d),pt(r,h,d),pt(l,h,d),n,k==='plasterClean'?tint:undefined);
  const l=1.45,r=3.37,s=1.60,h=2.90;
  rect(from,l,0,top-base);
  rect(r,to,0,top-base);
  rect(l,r,0,s);
  rect(l,r,h,top-base);
  rect(l,r,s,h,-.18,'winGlassModern');
  for(const u of [l,r]){
    const sign=u===l?1:-1;
    quad('trimWhite',pt(u,s),pt(u,s,-.18),pt(u,h,-.18),pt(u,h),[tx*sign,0,tz*sign]);
    rect(u-.04,u+.04,s-.04,h+.04,.02,'trimWhite');
  }
  for(const y of [s,h]){
    quad('trimWhite',pt(l,y),pt(r,y),pt(r,y,-.18),pt(l,y,-.18),[0,y===s?1:-1,0]);
    rect(l,r,y-.04,y+.04,.02,'trimWhite');
  }
  return true;
}
