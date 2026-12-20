import {plot2758,court2758} from './kupelna2758.js';
import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {renderHouseSection} from './houseSections.js';

// Street-side XGRIDS frames, checked against the coloured SRF1 returns.
// Y is relative to yg+.14. The camera height comes from the pose at the
// exposure, not a nominal eye height. No frame is used as a wall texture.
// Unseen rear pitches are estimates constrained to the source polygon.
export const streetSurvey55={
  2675:{edge:3,ends:[275.1,644.9,270,653.2],n:12,old:3.31,h:3.31,colour:'c9814d',
    frame:'1776946358.262309',points:2370,windows:[[1.99,1.84,3.75,3.26],[6.29,1.84,8.05,3.26]]},
  2758:{edge:1,ends:[176.9,458.8,172,467.7],n:8,old:4.9,h:4.9,colour:'d3a39c',
    frame:'1776946750.218366',points:2537,windows:[[2.2,1.52,3.86,2.76],[6.52,1.52,8.18,2.76]],
    attic:[[2.92,4.56,4.4,5.82],[6.02,4.56,7.5,5.82]]},
  2136:{edge:2,ends:[118.5,447,111.4,460],n:8,old:5.72,h:4.52,colour:'aaa29b',
    // Leaves hide the left sill here. The other position on the same
    // run gives both outer triplets and the centre opening.
    frame:'1776946943.298196',points:1417,windows:[[1.93,1.94,3.75,3.61],[6.86,1.94,7.81,3.61],[10.82,1.94,12.64,3.61]]},
  2071:{edge:2,ends:[194.1,746.4,191.2,742.8],n:6,old:5.88,h:2.96,colour:'c1b6bb',
    // The lower edge is behind a gate. The threshold follows terrain.
    frame:'1776946331.379043',points:729,gate:[1.08,3.91,2.54]},
  2145:{edge:5,ends:[198.7,294.3,202.3,297],n:6,old:7.48,h:3.28,colour:'e1bb73',
    frame:'1776946896.527303',points:409,gate:[1.24,3.62,2.92],door:[.13,.97,2.94]}
};

function profile(b,s){
  const v=b.p.map(([x,z])=>[x,z,s.h]),t=[];
  const on=(i,f,y)=>{
    const [x,z]=b.p[i],[u,w]=b.p[(i+1)%b.p.length];
    v.push([x+(u-x)*f,z+(w-z)*f,y]);
  };
  const inwards=(u,d,y)=>{
    const [x,z,a,c]=s.ends,L=Math.hypot(a-x,c-z),tx=(a-x)/L,tz=(c-z)/L;
    v.push([x+u*tx+d*tz,z+u*tz-d*tx,y]);
  };
  const fan=(k,...ring)=>{for(let j=1;j<ring.length;j++)t.push([k,ring[j-1],ring[j]]);};
  switch(b.i){
    case 2675:
      // The older 3.31 m rectangular section ends at the window heads.
      // Keep that reference. The extended plaster and gutter end at 3.84.
      v.forEach(p=>p[2]=3.84);
      inwards(4.66,4.45,7.66); // 12
      fan(12,0,1,2,3,4,5,6,0);
      inwards(6.56,13.58,5.46); // 13
      t.push([0,6,7],[0,7,11],[11,7,13],[13,7,8],[13,8,9],[13,9,10],[13,10,11]);
      break;
    case 2758:
      // Truncated street gable. Two arrises are needed for the short hip.
      on(1,.274,7.14);on(1,.723,7.14);
      if(plot2758(b)){
        // The two long SRF1 slopes meet 26 cm higher than the older
        // profile, continuing over the recessed loggia at the back.
        inwards(5.11,1.91,8.44);inwards(5.13,9.14,8.44);
        on(7,.394,7.27);
        v[4][2]=v[5][2]=6.83;
        v[6][2]=v[7][2]=7.27;
        fan(10,8,9,2,11,0,1,8);
        t.push([11,2,3],[11,3,4],[11,4,7],[11,7,12],[11,12,0],[4,5,6],[4,6,7]);
        break;
      }
      inwards(5.11,1.91,8.18);inwards(5.13,9.14,8.18);
      fan(10,8,9,2,11,0,1,8);
      t.push([11,2,3],[11,3,4],[11,4,7],[11,7,0],[4,5,6],[4,6,7]);
      v[4][2]=v[7][2]=5.27;
      break;
    case 2136:
      inwards(3.96,4.23,7.32);inwards(10.24,4.23,7.32);
      fan(8,0,1,2,9,7,0);
      fan(9,2,3,4,5,6,7);
      break;
    case 2071:
      on(2,.462,4.28);on(2,.77,4.28);
      on(0,.52,4.62);inwards(2.78,1.02,4.67);
      fan(9,8,1,2,6,7,3,4,8);
      t.push([8,4,5],[8,5,0]);
      break;
    case 2145:
      // A grey cross-ridge at ~5.5 m depth, below the adjoining houses.
      // Discard the blue sky returns along the aerial wire at 10 m.
      on(0,.381,4.59);on(4,.507,4.59);
      v[3][2]=v[4][2]=3.87;
      t.push([5,0,6],[5,6,7],[7,6,3],[7,3,4],[3,6,1],[3,1,2]);
  }
  return {v,t,h:s.h,crest:Math.max(...v.map(p=>p[2]))};
}

