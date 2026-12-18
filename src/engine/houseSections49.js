import sections from '../data/house-sections49.json' with {type:'json'};

// Street-facing and courtyard wings measured separately in SRF1.
// Absolute plan coordinates are tied to the source polygon. Leave earlier
// bespoke meshes, calibrated wall levels and subsequent local edits intact.
export function prepareHouseSections49(models){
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
      b.estimate={source:"scan",h:s.h};
    }
    if(b.i===5348)b.r="roofTerra";
    if(fronts[b.i])b.sectionWindows={...b.sectionWindows,...fronts[b.i]};
    if(b.i===1698)b.r="roofBrownTile";
    if(b.i===1949)b.r="roofSlate";
    b.sectionEave=s.h;
    b.rf={m:'hip',e:b.p};
    b.surveyRidge=s.crest;
    b.rise=s.crest-s.h;
    b.roof46=s;
  }
}

// SRF1 frontage elevations in metres. The three windows of the lower row
// on Hatvaniho were already visible in the cropped photograph. The upper
// apertures are recesses in the full-height street section.
const fronts={
  5348:{3:[10.05,[
    [.79,.90,1.73,2.92],[3.08,.90,4,2.92],[5.25,.90,6.17,2.92],
    [1.93,5.51,3.98,7.15],[6.90,5.55,8.48,7.08],
  ],8.51,'photo+SRF1']},
  2653:{11:[3.90,[[1.54,1.68,3.08,3.16],[6.30,1.68,7.77,3.16]],null,'photo+SRF1']},
  1703:{0:[2.82,[[1.93,.79,3.83,2.08]],null,'photo+SRF1']},
};

// The upstairs openings in these two gables span several roof triangles.
// Cut every wall strip at the same measured sill and lintel; fit glass and
// trim only once on the strip containing the left edge of the opening.
const upstairs={
  1698:[6,3.97,6.03,3.62,4.90],
  4772:[7,1.01,2.92,5.85,7.12],
};
export function houseUpper49(b,j,l,r,base,pTop,qTop,builder,tint){
  const window=upstairs[b.i];
  if(!window || j!==window[0] || !b.roof46)return false;
  const [,left,right,bottom,top]=window;
  if(r<=left || l>=right)return false;
  const [x,z]=b.p[j],[a,c]=b.p[(j+1)%b.p.length],len=Math.hypot(a-x,c-z);
  const tx=(a-x)/len,tz=(c-z)/len,normal=[-tz,0,tx];
  const pt=(u,y,d=0)=>[x+tx*u-tz*d,y,z+tz*u+tx*d];
  const quad=(key,a,c,d,e,n,col)=>builder.addQuad(key,a,c,d,e,[0,0],[1,0],[1,1],[0,1],n,col);
  const high=u=>pTop+(qTop-pTop)*(u-l)/(r-l);
  const U=Math.max(l,left),V=Math.min(r,right),s=base+bottom-b.sectionEave,h=base+top-b.sectionEave;
  const fill=(a,c,y,f)=>{if(c-a>.000001)quad('plasterClean',pt(a,y),pt(c,y),pt(c,f(c)),pt(a,f(a)),normal,tint);};
  fill(l,U,base,high);
  fill(U,V,base,()=>s);
  fill(U,V,h,high);
  fill(V,r,base,high);
  if(l>left)return true;
  const face=(u,v,t,w,d,key)=>quad(key,pt(u,t,d),pt(v,t,d),pt(v,w,d),pt(u,w,d),normal);
  face(left,right,s,h,-.16,'winGlassModern');
  for(const u of [left,right]){
    const sign=u===left?1:-1;
    quad('trimWhite',pt(u,s),pt(u,s,-.16),pt(u,h,-.16),pt(u,h),[tx*sign,0,tz*sign]);
    face(u-.04,u+.04,s-.04,h+.04,.02,'trimWhite');
  }
  for(const y of [s,h]){
    quad('trimWhite',pt(left,y),pt(right,y),pt(right,y,-.16),pt(left,y,-.16),[0,y===s?1:-1,0]);
    face(left,right,y-.04,y+.04,.02,'trimWhite');
  }
  return true;
}
