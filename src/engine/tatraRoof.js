import earcut from 'earcut';
import {Color} from 'three';

// Hlavné námestie 27/7. Planes measured in registered airborne/centre.bin.gz.
// Local u runs along the long street wall, v across the wings. Each triplet
// [a,b,c] describes h = a*u+b*v+c above the original street datum in metres.
// Intersect the slopes of each wing, then take the upper envelope of wings.
// The narrow court has its own lower cover. The street cornices stay intact.
const eave=10.51, ridge=19.75;
const wings=[
  // Low longitudinal crest in the recessed court, flat link to the west.
  [[0,.89,10.18],[0,-.87,10.04]],
  [[0,-.01,10.9],[-8,0,-35.1]],
  // Lower north wing, with a higher short ridge where it meets the link.
  [[.009,.698,16.596],[-.006,-.868,6.267]],
  [[0,.76,17.74],[0,-.88,6.67],[-4,0,20.45],[4,0,32.4]],
  // South wing, ending in a hip against the eastern return.
  [[-.004,.703,9.81],[-.008,-.682,19.505],[-.82,0,26.26],[0,6,-6.5]],
  // Eastern return. The ridge turns relative to the cadastral outline.
  [[.929,-.088,-5.386],[-.917,.029,35.625],[.016,-.989,20.856]],
  // Main roof, the lower continuation at its north end, and cross-gable.
  [[.846,-.054,36.55],[-.881,.024,2.544],[0,-1.435,28.16],[0,1.36,27.68],[0,0,ridge]],
  [[.615,-.04,30.12],[-.50,0,6.99],[0,-1.44,6.18],[0,0,16.91]],
  [[1.296,-.062,49.074],[0,1.32,19.74],[0,-1.3,19.68],[-.89,0,2.56]],
  // The pediment carries a shallower cap at the street end. At u=-28 m
  // central returns reach 14.7 m, falling to 13.7 m three metres across.
  [[0,.35,14.68],[0,-.35,14.68],[-2,0,-38.7]],
  // Keep the rear edge above the top of the original wall, including the
  // slight overhang. Do not lift the lower slopes inside the court.
  [[0,0,eave],[0,-3,-21]],
  [[0,0,eave],[4,0,-96]],
  [[0,0,eave],[0,4,-32]],
];

const span=Math.hypot(44.5,34.3),ux=44.5/span,uz=-34.3/span;
const local=([x,z])=>[(x+229.279)*ux+(z+104.519)*uz,(z+104.519)*ux-(x+229.279)*uz];
const map=([u,v],y)=>[u*ux-v*uz-229.279,y,u*uz+v*ux-104.519];
const at=([a,b,c],[u,v])=>a*u+b*v+c;

// Cut a convex polygon by the intersection of two inclined surfaces.
function split(poly,above,below){
  const pos=[],neg=[];
  if(!poly.length)return [pos,neg];
  let p=poly.at(-1),d=at(above,p)-at(below,p);
  for(const q of poly) {
    const f=at(above,q)-at(below,q);
    if((d>0 && f<0)||(f>0 && d<0)) {
      const t=d/(d-f);
      const joint=[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];
      pos.push(joint);neg.push(joint);
    }
    (f>=0?pos:neg).push(q);
    p=q;d=f;
  }
  return [pos,neg];
}

function envelope(outer){
  const indices=earcut(outer.flat());
  let cells=[];
  for(let i=0;i<indices.length;i+=3)
    cells.push([indices.slice(i,i+3).map(j=>outer[j]),[0,0,8.52]]);
  for(const wing of wings){
    const next=[];
    for(const [poly,roof] of cells){
      // A section wholly below the existing sheet cannot change it.
      if(wing.some(f=>poly.every(p=>at(f,p)<=at(roof,p)))) {
        next.push([poly,roof]);
        continue;
      }
      let area=poly;
      for(const f of wing){
        const [inside,outside]=split(area,f,roof);
        if(outside.length>=3)next.push([outside,roof]);
        area=inside;
        if(area.length<3)break;
      }
      if(area.length<3)continue;
      for(const f of wing){
        let face=area;
        for(const g of wing)if(g!==f && face.length>=3)face=split(face,g,f)[0];
        if(face.length>=3)next.push([face,f]);
      }
    }
    cells=next;
  }
  return cells;
}

