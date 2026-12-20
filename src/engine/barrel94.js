import {Color} from 'three';
import {renderHouseSection} from './houseSections.js';
import {localFacade47} from './retail47.js';

// SRF1 1127. The BU outline covers a corrugated barrel, not a row of
// residential openings. Preserve the plan used by the collision grid.
// Only the street end has a photograph (1127_0). The rear colour is a
// neutral closure. The white panel is an editable placement in AdStudio.
const blue=new Color(0x175171).toArray(),grey=new Color(0x6d6c6c).toArray();
const roof=grey.map((c,i)=>c/new Color(0x3d4856).toArray()[i]);

export function barrel94(b,builder,base,key){
  const s=b.cloudRoof90;
  if(b.i!==1127||!s?.barrel||b.h!==s.h||b.sectionEave!==s.h||
     b.p.length!==4||!b.p.every(([x,z],j)=>s.ring[j][0]===x&&s.ring[j][1]===z))return false;
  const walls=b.p.map((_,edge)=>{
    const f=localFacade47(b,edge,builder,base),tint=edge===0?blue:grey;
    f.face(0,f.L,-.85,s.h,0,tint);
    return {tint};
  });
  renderHouseSection({...b,c:'house',roof46:s},base+s.h,builder,key,roof,walls);

  // The repeated grooves in the photo are spaced about 10 cm apart.
  // End the ribs at the fitted arc rather than at an assumed straight eave.
  const f=localFacade47(b,0,builder,base);
  const [[x,z],[a,d]]=b.p,tx=(a-x)/f.L,tz=(d-z)/f.L;
  const front=s.v.filter(([X,Z])=>Math.abs((X-x)*tz-(Z-z)*tx)<.00001)
    .map(([X,Z,y])=>[(X-x)*tx+(Z-z)*tz,y]).sort(([u],[v])=>u-v);
  const cap=u=>{
    const j=front.findIndex(([v])=>v>=u);
    const [l,h]=front[j-1],[r,t]=front[j];
    return h+(t-h)*(u-l)/(r-l)-.03;
  };
  for(let u=.052;u<f.L-.03;u+=.103){
    for(const sign of [-1,1]){
      const v=u+.022*sign;
      builder.addQuad('plasterClean',f.p(u,-.19,.015),f.p(v,-.19,0),f.p(v,cap(v),0),f.p(u,cap(u),.015),
        [0,0],[.01,0],[.01,1],[0,1],f.n,blue,true);
    }
  }
  return true;
}
