import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// SRF1 pass 47, building 2627, front wing. Both returns of the
// projecting portal and all six window jambs share the same shift.
// Register the openings locally, leaving the legal boundary untouched.
const color=c=>new Color('#'+c).toArray();
const ochre=color('d2a789'),light=color('edd2b5'),plinth=color('8d827c');
const wood=color('583e34'),brick=color('855c46'),metal=color('928f91'),dark=color('484852');
const axes={26:[2.56,6.51,8.73],30:[1.21,3.43,7.40]};
const up=[0,1,0],down=[0,-1,0];

export function clinic2627(b,i,builder,base){
  if(b.i!==5045||b.c!=='commercial'||b.h!==4.68||b.p.length!==32||
    b.p[26][0]!==199.6||b.p[31][1]!==-197||i<26||i>31)return false;
  const f=localFacade47(b,i,builder,base),door=i===28;
  const cells=door?[{l:.68,r:f.L-.68,b:.11,t:3.64}]:
    (axes[i]??[]).map(u=>({l:u-.56,r:u+.56,b:.79,t:3.03}));
  perforatedWall(builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,-3,b.h,cells,ochre);
  if(!door)f.box(0,f.L,-2,.59,-.02,.024,plinth);
  for(const {l,r,b:s,t} of cells){
    const d=door?-1.17:-.26,paint=door?brick:light,u=(l+r)/2;
    f.side(l,s,t,d,0,1,paint);
    f.side(r,s,t,d,0,-1,paint);
    f.slab(l,r,s,d,0,up,plinth);
    f.slab(l,r,t,d,0,down,paint);
    if(door){
      // A tall recessed wooden door with the dark transom at ~2.65 m.
      f.face(l,r,s,2.63,d,wood);
      f.face(l,r,2.63,t,d,undefined,'winGlassModern');
      for(const x of [l,u])f.face(x+.08,x+(r-l)/2-.08,s+.1,2.47,d+.016,brick);
      f.face(l,r,2.57,2.67,d+.025,wood);
      f.box(l-.03,r+.03,-.52,s,-.05,.10,plinth);
    }else{
      f.face(l,r,s,t,d,undefined,'winGlassModern');
      f.face(l,r,2.16,2.23,d+.017,wood);
      f.box(l-.08,r+.08,s-.08,s,d-.02,.11,light);
    }
    for(const x of [l+.04,u,r-.04])f.face(x-.04,x+.04,s,t,d+.025,wood);
    for(const y of [s,t-.08])f.face(l,r,y,y+.08,d+.033,wood);
  }
  if(door){
    // Raised central cap. Its concealed return is interpolated into
    // the front roof. Only the ridge pin is vertically resolved.
    const tip=f.L/2;
    for(const v of [.17,-1.92]){
      builder.addTri('plasterClean',f.p(0,4.50,v),f.p(f.L,4.50,v),f.p(tip,5.48,v),
        [0,0],[1,0],[.5,.4],v>0?f.n:f.n.map(x=>-x),light);
    }
    for(const x of [0,f.L])builder.addQuad('plasterClean',
      f.p(x,4.50,.17),f.p(tip,5.48,.17),f.p(tip,5.48,-1.92),f.p(x,4.50,-1.92),
      [0,0],[1,0],[1,1],[0,1],null,metal);
    f.box(0,f.L,4.32,4.51,-.02,.18,light);
    f.box(tip-.052,tip+.052,7.82,9.67,-6.07,-5.96,dark);
  }else{
    f.box(0,f.L,4.20,4.41,-.016,.31,plinth);
    f.box(0,f.L,4.41,4.66,-.018,.39,metal);
  }
  return true;
}