export function prepareTatraRoof(models){
  const b=models.find(m=>m.i===2178);
  if(!b?.square)return;
  b.rise=ridge-eave;
  b.surveyRidge=b.h+b.rise;
}

// pitchTriangle anchors shingle rows to an exactly level edge. Intersect
// the longest vertical span at the middle corner's height so every face
// has a level edge, even where differently inclined roofs form a valley.
function shingles(a,b,c,emit){
  if(a[1]===b[1] || b[1]===c[1] || c[1]===a[1])return emit(a,b,c);
  const [lo,mid,hi]=[a,b,c].sort((p,q)=>p[1]-q[1]);
  const t=(mid[1]-lo[1])/(hi[1]-lo[1]);
  const split=[lo[0]+t*(hi[0]-lo[0]),mid[1],lo[2]+t*(hi[2]-lo[2])];
  if(t>1e-8)emit(mid,split,lo);
  if(t<1-1e-8)emit(split,mid,hi);
}

export function renderTatraRoof(b,builder,yTop,pitchTriangle){
  if(b.i!==2178 || !b.square || b.rf?.e?.length!==13)return false;
  const outer=b.rf.e.map(local);
  const base=yTop-eave;
  const cuts=outer.map(()=>[]);
  for(const [poly,plane] of envelope(outer)){
    const vertices=poly.map(p=>map(p,base+at(plane,p)));
    for(let i=2;i<vertices.length;i++){
      const [a,c,d]=[vertices[0],vertices[i-1],vertices[i]];
      if(Math.abs((c[0]-a[0])*(d[2]-a[2])-(c[2]-a[2])*(d[0]-a[0]))>1e-8)
        shingles(a,c,d,pitchTriangle);
    }
    // A fitted eave can stand above the existing overhang. Close this
    // gap only at the rim, preserving all surveyed opening locations.
    for(const [j,[u,v]] of outer.entries()){
      const [a,c]=outer[(j+1)%outer.length],len=Math.hypot(a-u,c-v);
      const tx=(a-u)/len,tz=(c-v)/len;
      for(const [k,[x,z]] of poly.entries()){
        const t=(x-u)*tx+(z-v)*tz;
        if(t>=-1e-6 && t<=len+1e-6 && Math.abs((x-u)*tz-(z-v)*tx)<1e-6)
          cuts[j].push([t,vertices[k]]);
      }
    }
  }
  const tint=new Color(b.square.color||b.x).toArray();
  for(const [j,list] of cuts.entries()){
    // Close at the masonry plane, not the overhang. In particular, keep
    // the original pediment on 2178_2 visible ahead of the raised wall.
    const [x,z]=b.p[j],[a,c]=b.p[(j+1)%b.p.length];
    const [u,v]=outer[j],[s,t]=outer[(j+1)%outer.length];
    const span=Math.hypot(s-u,t-v);
    const wall=(d,y)=>[x+(a-x)*d/span,y,z+(c-z)*d/span];
    list.sort(([a],[c])=>a-c);
    for(let k=1;k<list.length;k++){
      const [l,p]=list[k-1],[r,q]=list[k];
      if(r-l<1e-6 || Math.max(p[1],q[1])<=yTop+1e-6)continue;
      const n=[(p[2]-q[2])/(r-l),0,(q[0]-p[0])/(r-l)];
      const left=wall(l,p[1]),right=wall(r,q[1]);
      builder.addQuad('plasterClean',wall(l,yTop),wall(r,yTop),right,left,
        [l/4,0],[r/4,0],[r/4,(q[1]-yTop)/4],[l/4,(p[1]-yTop)/4],n,tint);
      builder.addQuad('roofSoffit',left,right,q,p,
        [l/4,0],[r/4,0],[r/4,.1],[l/4,.1],[0,-1,0]);
    }
  }
  return true;
}
