import {Color} from 'three';
import sections from '../data/house-pitches66.json' with {type:'json'};
import {localFacade47} from './retail47.js';

const color=h=>new Color('#'+h).toArray();
const white=color('f1efdf'),shade=color('554840'),brown=color('694533');
const almond=color('ead8af'),peach=color('e6a680'),grey=color('928886');
const blue=color('323942'),brick=color('a86d55'),dark=color('422f29');
const painted=color('c28258'),red=color('a46451');

// The measured street position of each attic opening fixes the short
// front hip, which would otherwise be lost behind the standard eave.
// [edge, eave, left/right returns, left/right cut, rise, opening, paint]
const ends={
  // Dukelských hrdinov 949/9, frame 1776945978.098964
  2009:[3,4.54,5.08,10.22,6.45,8.85,5.85,[7.06,8.09,4.78,5.26],almond,white,3],
  // Dukelských hrdinov 972/30, frame 1776946000.185208
  2073:[2,4.27,6.08,11.67,7.88,9.98,6.37,[8.55,9.43,5.19,5.76],color('b37d76'),dark,1],
  // Frame 1776946045.057262. The adjacent wall in 1776946062.046695
  // is blank above the continuous grey plinth.
  2130:[1,4.13,.14,5.31,1.98,3.54,6.16,[2.10,3.27,5.18,5.68],peach,painted,2]
};
function fitted(b){
  if(b.c!=='house'||b.zbgis||b.airborneRoof||b.roof46||b.sectionEave)return;
  const s=sections[b.i];
  if(s&&b.h===s.wall&&b.surveyRidge===s.ridge&&b.rf?.e?.length===s.p.length&&
    b.p?.length===s.p.length&&s.p.every(([x,z],k)=>x===b.p[k][0]&&z===b.p[k][1]))return s;
}
function originalHip(b){
  return b.i===2073&&b.c==='house'&&!b.roof46&&!b.airborneRoof&&
    b.h===4.27&&b.surveyRidge===9.07&&b.p?.length===4&&
    b.p[2][0]===234.4&&b.p[2][1]===773&&b.sectionWindows?.[2]?.[0]===4.27;
}
function casing(f,l,r,y,t,col,depth=.073){
  f.box(l-.075,l,y-.04,t,.004,depth,col);
  f.box(r,r+.075,y-.04,t,.004,depth,col);
  f.box(l-.075,r+.075,t,t+.075,.004,depth,col);
  f.box(l-.086,r+.086,y-.065,y,.004,depth+.07,col);
}
function divisions(f,l,r,y,t,parts,col,depth=.065){
  for(const ratio of parts){
    const c=l+(r-l)*ratio;
    f.box(c-.035,c+.035,y+.01,t-.01,-.12,depth,col);
  }
}
function attic(f,id,pitch){
  const [,y,l,r,L,R,h,light,tone,trim,count]=ends[id];
  const front=(u,v,d=.032)=>f.p(u,v,d);
  const pts=[[l,y],[r,y],[R,h],[L,h]].map(([u,t])=>front(u,t));
  f.builder.addQuad('plasterClean',...pts,[0,0],[1,0],[1,1],[0,1],f.n,tone);
  const [a,c,s,t]=light;
  casing(f,a,c,s,t,trim,.122);
  f.face(a,c,s,t,.091,undefined,'winGlassModern');
  divisions(f,a,c,s,t,Array.from({length:count-1},(_,k)=>(k+1)/count),trim,.127);
  // Return the clipped top and the two tiled flanks to the underlying
  // measured pitches. Seal both oblique edges below the cheeks.
  const A=front(l-.25,y+.035,.56),B=front(r+.25,y+.035,.56);
  const C=front(R+.12,h+.18,.56),D=front(L-.12,h+.18,.56);
  const deep=id===2073?3.7:id===2009?3.32:1.75;
  const cap=id===2073?6.90:id===2009?6.29:6.44;
  const E=front(L+.15,cap,-deep),F=front(R-.15,cap,-deep);
  pitch(A,D,E);pitch(B,F,C);pitch(D,C,F);pitch(D,F,E);
  pitch(A,E,front(l,y,-deep));pitch(B,front(r,y,-deep),F);
  for(const [a,b,p,q] of [[0,3,A,D],[3,2,D,C],[2,1,C,B]]){
    f.builder.addQuad('plasterClean',pts[a],pts[b],q,p,[0,0],[1,0],[1,1],[0,1],
      [0,-1,0],trim);
    const low=([x,y,z])=>[x,y-.108,z];
    f.builder.addQuad('plasterClean',low(p),low(q),q,p,[0,0],[1,0],[1,1],[0,1],f.n,trim);
  }
}

