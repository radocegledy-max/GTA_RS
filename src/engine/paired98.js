import {
  Color,DataTexture,RepeatWrapping,SRGBColorSpace,LinearFilter,LinearMipmapLinearFilter,MeshStandardMaterial
} from 'three';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';
import openings from '../data/house-openings47.json' with {type:'json'};

const paint=hex=>new Color('#'+hex).toArray();
const pale=paint('9097b8'),green=paint('8c9155'),frame=paint('39252a'),shade=paint('201823');

// 24 repeats of the stucco pattern on 4655_2 (columns 57–74, rows 1–12).
// Fold each phase before taking the median. No frames, shadows from the
// joinery or neighbouring walls are included in this 15 cm repeat.
function stucco(mats){
  const key='pairedStucco98';
  if(!mats)return 'plasterClean';
  if(!Object.hasOwn(mats,key)){
    const map=new DataTexture(new Uint8Array([
      101,106,50,255,133,136,80,255,132,136,80,255,
      98,101,46,255,146,150,94,255,145,148,92,255,
      145,148,91,255,150,152,96,255,148,152,95,255
    ]),3,3);
    map.colorSpace=SRGBColorSpace;
    map.wrapS=map.wrapT=RepeatWrapping;
    map.magFilter=LinearFilter;
    map.minFilter=LinearMipmapLinearFilter;
    map.generateMipmaps=true;
    map.needsUpdate=true;
    mats[key]=new MeshStandardMaterial({map,roughness:.92});
  }
  return key;
}

// [oriented endpoints, plinth colour, frame depth, top light, mullion, pilasters].
// The 3.8 m camera crop ends below each lintel. Use the coloured SRF1
// returns above that line. The narrow third bay is not a double window.
const walls={
  '4652_2':[[-373.6,-550.1,-369.1,-547.4],'39313a',.26,3.56,2.60,[[0,.38],[4.83,5.24]]],
  '4652_4':[[-369.3,-547,-365.9,-545],'3f373f',.24,3.55,null,[[0,.18]]],
  '4655_0':[[-365.9,-545,-362.4,-542.9],'49373e',.36,3.59,null,[[3.04,3.55]]],
  '4655_2':[[-362.3,-543.2,-357.4,-540.1],'574345',.27,3.56,2.03,[[4.47,5.05]]]
};

export function paired98(b,i,builder,base,sectionWalls,mats){
  const key=b.i+'_'+i,w=walls[key],entry=b.sectionWindows?.[i];
  if(!w||!entry||!builder||b.c!=='house'||entry[3]!=='photo+SRF1'||
     b.h!==(b.cloudRoof90?.h??entry[0])||b.h<5.6||
     !w[0].every((x,j)=>b.p[i+(j>>1)]?.[j%2]===x)||
     entry[1].length!==openings[key][1].length||
     !entry[1].every((q,k)=>q.every((x,j)=>openings[key][1][k][j]===x)))return false;
  const f=localFacade47(b,i,builder,base),{box,face,L}=f;
  const [,colour,depth,transom,post,strips]=w;
  const cuts=entry[1].map(([l,b,r,t])=>({l,b,r,t})),window=cuts.at(-1);
  const local=b.i===4652 ? .1 : 0; // 10 cm difference in ground datums.
  const material=stucco(mats);
  if(sectionWalls)sectionWalls[i]={tint:pale,street:true,exposed:true};
  const sheet=(lo,hi,holes,col,mat='plasterClean')=>
    perforatedWall(builder,f.at(0,0),[f.a,f.c],f.n,L,base,lo,hi,holes,col,mat,(u,y)=>[u/.151,(y-local)/.154]);
  sheet(-2,1.04+local,cuts.slice(0,-1),paint(colour));
  face(0,L,1.04+local,1.38+local,0,pale);
  sheet(1.38+local,5.04+local,[window],mats?undefined:green,material);
  face(0,L,5.04+local,b.h,0,pale);
  box(0,L,1.04+local,1.14+local,0,.098,pale);
  box(0,L,1.79+local,1.87+local,0,.053,pale);
  for(const [a,c] of strips)box(a,c,1.38+local,5.04+local,0,.037,pale);
  const {l,r,b:s,t}=window;
  box(l-.19,r+.19,1.38+local,s,0,.043,pale);
  box(l-.19,l,s,t,0,.043,pale);
  box(r,r+.19,s,t,0,.043,pale);
  box(l-.19,r+.19,t,t+.19,0,.043,pale);
  for(const {l,r,b:s,t} of cuts){
    // Low openings register almost flush with the dark base. Their
    // exact reveal depth and the thicknesses of the trim are estimates.
    const low=t<1,d=low?-.038:-depth,col=low?paint(colour):pale;
    f.side(l,s,t,d,0,1,col);
    f.side(r,s,t,d,0,-1,col);
    f.slab(l,r,s,d,0,[0,1,0],col);
    f.slab(l,r,t,d,0,[0,-1,0],col);
    face(l,r,s,t,d,frame);
    if(low){
      face(l+.026,r-.026,s+.025,t-.025,d+.006,shade);
      continue;
    }
    face(l+.075,r-.075,s+.075,t-.075,d+.006,undefined,'winGlassModern');
    box(l,r,transom-.056,transom+.056,d+.01,d+.073,frame);
    if(post)box(post-.057,post+.057,s,transom-.056,d+.01,d+.073,frame);
    box(l-.037,r+.037,s-.048,s,.007,.102,pale);
  }
  return true;
}