function matches(b,s){
  if(!s||b.c!==(b.i===2145?'industrial':'house')||b.zbgis||b.square||b.west||b.ho?.length||
     b.p?.length!==s.n||(b.f?.[s.edge]&1))return false;
  return [...b.p[s.edge],...b.p[(s.edge+1)%s.n]].every((v,k)=>Math.abs(v-s.ends[k])<.001);
}

export function prepareStreetSurvey55(models){
  for(const b of models){
    const s=streetSurvey55[b.i];
    if(!matches(b,s))continue;
    if(b.streetSurvey55){
      // A repeated useMeasuredHeights pass can reapply the historical
      // ridge survey. Keep a user-edited roof or wall height untouched.
      if(b.h===s.h && b.rf?.m==='hip' && b.sectionEave===s.h){
        b.surveyRidge=b.streetSurvey55.roof.crest;
        b.rise=b.surveyRidge-b.h;
      }
      continue;
    }
    // On Mládeže 19 the measured roof and the side wall from the second
    // panorama supplement the original street windows. Share one mesh.
    const measured=b.i===2675 && b.sectionEave===s.h && b.roof46?.h===s.h &&
      b.surveyRidge===b.roof46.crest && b.rf?.m==='hip';
    if((!measured && (b.sectionEave||b.roof46)) || b.airborneRoof || Math.abs(b.h-s.old)>.005)continue;
    const roof=measured?b.roof46:profile(b,s);
    b.streetSurvey55={frame:s.frame,points:s.points,roof,previous:{h:b.h,rf:b.rf,rise:b.rise,surveyRidge:b.surveyRidge}};
    if(b.h!==s.h){
      b.h=s.h;
      b.estimate={source:'scan',h:s.h};
      b.calibrated=false;
    }
    b.sectionEave=b.h;
    b.surveyRidge=roof.crest;
    b.rise=roof.crest-b.h;
    b.rf={m:'hip',e:b.p};
    if(s.gate)b.r='roofSlate';
  }
}

const paint=hex=>new Color('#'+hex).toArray();
const pale=paint('edece7'),oak=paint('52372a'),sand=paint('d9aa67'),iron=paint('534b48');
const shadow=paint('292428'),stone=paint('8f8177'),rose=paint('a46d61');

function windowFrame(f,[l,b,r,t],id,upper=false,centre=false){
  const {box,face}=f,brown=id===2675,frame=brown?oak:pale,w=id===2758?.18:brown?.13:.052;
  const edge=brown?sand:pale,d=upper?.08:.012;
  for(const u of [l-w,r])box(u,u+w,b-.03,t+.01,-.02,d+.041,edge);
  box(l-w,r+w,t,t+w,-.02,d+.042,edge);
  box(l-w-.02,r+w+.02,b-.057,b,-.02,d+.136,frame);
  // Upper openings stand on the automatically closed gable. Lower ones
  // have true inset reveals and a separate glass plane.
  const z=upper?.025:-.105;
  box(l,r,b,t,z-.015,z,frame);
  face(l+.051,r-.051,b+.054,t-.051,z+.004,undefined,'winGlassModern');
  const divisions=id===2136&&!centre?3:2;
  for(let j=1;j<divisions;j++){
    const u=l+(r-l)*j/divisions;
    box(u-.036,u+.036,b+.02,t-.02,z+.002,z+.048,frame);
  }
  if(id===2136){
    if(!centre)box(l,r,t-.53,t-.46,z+.003,z+.051,frame);
    const y=centre?t-.95:t-.44;
    for(let i=y;i<t-.055;i+=.062)face(l+.062,r-.062,i,Math.min(i+.055,t-.052),z+.056,iron);
  }
}