// The cap is seated on the surveyed roof, including its non-orthogonal
// adjacent plane. Each side light on Tržná is a distinct SRF1 cluster.
function skylight(f,u,d,y,slope,along){
  const points=(a,c,lift)=>[[-a,-c],[a,-c],[a,c],[-a,c]].map(([x,z])=>
    f.p(u+x,y-slope*z+along*x+lift,d+z));
  const n=[f.n[0]*slope-f.a*along,1,f.n[2]*slope-f.c*along];
  const draw=(pts,key,tint)=>f.builder.addQuad(key,...pts,[0,0],[1,0],[1,1],[0,1],n,tint,true);
  draw(points(.485,.635,.045),'plasterClean',blue);
  draw(points(.42,.565,.071),'plasterClean',white);
  draw(points(.368,.51,.092),'shopGlass',undefined);
}
function chimney(f,l,r,s,t,d,e,tone){
  f.box(l,r,s,t,d,e,tone);
  f.box(l-.067,r+.067,t,t+.11,d-.067,e+.067,shade);
}
function details(f,id){
  if(id===2009)chimney(f,4.86,5.47,7.14,8.72,-6.84,-6.11,red);
  if(id===2040)chimney(f,2.77,3.42,8.49,10.57,-10.54,-9.98,brick);
  if(id===2130)chimney(f,1.99,2.55,6.01,7.92,-8.25,-7.65,grey);
}

// Only the measured external profile changes. Keep the entrance, wall
// openings, collision polygon and roof material from the original house.
export function housePitch66(b,builder,base,pitch){
  if(originalHip(b)){
    attic(localFacade47(b,2,builder,base),2073,pitch);
    return false;
  }
  if(b.i===2042&&b.h===4.47&&b.roof46?.crest===8.3276&&b.p?.[1]?.[0]===339&&b.p[1][1]===765.9){
    // Nová 29, frame 1776946093.726974. The chimney is set back
    // almost four metres from the hedge-facing elevation.
    chimney(localFacade47(b,1,builder,base),4.56,5.18,6.99,8.83,-4.55,-3.65,grey);
    return false;
  }
  const s=fitted(b);
  if(!s)return false;
  const f=localFacade47(b,s.edge,builder,base);
  const ring=b.rf.e.map(([x,z])=>[x,base+s.eave,z]);
  const v=ring.concat(s.v.map(([u,d,h])=>f.p(u,h,d)));
  for(const [i,j,k] of s.t)pitch(v[i],v[j],v[k]);
  // The thicker cornices on Dukelských hrdinov 1 and Tržná 25
  // close the gap from the old soffit to the measured start of tiles.
  for(const [i,a] of ring.entries()){
    const c=ring[(i+1)%ring.length],n=localFacade47(b,i,builder,base).n;
    const down=([x,y,z])=>[x,base+b.h-.042,z];
    const lip=([x,y,z])=>[x,y-.078,z];
    if(s.eave>b.h+.036)builder.addQuad('plasterClean',down(a),down(c),lip(c),lip(a),[0,0],[1,0],[1,1],[0,1],n,
      b.i===2163?color('936d68'):shade);
    builder.addQuad('anthraciteMetal',lip(a),lip(c),c,a,[0,0],[1,0],[1,1],[0,1],n,blue);
  }
  if(ends[b.i])attic(f,b.i,pitch);
  if(b.i===2163){
    chimney(f,7.17,7.77,7.03,8.95,-5.86,-5.14,brick);
    skylight(f,6.66,-1.58,5.94,.751,.004);
    skylight(localFacade47(b,2,builder,base),4.25,-1.77,6.03,.718,0);
  }else details(f,b.i);
  return true;
}

export function houseFace66(b,i,builder,base,bays){
  const id=b.i;
  if(!sections[id]&&id!==2073)return;
  if(!fitted(b)&&!originalHip(b))return;
  if(id===2130&&i===2){
    localFacade47(b,i,builder,base).face(0,5.39,.42,1.05,.024,grey);return;
  }
  if(i!==(sections[id]?.edge??2)&&!(id===2163&&i===2))return;
  const f=localFacade47(b,i,builder,base);
  if(id===2040){
    // 1776945921.834009. Two ochre bands and the narrow opening
    // at the left of the white frame in each of the four bays.
    f.face(0,f.L,2.68,3.25,.019,color('e6b278'));
    f.face(0,f.L,3.25,4.02,.019,color('d99456'));
    f.box(.015,f.L-.015,3.22,3.258,.018,.042,painted);
    f.box(f.L-.34,f.L-.24,.11,5.87,.002,.123,brown);
  }
  if(id===2130)f.face(.01,f.L-.01,.42,1.05,.022,grey);
  for(const q of bays){
    if(q.kind!=='window'||q.t<1.38)continue;
    const {l,r,b:y,t}=q;
    const finish=id===2073?dark:id===2163?brown:id===2130?painted:white;
    casing(f,l,r,y,t,finish);
    const cuts=id===2163?[.33,.67]:id===2073?[.333,.667]:id===2130||id===2040?[.365]:[.5];
    divisions(f,l,r,y,t,cuts,id===2130?white:finish);
    if(id===2163){
      // 1776946682.460536 and the adjacent face on the same roof.
      f.box(l,r,t-.18,t,.02,.081,brown);
      for(let j=1;j<=4;j++)f.face(l,r,t-.041*j,t-.041*j+.011,.085,shade);
    }
    if(id===2040)f.box(l-.05,r+.05,t-.085,t+.022,.02,.077,white);
  }
}
