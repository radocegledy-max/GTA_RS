import {Color} from 'three';
import shell from '../data/trzna85.json' with {type:'json'};
import {perforatedWall} from './facadePlan.js';
import {renderHouseSection} from './houseSections.js';
import {localFacade47} from './retail47.js';
import {roofBox} from './rimava.js';

// Tržná 4. The cadastral outline lacks the front corner. The projecting
// wing is present on BU 265F22A5-C843-46EE-AC1F-A38635D3DD87, Ortofoto
// HRES and both panoramas 1776946810.181045 and 1776946814.678247.
// Add a separate visual volume. Keep the surveyed base ring and all
// aperture coordinates on the original street face.
// In 2793_6 coordinates the new hip is the upper envelope of mesh 58
// and min(5.25+.81u-.01v,8.03-.811u-.004v,7.11-.034u-.782v,6.34,
// 6.37+.95v), floored at 3.71. The inner return, cap widths, finish
// and details obscured by the boundary wall are estimates.
function valid(b){
  return b.i===2793&&b.c==='house'&&!b.west&&!b.zbgis&&!b.ho?.length&&!b.airborneRoof&&
    b.sectionEave===shell.h&&b.roof46?.crest===shell.crest&&b.rf?.m==='hip'&&
    b.p?.length===shell.ring.length&&shell.ring.every(([x,z],i)=>b.p[i][0]===x&&b.p[i][1]===z);
}
const paint=h=>new Color('#'+h).toArray();
const sand=paint('f3cd95'),coral=paint('dd564c'),lintel=paint('bb745d'),
  brick=paint('78493f'),frame=paint('eef0e9'),shade=paint('aaa5a1'),zinc=paint('817268'),
  stone=paint('e1a880'),slate=paint('413b3f');
function extension(b){
  return [b.p[5],shell.extension[1],b.p[7],b.p[6]].map(p=>p.slice());
}
export function trznaWall85(b,i,builder,base,walls,grid){
  if((i!==5&&i!==6)||!valid(b))return false;
  // Both source faces are now internal. Render the two exposed faces
  // once and leave edge 7 to the previous measured facade module.
  if(i===5)return true;
  const p=extension(b);
  grid.addPolygon(p);
  const street=localFacade47({p},1,builder,base);
  const side=localFacade47({p},0,builder,base);
  const h=b.h;
  if(walls){
    walls[5]={street:false,tint:sand,exposed:true};
    walls[6]={street:false,tint:sand,exposed:true};
  }
  const l=1.47,r=2.49,s=1.75,t=3.17;
  for(const f of [side,street]){
    const {L,box}=f;
    perforatedWall(builder,[f.x,f.z],[f.a,f.c],f.n,L,base,-3,h,f===street?[{l,r,b:s,t}]:[],sand);
    f.face(0,L,-.44,.89,.009,brick);
    for(let n=0;n<6;n++)box(0,L,.09+n*.14,.101+n*.14,.009,.017,lintel);
  }
  const {box,L}=street;
  street.face(0,l,1.77,3.23,.009,coral);
  street.face(r,L,1.77,3.23,.009,coral);
  street.face(l,r,t,3.23,.009,coral);
  street.side(l,s,t,-.16,.01,1,lintel);
  street.side(r,s,t,-.16,.01,-1,lintel);
  street.slab(l,r,t,-.16,.01,[0,-1,0],lintel);
  box(l-.02,r+.02,s-.054,s,-.18,.088,frame);
  box(l,r,s,t,-.17,-.14,frame);
  street.face(l+.055,r-.055,s+.065,t-.06,-.139,undefined,'winGlassModern');
  box((l+r)/2-.031,(l+r)/2+.031,s,t,-.135,-.08,frame);
  box(l-.036,r+.036,t-.17,t+.038,-.105,.056,shade);
  for(const u of [.012,l-.218,r+.018]){
    box(u,u+.196,1.77,3.23,.009,.029,lintel);
    for(let k=1;k<11;k++)box(u,u+.196,1.77+k*.131,1.782+k*.131,.029,.035,stone);
  }
  side.face(side.L-.33,side.L,1.77,3.23,.008,lintel);
  side.box(side.L-.918,side.L-.703,2.88,3.079,0,.098,shade);
  box(.147,.247,-.19,4.24,.043,.15,zinc);
  for(const y of [.34,1.95,3.44])box(.134,.26,y,y+.043,.015,.167,slate);
  return true;
}
export function trznaHip85(b,builder,top,key,rgb,walls,pool){
  if(!valid(b))return false;
  const p=b.p.map((q,i)=>i===6?shell.extension[1]:q);
  const base=top-shell.h;
  const f=localFacade47(b,6,builder,base);
  const axis={x:f.x,z:f.z,dx:f.a,dz:f.c};
  const stack=(w,d,h,k,col,mat='anthraciteMetal')=>
    roofBox(builder,axis,.015,-4.99,base+h,base+k,w,d,mat,col);
  stack(.44,.45,7.33,8.84,stone,'plasterClean');
  stack(.52,.53,8.84,8.92,lintel);
  stack(.126,.126,8.92,9.20,slate);
  stack(.42,.36,9.20,9.25,slate);
  return renderHouseSection({...b,p,roof46:shell},top,builder,key,rgb,walls,pool);
}
