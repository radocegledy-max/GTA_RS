import mesh from '../data/dukel118.json' with {type:'json'};
import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';
import {roofBox} from './rimava.js';

// Dukel. hrdinov 969/24. SRF1 in a local XZ frame rotated by −40°.
// Three street hips: y = −.789x+.004z+12.761, −.018x−.956z+9.023,
// −.009x+.966z+10.029. The short high wing is a separate cross hip.
// GKÚ/NLC orthophoto confirms the two ridges. The hidden inner return,
// the west pitch and the narrow party wall cap are estimates.
const side=[[.23,2.31,1.33,3.16],[4.21,2.08,6.09,3.16]];
const colour=hex=>new Color('#'+hex).toArray();
const grey=colour('c7c9d1'),metal=colour('594845'),wood=colour('77503c');
const ring=[[176.8,739.4],[182.1,734.9],[184.4,737.6],[187.3,735.3],
  [191.4,740.2],[192.6,739.1],[193.5,740.2],[195.2,738.7],[194.4,737.6],
  [200.4,732.6],[193.9,724.8],[193.6,724.6],[176.6,739.1]];
function valid(b){
  return b.i===2848&&b.c==='house'&&b.h===mesh.h&&!b.west&&!b.zbgis&&!b.square&&
    !b.airborneRoof&&!b.ho?.length&&!b.ringHeights&&b.p.length===ring.length&&
    b.p.every(([x,z],i)=>Math.hypot(x-ring[i][0],z-ring[i][1])<.00001);
}
export function prepareDukel118(models){
  const b=models.find(q=>q.i===2848);
  if(!b||!valid(b)||b.sectionEave||b.roof46||b.rf?.m!=='mansard')return;
  // Retain the registered opening datum. closeGables fills above it.
  b.sectionEave=b.h;
  b.rf={m:'hip',e:b.p};
  b.roof46=mesh;
  b.rise=mesh.crest-b.h;
  b.surveyRidge=mesh.crest;
  b.x='#c7c9d1';
}

// 1776946324.683211. The second aperture has two lights, the first is
// cut off by the projecting return. Preserve the SRF1 section there.
export function dukelReturn118(b,builder,base,walls,inset){
  const spec=b.sectionWindows?.[8];
  if(!valid(b)||!walls||b.roof46?.crest!==mesh.crest||b.sectionEave!==mesh.h||
      (b.f?.[8]&1)||spec?.[0]!==mesh.h||spec[2]!=null||spec[3]!=='SRF1'||
      spec[1].length!==2||!side.every((p,j)=>p.every((v,k)=>v===spec[1][j]?.[k])))return false;
  const f=localFacade47(b,8,builder,base);
  walls[8]={tint:grey,street:true,exposed:true};
  const cells=spec[1].map(([l,b,r,t],j)=>({l,b,r,t,posts:j ? [.45] : []}));
  perforatedWall(builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,-3,b.h,cells,grey);
  cells.forEach((cut,j)=>inset(f,cut,wood,grey,null,[j ? .36 : .26]));
  f.face(0,f.L,-3,.82,.005,colour('94919a'));
  f.box(3.12,3.21,.19,4.23,0,.115,metal);
  // 58 returns above the main ridge, from a single short stack.
  const a=-40*Math.PI/180;
  const frame={x:189.4,z:735.7,dx:Math.cos(a),dz:Math.sin(a)};
  roofBox(builder,frame,5.2,-.37,base+7.61,base+9.27,.53,.62,'plasterClean',grey);
  roofBox(builder,frame,5.2,-.37,base+9.27,base+9.36,.62,.71,'anthraciteMetal',metal);
  return true;
}

// 1776945982.696100. The street windows have brick surrounds. The
// width follows the colour break on both sides. Courses are estimated.
export function dukelBricks118(f,w){
  const face=colour('995e50'),shade=colour('844e45'),mortar=colour('a48879');
  for(const [l,s,r,t] of w.windows){
    const H=t+.35;
    f.box(l-.34,r+.34,t,H,.001,.036,mortar);
    for(const a of [l-.34,r]){
      f.box(a,a+.34,s-.05,t,.001,.036,mortar);
      for(let j=0;j<8;j++){
        const d=(t-s+.05)/8;
        f.face(a+.004,a+.336,s-.05+j*d+.006,s-.05+(j+1)*d-.006,.039,j%3?face:shade);
      }
    }
    const d=(r-l+.68)/14;
    for(let j=0;j<14;j++){
      const x=l-.34+j*d;
      f.face(x+.006,x+d-.006,t+.004,H-.004,.039,j%4?face:shade);
    }
  }
  f.box(.402,.498,w.h,4.23,.021,.122,metal);
}
