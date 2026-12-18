import {Color} from 'three';
import {localFacade47} from './retail47.js';

// Optional street-scene rendering for parcel 1094/312.C. Keep the
// registry feature and its status untouched. HRES shows bare ground,
// grass and trees where the registered 3 m structure would have a roof.
// SRF1 has continuous upright returns only along the two street edges.
// No inference about legal demolition or subterranean space.
export function renderEnclosure54(b,builder,grid){
  if(b.i!==5684||b.c!=='hall'||b.p.length!==10||
    b.zbgis!=='0C0CFF11-B001-491F-AC7F-2D260C3C1052')return false;
  const base=b.yg+.14;
  const front=localFacade47(b,0,builder,base),end=localFacade47(b,1,builder,base);
  const a=front.at(0,-.12),corner=front.at(front.L-.42,.46),c=end.at(end.L-.05,-.3);
  const p=[a,corner,c],grey=new Color('#858685').toArray(),cap=new Color('#626670').toArray();
  for(const [i,t] of [[0,2.44],[1,2.69]]){
    const f=localFacade47({p},i,builder,base),r=f.L;
    f.box(0,r,-1,t-.09,-.093,.093,grey);
    f.box(0,r,t-.09,t,-.112,.112,cap);
    grid.addPolygon([f.at(0,.1),f.at(r,.1),f.at(r,-.1),f.at(0,-.1)]);
  }
  return true;
}
