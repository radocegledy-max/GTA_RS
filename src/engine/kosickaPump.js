import {Color} from 'three';
import grade from '../data/kosicka-pump-ground.json' with {type:'json'};
import {terrainInset} from './terrainInset.js';
import {band} from './sobotkaUtilities.js';
import {roofBox} from './rimava.js';

// Košická cesta. Positive U runs up the pump rows towards the road.
// Positive V goes from the shop across the arched link to the pumps.
const a=-67.56155*Math.PI/180;
const frame={x:34.13534687,z:-904.7542277,dx:Math.cos(a),dz:Math.sin(a)};
const patch=terrainInset(grade);
const rings={
  5151:[[66.9,-904],[62.3,-905.9],[60.8,-902.1],[65.4,-900.2]],
  5152:[[62.3,-923.2],[44.8,-930.5],[37.2,-912.1],[54.7,-904.8]],
  5359:[[88.9,-893.1],[90.7,-895.5],[88.9,-896.8],[87.1,-894.5]],
  5433:[[17.8,-911.5],[28.5,-907.1],[32.1,-915.8],[37.7,-913.4],[43.9,-928.4],[38.6,-930.6],[39,-931.7],[28,-936.2]],
  5755:[[78.8573,-881.3143],[82.1561,-879.5962],[84.0039,-883.1535],[80.6944,-884.881]],
};
function same(b){
  const ring=rings[b.i];
  return ring&&ring.length===b.p?.length&&!b.ho?.length&&ring.every(([x,z],i)=>b.p[i][0]===x&&b.p[i][1]===z);
}
export function rebaseKosickaPump(models,dem){
  if(dem.res!==grade.res||dem.span!==grade.span||dem.centerMeters!==grade.center_m)return;
  const site=models.filter(b=>grade.ids.includes(b.i));
  if(site.length!==grade.ids.length||!site.every(same))return;
  dem.kosickaPumpGround=patch;
  for(const b of site){
    const heights=b.p.map(q=>dem.heightAt(...q));
    b.y0=+Math.min(...heights).toFixed(2);
    if(b.c!=='canopy')b.yg=+(heights.reduce((s,v)=>s+v,0)/heights.length).toFixed(2);
    b.pumpGrade=true;
  }
}

// The BU height of 6 m refers to the whole station. The shop and
// petrol canopy are separate meshes, measured separately in SRF1.
// Never reuse the absolute heights when editing another footprint.
export function prepareKosickaPump(models){
  for(const b of models){
    if(!b.pumpGrade||!same(b))continue;
    if(b.i===5151&&b.c==='garage'&&b.estimate?.ref==='F617C204-E4F5-4650-9C43-3182B31F8911'){
      // BU Building.342401, 3 m from the low corner. No doors observed.
      b.h=+(b.y0+3-b.yg-.14-.08).toFixed(2);
      b.estimate={...b.estimate,h:b.h};
      b.r='roofFlatWhite';
      b.pumpShop=b.h;
    }
    if(b.i===5152&&b.c==='commercial'){
      b.h=+(29.2-b.yg-.14).toFixed(2);
      b.estimate={h:b.h,source:'scan'};
      b.pumpShop=b.h;
    }
    if(b.i===5433&&b.c==='canopy'){
      b.h=+(30.8-b.y0).toFixed(2);
      b.surveyRidge=+(31.6-b.y0).toFixed(2);
      b.rise=.8;
      b.estimate={h:b.h,source:'scan'};
      b.pumpDeck=b.h;
    }
  }
}

const tone=q=>new Color(q).toArray();
function lid(builder,p,y,rgb){
  const xyz=p.map(([x,z])=>[x,y,z]),uv=p.map(([x,z])=>[x/4,z/4]);
  builder.addQuad('plasterClean',...xyz,...uv,[0,1,0],tone(rgb),true);
}
export function renderPumpShop(b,builder,grid){
  if(!same(b)||b.pumpShop!==b.h)return false;
  grid.addPolygon(b.p);
  const h=b.yg+.14+b.h;
  if(b.i===5151){
    band(builder,b.p,b.y0-.3,h,'plasterClean',tone(0xc9c6b8));
    band(builder,b.p,h,h+.08,'plasterClean',tone(0xdcd9c8));
    lid(builder,b.p,h+.08,0xecebdc);
    return true;
  }
  band(builder,b.p,b.y0-.3,h-.33,'plasterClean',tone(0xdcdad4));
  band(builder,b.p,h-.33,h,'plasterClean',tone(0xece9df));
  lid(builder,b.p,h,0xd7d5ca);
  const box=(u,v,l,r,w,d,tint)=>roofBox(builder,frame,u,-v,l,r,w,d,'plasterClean',tone(tint));
  // Continuous shaded face under the arch, lighter central panel and
  // a higher front lip. Do not invent a mullion grid or printed signs.
  box(17.88,-.02,b.y0-.1,29.24,19.86,.19,0x514b53);
  box(16.29,.089,26.01,28.76,2.4,.045,0x808594);
  box(15.91,.03,29.18,29.68,15.77,.27,0xd8d2c2);
  // Only these two uprights on the flat deck have measured heights.
  box(11.6,-15.22,29.19,30.32,.39,1.31,0xcacbd0);
  box(9.46,-12.26,29.19,30,.27,.87,0xb7b8be);
  return true;
}
