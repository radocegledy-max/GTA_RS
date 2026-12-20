import {Color} from 'three';
import {localFacade47} from './retail47.js';

const tint=h=>new Color('#'+h).toArray();
const silver=tint('b3b8bf'),charcoal=tint('39434d');
const array=tint('1f344b'),blue=tint('253b55');
function unit(a){const l=Math.hypot(...a);return a.map(x=>x/l);}
function cross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];}
function delta(a,b){return a.map((v,i)=>v-b[i]);}

// Rectangular modules in the surveyed plane, measured in plan view.
// Position all four corners on the actual pitch. A 6 cm surround and
// side flashing keep the pane attached at grazing street-level angles.
function light(builder,p,u,v,w,h,pv){
  const pt=(x,z,y)=>p(u+x,v+z,y);
  const corners=(x,z,y)=>[pt(-x,-z,y),pt(-x,z,y),pt(x,z,y),pt(x,-z,y)];
  const low=corners(w/2,h/2,-.012),top=corners(w/2,h/2,.087);
  const edge=pv ? .034 : .059;
  const inner=corners(w/2-edge,h/2-edge,.097);
  const quad=(key,pts,col)=>{
    const [a,b,,c]=pts,n=unit(cross(delta(b,a),delta(c,a)));
    builder.addQuad(key,...pts,[0,0],[0,1],[1,1],[1,0],n,col);
  };
  quad('plasterClean',top,silver);
  for(let i=0;i<4;i++){
    const j=(i+1)%4;
    quad('plasterClean',[low[i],low[j],top[j],top[i]],charcoal);
  }
  quad(pv?'plasterClean':'shopGlass',inner,pv||undefined);
}

function solar(b,builder,base){
  // Železničná 39. In the 2024 ortho the two western strips have
  // 4 and 8 rows. The eastern pair has 7 and 9 with two clear spaces
  // at the hip. The SRF1 colour breaks are at the same row ends.
  // Station relative to the oblique ridge, not the image border.
  const f=localFacade47(b,10,builder,base);
  const plane=(left,u,v)=>left ? .6656*u+.0233*v-3.5036:-.6643*u-.0303*v+23.3503;
  const ridge=v=>19.93-.0409*(v-6.60);
  for(const [across,first,count] of [[-3.32,7.36,4],[-1.42,7.36,8],[1.24,9.76,7],[3.14,7.46,9]]){
    const at=(d,v,h)=>{
      const u=ridge(v)+d;
      return f.p(u,plane(across<0,u,v)+h,v-19.843331);
    };
    for(let i=0;i<count;i++)light(builder,at,across,first+1.11*i,1.843,1.045,i%2?array:blue);
  }
}

export function renderRoofLights60(b,builder,base){
  if(b.zbgis||b.ho?.length||b.airborneRoof||!b.p?.length)return;
  const [x,z]=b.p[0];
  if(b.i===2670&&b.p.length===4&&x===224&&z===724.6&&b.h===4.29&&b.roof46?.crest===8.8668){
    // Mládeže 27, camera 1776946316.888062. Intersect the rays through
    // the glazing with the actual east pitch, not the vertical facade.
    // The central pair shares an opening. The last light is smaller.
    const f=localFacade47(b,1,builder,base);
    const at=(u,v,h)=>f.p(u,4.21704-.01465137*u-.80986590*v+h,v);
    for(const [u,v,w,h] of [[2.03,-2.30,.79,1.27],[5.09,-2.32,.90,1.21],
                           [6.06,-2.35,.90,1.21],[9.51,-2.30,.82,.81]])
      light(builder,at,u,v,w,h);
  }
  if(b.i===2729&&b.cloudRoof90?.crest===7.6085&&b.h===3.89&&b.p.length===4&&
     x===163.4&&z===656.6&&b.p[1][0]===170.3&&b.p[1][1]===664.5){
    // Dukel. hrdinov 947/5, XGRIDS 1776945963.308176. Two distinct
    // clusters of bright returns are on the front plane of the hip.
    const f=localFacade47(b,0,builder,base);
    const at=(u,v,h)=>f.p(u,4.307763-.00106647*u-.754965*v+h,v);
    light(builder,at,3.51,-1.73,.73,1.04);
    light(builder,at,6.17,-1.71,.76,1.04);
  }
  if(b.i===2751&&b.cloudRoof90?.crest===7.9388&&b.h===3.77&&b.p.length===12&&
     b.p[10][0]===212.2&&b.p[10][1]===500&&b.p[11][0]===221.2&&b.p[11][1]===483.7){
    // Tržná 993/6. The left skylight is clear in 1776946636.788964.
    // 1776946634.590333 shows the right one beyond the chimney. Both
    // clusters of bright SRF1 returns lie on the same street pitch.
    const f=localFacade47(b,10,builder,base);
    const at=(u,v,h)=>f.p(u,4.202204+.0063415*u-.765483*v+h,v);
    light(builder,at,2.81,-1.18,.76,.82);
    light(builder,at,14.24,-1.38,.76,.67);
  }
  if(b.i===4928&&b.roof52&&b.h===5.15&&b.p.length===11&&x===387.1&&z===-233.7)
    solar(b,builder,base);
  if(b.i===1225&&b.retail47&&b.h===4.65&&b.p.length===7&&x===-1594.5&&z===146.8){
    const f=localFacade47(b,1,builder,base);
    // The pair of narrow centre lights occupies one longer recess.
    const at=(u,v,h)=>f.p(u-2.672,4.65-(v-18.253)*2.11/4.5+h,v-18.253);
    for(const [u,v]of [[10.32,16.5],[13.31,15.32],[13.31,16.42],[16.36,16.55]])
      light(builder,at,u,v,.82,.96);
  }
  if(b.i===2385&&b.roof54?.crest===10.0982&&b.h===7.43&&b.p.length===4&&x===-413.9&&z===70){
    // GKÚ / NLC ortho. Six dark modules on the rear part of the west
    // pitch. Align to the eave and ridge to remove ortho parallax.
    const f=localFacade47(b,2,builder,base);
    const at=(across,v,h)=>{
      const u=across+.02548*v;
      return f.p(u,7.708404+.35493*u-.007006*v+h,v);
    };
    for(let i=0;i<6;i++)light(builder,at,2.52,-22.94-i*1.116,1.77,1.072,i%2?array:blue);
  }
  if(b.i===2390&&b.bartok46?.edge===7&&b.p.length===13&&x===-285.7&&z===81.5){
    const f=localFacade47(b,7,builder,base);
    const [a,c,k]=b.bartok46.wings[0][0];
    const at=(u,v,h)=>f.p(u,a*u-c*v+k+h,v);
    // Five equal lights on the green roof, with a shorter central gap.
    for(const u of [4.57,7.52,10.45,12.4,15.27])light(builder,at,u,-1.23,.74,1.01);
  }
}
