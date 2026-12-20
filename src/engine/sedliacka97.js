import {Color} from 'three';
import {renderHouseSection} from './houseSections.js';
import {localFacade47} from './retail47.js';

const colour=h=>new Color('#'+h).toArray();
const plaster=colour('b6b2bb'),teal=colour('3e7b7f'),frame=colour('c9c7c7');
const metal=colour('8a7b77'),yard=colour('99969f'),dark=colour('767475');

// 1038_2 is only 111 x 92 px, ending at height 4.60. Above the crop,
// SRF1 distinguishes a green gable, second window and one chimney.
// Window depths below are relative to the measured plaster (+.55 m).
// Keep the full BU footprint for collision and shared walls.
function window97(f,l,r,s,t,d,dividers){
  const tone=s>4?teal:plaster;
  f.side(l,s,t,-d,0,1,tone);
  f.side(r,s,t,-d,0,-1,tone);
  f.slab(l,r,t,-d,0,[0,-1,0],tone);
  f.slab(l,r,s,-d,0,[0,1,0],tone);
  f.face(l,r,s,t,-d,frame);
  f.face(l+.052,r-.052,s+.055,t-.057,.006-d,undefined,'winGlassModern');
  for(const u of dividers)f.box(u-.036,u+.036,s,t,.012-d,.068-d,frame);
  f.box(l-.036,r+.036,s-.058,s,-d,.062,frame);
}

export function sedliacka97(b,builder,base,key,rgb){
  const roof=b.cloudRoof90;
  if(b.i!==1038||b.h!==4.05||roof?.dormers!==8||roof.crest!==7.2575||
     b.sectionEave!==b.h||b.p.length!==5||!b.p.every(([x,z],i)=>
     roof.ring[i][0]===x&&roof.ring[i][1]===z))return false;
  // Eight dormers are part of the continuous pitched mesh. Their station
  // spacing is unequal. The sides have no registered photographs, so
  // do not infer rows of industrial windows from the category.
  const walls=b.p.map((_,i)=>{
    if(i===2)return {cutStrip:()=>true};
    const side=localFacade47(b,i,builder,base),tint=i<2?dark:yard;
    side.face(0,side.L,-2,b.h,0,tint);
    return {tint};
  });
  renderHouseSection({...b,c:'house',roof46:roof},base+b.h,builder,key,rgb,walls);

  const f=localFacade47(b,2,builder,base),{face,box,L}=f;
  face(0,L,-2,.68,0,plaster);
  face(0,1.28,.68,1.92,0,plaster);
  face(3.21,L,.68,1.92,0,plaster);
  face(0,L,1.92,3.01,0,plaster);
  window97(f,1.28,3.21,.68,1.92,.28,[1.91,2.54]);
  box(0,4.81,2.91,3.03,-.01,.137,metal);
  box(4.32,4.79,-.08,.82,0,.148,colour('9e999d'));
  // Keep the side bands and window clear of the actual sloping contour.
  const peak=roof.v.find(p=>p[2]===roof.crest);
  const u=(peak[0]-b.p[2][0])*f.a+(peak[1]-b.p[2][1])*f.c;
  const top=t=>t<=u ? 4.7402+(roof.crest-4.7402)*t/u :
    4.0984+(roof.crest-4.0984)*(L-t)/(L-u);
  const strip=(a,c,s,tint)=>builder.addQuad('plasterClean',
    f.p(a,s,0),f.p(c,s,0),f.p(c,top(c),0),f.p(a,top(a),0),
    [0,0],[1,0],[1,1],[0,1],f.n,tint);
  strip(0,.14,3.01,plaster);
  strip(.14,1.54,3.01,teal);
  face(1.54,3.04,3.01,4.4,0,teal);
  strip(1.54,u,5.67,teal);
  strip(u,3.04,5.67,teal);
  strip(3.04,4.50,3.01,teal);
  strip(4.50,L,3.01,plaster);
  window97(f,1.54,3.04,4.4,5.67,.26,[1.94,2.48]);
  box(1.96,2.42,6.53,7.99,-4.32,-3.84,colour('807c81'));
  box(1.90,2.48,7.99,8.05,-4.36,-3.80,metal);
  return true;
}