function pediment(f){
  const {box,face,p,n,builder}=f;
  const tri=(a,b,c,d,colour)=>builder.addTri('plasterClean',p(...a,d),p(...b,d),p(...c,d),
    [0,0],[1,0],[.5,1],n,colour);
  const c=paint('b1a69f');
  // The return meets the hip ~1.5 m behind the facade. Close both
  // slopes back to the main roof so the cap also reads from the side.
  box(5.38,9.3,4.48,5.48,-1.57,.16,c);
  for(const [a,y,b,h] of [[5.86,5.47,7.35,6.78],[7.35,6.78,8.84,5.47]]){
    const len=Math.hypot(b-a,h-y),slope=(y-h)/len;
    builder.addQuad('plasterClean',p(a,y,.155),p(b,h,.155),p(b,h,-3.56),p(a,y,-3.56),
      [0,0],[1,0],[1,2],[0,2],[f.a*slope,(b-a)/len,f.c*slope],iron);
  }
  tri([5.86,5.47],[8.84,5.47],[7.35,6.78],.155,c);
  tri([6.83,5.08],[7.86,5.08],[7.35,5.62],.178,shadow);
  box(6.79,7.9,5.02,5.08,.16,.227,iron);
  for(const [a,b] of [[5.28,6.01],[8.7,9.4]]){
    box(a,b,5.42,5.51,.157,.246,iron);
    box(a,b,4.38,4.48,.15,.25,stone);
  }
  for(const [x,y,a,b] of [[5.9,5.44,7.35,6.74],[7.35,6.74,8.8,5.44]]){
    builder.addQuad('plasterClean',p(x,y,.19),p(a,b,.19),p(a,b+.097,.19),p(x,y+.097,.19),
      [0,0],[1,0],[1,1],[0,1],n,iron);
  }
  for(const u of [5.26,9.35])box(u,u+.06,.23,4.49,.008,.153,iron);
  face(9.49,9.93,.53,1.25,.007,shadow);
}

function gateway(f,s){
  const {box,face}=f,[l,r,t]=s.gate;
  if(!s.door){
    // Dark vehicle opening and a separate loft hatch. No modelled
    // passage through the building and no invented glazing.
    face(l,r,-.12,t,-.16,shadow);
    box(2.36,3.33,2.86,4.16,.009,.038,shadow);
    return;
  }
  const [a,b,h]=s.door;
  face(a,b,-.13,h,-.14,pale);
  face(a+.075,b-.075,h-.59,h-.096,-.128,undefined,'winGlassModern');
  for(const x of [a+.19,b-.31])for(const y of [.98,1.64])
    face(x,x+.124,y,y+(y>1.5?.24:.42),-.126,undefined,'winGlassModern');
  face(l,r,-.13,t,-.14,pale);
  for(let y=.32;y<t-.71;y+=.37)face(l,r,y,y+.019,-.129,stone);
  for(let j=0;j<3;j++){
    const x=l+(r-l)*(j+.5)/3;
    face(x-.223,x+.223,t-.46,t-.162,-.127,undefined,'winGlassModern');
  }
}

export function renderStreetFace55(b,i,builder,base,walls){
  if(b.i===2758&&court2758(b,i,builder,base,walls))return true;
  const s=streetSurvey55[b.i];
  if(!b.streetSurvey55||!matches(b,s)||b.h!==s.h||(!s.gate&&i!==s.edge))return false;
  const f=localFacade47(b,i,builder,base),{face,box,L,side,slab}=f;
  const col=paint(s.colour),plinth=b.i===2145?.64:b.i===2675?1.12:b.i===2136?.97:.32;
  const holes=i!==s.edge?[]:s.windows??[s.door,s.gate].filter(Boolean).map(([l,r,t])=>[l,-.15,r,t]);
  if(walls)walls[i]={tint:col,exposed:!(b.f?.[i]&1),street:false};
  // Subdivide exactly at the jambs. No paper-thin overlay, no secondary
  // procedural door or glass left behind the opening.
  const fill=(l,r,bottom,top)=>{
    if(r-l<.001||top-bottom<.001)return;
    if(bottom<plinth)face(l,r,bottom,Math.min(top,plinth),0,b.i===2145?rose:stone);
    if(top>plinth)face(l,r,Math.max(bottom,plinth),top,0,col);
  };
  let x=0;
  for(const q of holes){
    const [l,y,r,t]=q;
    fill(x,l,-3,b.h);fill(l,r,-3,y);fill(l,r,t,b.h);
    const d=s.gate?-.16:-.12;
    side(l,y,t,d,0,1,stone);side(r,y,t,d,0,-1,stone);
    slab(l,r,t,d,0,[0,-1,0],stone);
    slab(l,r,y,d,0,[0,1,0],stone);
    if(!s.gate)windowFrame(f,q,b.i,false,l===6.86);
    x=r;
  }
  fill(x,L,-3,b.h);
  if(i!==s.edge)return true;
  if(s.gate)gateway(f,s);
  if(s.attic)for(const q of s.attic)windowFrame(f,q,b.i,true);
  if(b.i===2136)pediment(f);
  if(b.i===2675)for(const x of [.09,L-.16])box(x,x+.062,.05,3.81,.004,.111,oak);
  return true;
}

export function renderStreetRoof55(b,yTop,builder,key,rgb,walls,ironPool){
  if(!b.streetSurvey55||!matches(b,streetSurvey55[b.i])||!b.sectionEave||b.rf?.m!=='hip')return false;
  return renderHouseSection({...b,c:'house',roof46:b.streetSurvey55.roof},yTop,builder,key,rgb,walls,ironPool);
}
