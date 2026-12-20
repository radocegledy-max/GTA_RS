import {localFacade47} from './retail47.js';

// SRF1 t_2_5 plus two pairs of opposing XGRIDS views, see
// scripts/kupelna_court99_check.py. This is a street scene correction.
// Retain the source polygon and its ID, including any cadastral links.
export const isKupelnaCourt=b=>b.i===2776 && b.c==='house' && !b.zbgis &&
  b.p?.length===4 && [[185.4,444.1],[172.2,436.8],[168.8,442.9],[182,450.2]]
    .every(([x,z],i)=>b.p[i][0]===x && b.p[i][1]===z);

// Trunk centre estimates below each cluster. Two vertically shifted
// passes share a common horizontal alignment. Only use height above
// their own local ground, never the height of the merged cloud.
export const kupelnaTrees=[
  [169.21,441.45,3.98,.37],[173.32,443.69,3.23,.41],
  [177.97,446.17,3.97,.34],[182.28,448.48,3.73,.36],
];
export function renderKupelnaCourt(b,builder,dem,grid){
  if(!isKupelnaCourt(b))return false;
  const f=localFacade47({p:[b.p[1],b.p[0]]},0,builder,b.yg+.14);
  const surface=(x,z)=>dem.heightAt(x,z);
  function patch(mat,u0,u1,v0,v1,dy){
    const point=(u,v)=>{
      const [x,z]=f.at(u,v);
      return [x,surface(x,z)+dy,z];
    };
    for(let i=0;i<8;i++)for(let j=0;j<6;j++){
      const l=u0+(u1-u0)*i/8,r=u0+(u1-u0)*(i+1)/8;
      const a=v0+(v1-v0)*j/6,c=v0+(v1-v0)*(j+1)/6;
      builder.addQuad(mat,point(l,a),point(l,c),point(r,c),point(r,a),
        [l/5,a/5],[l/5,c/5],[r/5,c/5],[r/5,a/5],[0,1,0]);
    }
  }
  // The grey-to-grass boundary is reproducible in both colour layers.
  // Paving continues towards the back court past the old footprint.
  patch('roadPlain',0,f.L,-7.2,3.52,.14);
  patch('parkLawn',0,f.L,3.52,6.9,.14);
  // Only the measured street side. No speculative gate across the yard.
  // Fence spacing and rail stock are approximations from the panoramas.
  const metal=[.24,.26,.27],v=6.36;
  const posts=[.2,6.22,6.38,11.86,14.55];
  for(const u of posts)f.box(u-.036,u+.036,-.32,1.39,v-.038,v+.038,metal);
  f.box(posts[0],posts.at(-1),1.32,1.37,v-.027,v+.027,metal);
  grid.addPolygon([f.at(.17,v-.045),f.at(.17,v+.045),f.at(14.59,v+.045),f.at(14.59,v-.045)]);
  for(const [x,z] of kupelnaTrees)
    grid.addPolygon([[x-.07,z-.07],[x-.07,z+.07],[x+.07,z+.07],[x+.07,z-.07]]);
  return true;
}
