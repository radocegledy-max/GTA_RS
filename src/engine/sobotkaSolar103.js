// Sobôtka. Pixel traces on the GKÚ/NLC Ortofoto_hres exports, 12 px/m.
// Each anchor ties a visible roof corner to a ZBGIS BU vertex. On oblique
// roofs with displaced eaves use three ties instead of translating a wall.
// A trace is origin, two edge vectors, column and row counts, then the
// visible gaps in px. These are dark patches, not an electrical inventory.
// No tilt, mounting hardware or previously unseen walls are inferred.
const sites={
  6117:{tile:[-2494,-516,744],ties:[[334,470,1]],traces:[
    [364,577,59,2,-4,96,3,5,3,8]
  ]},
  6267:{tile:[-2574,-585,816],ties:[[716,509,8]],traces:[
    [530,359,76,-19,9,33,3,2,3,7],
    [564,393,50,-13,3,12,2,1,3,0],
    [631,418,49,-13,3,13,2,1,3,0],
    [614,444,73,-18,18,75,3,4,3,7]
  ],half:'u'},
  6279:{tile:[-2574,-585,816],ties:[[108,370,2]],traces:[
    [226,484,78,-21,3,13,3,1,4,0]
  ],kind:'dark'},
  6313:{tile:[-2433,-252,432],ties:[[272,156,0],[356,222,9],[179,270,7]],traces:[
    [275,177,59,49,-50,63,3,6,2,2]
  ],half:'u'},
  6317:{tile:[-2494,-516,744],ties:[[281,321,7]],traces:[
    [347,228,118,10,0,2,1,1,0,0],
    [345,242,119,11,0,2,1,1,0,0],
    [343,253,120,12,0,2,1,1,0,0],
    [343,269,118,11,0,2,1,1,0,0],
    [333,252,9,1,-1,17,1,1,0,0],
    [446,210,10,1,-2,18,1,1,0,0]
  ],kind:'light'},
  6372:{tile:[-2244,-341,480],ties:[[225,106,11]],traces:[
    [211,134,40,0,1,27,2,2,2,2]
  ]},
  6377:{tile:[-2542,-337,480],ties:[[161,140,3],[267,82,2],[221,301,6]],traces:[
    [213,129,25,-3,21,150,2,6,1,2],
    [255,138,25,-3,17,125,2,5,1,2],
    [247,107,24,-3,2,25,2,1,1,1]
  ],half:'v'}
};

export function flatDetail103(b) {
  const site=sites[b.i];
  if(!site || !b.west?.startsWith('bu/') || b.c!=='house' || b.rf?.m!=='flat')return;
  const [x,z]=site.tile;
  if(site.ties.every(([u,v,i])=>b.p[i] &&
    Math.hypot(b.p[i][0]-x-u/12,b.p[i][1]-z-v/12)<3.15))return site;
}

function projection(site,pts){
  const [[x,z,i],a,b]=site.ties, [px,pz]=pts[i];
  if(!a)return (u,v)=>[px+(u-x)/12,pz+(v-z)/12];
  const [X,Z]=pts[a[2]],[L,R]=pts[b[2]];
  const ax=a[0]-x,az=a[1]-z,bx=b[0]-x,bz=b[1]-z,d=ax*bz-az*bx;
  return (u,v)=>{
    const s=((u-x)*bz-(v-z)*bx)/d,t=((v-z)*ax-(u-x)*az)/d;
    return [px+(X-px)*s+(L-px)*t,pz+(Z-pz)*s+(R-pz)*t];
  };
}

export function sobotkaSolar103(b,top,builder) {
  const site=flatDetail103(b);
  if(!site)return;
  const xyz=projection(site,b.p);
  for(const [x,z,ux,uz,vx,vz,n,m,g,h] of site.traces){
    const left=Math.hypot(ux,uz),depth=Math.hypot(vx,vz);
    const w=(left-(n-1)*g)/n,d=(depth-(m-1)*h)/m;
    const point=(u,v,y)=>{
      const [X,Z]=xyz(x+u*ux/left+v*vx/depth,z+u*uz/left+v*vz/depth);
      return [X,top+y,Z];
    };
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){
      const u=i*(w+g),v=j*(d+h);
      const quad=(s,t,W,D,y,rgb)=>builder.addQuad('plasterClean',
        point(u+s,v+t,y),point(u+s+W,v+t,y),point(u+s+W,v+t+D,y),point(u+s,v+t+D,y),
        [0,0],[W/96,0],[W/96,D/96],[0,D/96],[0,1,0],rgb,true);
      // The membrane is at +.08 and the parapet at +.42. All layers are
      // shallow relief below that rim, with the original BU height intact.
      if(site.kind==='light'){
        quad(0,0,w,d,.112,[.83,.88,.90]);
        continue;
      }
      quad(0,0,w,d,.112,[.37,.42,.46]);
      quad(.34,.34,w-.68,d-.68,.132,site.kind==='dark'?[.060,.064,.057]:[.024,.043,.082]);
      if(site.half==='u')quad(w/2-.16,.34,.32,d-.68,.143,[.14,.18,.22]);
      if(site.half==='v')quad(.34,d/2-.16,w-.68,.32,.143,[.14,.18,.22]);
    }
  }
}
