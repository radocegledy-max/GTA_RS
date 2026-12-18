import {squareMesh,drawSquareRoof} from './squareRoofMesh.js';
import {roofBox} from './rimava.js';
import {rowRoof} from './squareRoof.js';

// Fitted to the registered centre flight. Metres above yg + .14.
// U along p[edge] to p[edge+1], V inward. Shift the two minima to 0.
// Each wing is the intersection of its half-spaces h <= mU + nV + c.
// Steep planes close steps at the end of one pitch and start of the next.
// An eight-sided crown on the long, low roof, also visible on the
// 2024 GKÚ orthophoto. Fit the outer surface to radial sections, not
// the returns from the flat base below. The exact metal finish is unknown.
const crown=Array.from({length:8},(_,j)=>{
  const t=(j+.5)*Math.PI/4,m=1.01*Math.cos(t),n=1.01*Math.sin(t);
  return [m,n,8.17-m*5.41-n*3.08];
});

const profiles={
  // Salvova 1. Long pitched roof, two transverse slopes on the much
  // narrower extension. Only the low return needs independent walls.
  4518:{edge:2,h:6.37,floor:2.86,customWalls:[0,1],color:'#dbc8ac',wings:[
    [[-.015,.7001,.2194],[-.0165,-.6091,24.6941],[0,55,-575]],
    [[-.735,.0179,6.6672],[0,-50,342]],
    [[.3802,.0137,6.3026],[0,50,-318],[0,-50,604],[-50,0,268]]
  ]},
  // The higher returns along V=0 continue on the neighbouring roof.
  3144:{edge:0,h:3.38,color:'#d5c6ae',wings:[
    [[-.038,.1016,4.5361]],crown
  ]},
  // Narrow courtyard gable joining a second pitch, with a higher
  // sliver of roof along the party line.
  3147:{edge:4,h:4.02,color:'#d2c7af',wings:[
    [[.8188,-.0123,5.4472],[-.8409,.0048,11.5466]],
    [[.0324,-.762,8.6331],[.8188,-.0123,5.4472]],
    // Three banks of dormers are visible on the same ortho; the roof
    // returns resolve their crests but not the window frames.
    ...[1.42,3.83,6.27,8.76].map(v=>[[0,.75,7.38-.75*v],[0,-.75,7.38+.75*v],[-30,0,85]]),
    ...[6.39,8.86].map(v=>[[0,.75,7.34-.75*v],[0,-.75,7.34+.75*v],[30,0,-148],[-30,0,226]]),
    ...[11.36,13.4,15.37].map(u=>[[.92,0,7.3-.92*u],[-.92,0,7.3+.92*u],[0,-30,161]]),
    [[.3241,-.0073,3.5821],[50,0,-808]]
  ]},
  // Jánošíkova. Shallow hips and a slight setback of the middle
  // section. Existing SRF1 roof rooms, eave and openings remain intact.
  // The unsampled end repeats the first section in reverse.
  2203:{edge:42,h:18.12,color:'#eedfcb',wings:[
    [[.0034,.2455,18.2789],[-.0027,-.2467,22.3904],[.2403,0,18.6539],[-25,0,945]],
    [[-.005,.2407,18.74],[-.004,-.234,22.04],[25,0,-901],[-25,0,1850]],
    [[0,.2455,18.32],[0,-.2467,22.32],[-.2403,0,45.04],[25,0,-1802]]
  ]},
  // Flat roof levels are well below the tops of the stair enclosures.
  // 2192: flight covers the last enclosure and just under half the slab.
  // Repeat the measured profile at the other two staircase axes.
  2192:{edge:16,h:14.42,color:'#e6dfcf',wings:[[[.0055,-.0179,14.7219]]],
    rooms:{centres:[9.7,27.7,45.49],v:5.43,width:4.08,depth:4.15,top:17.42}},
  // 2201: first enclosure in the flight, further spacings in SRF1.
  2201:{edge:21,h:17.42,color:'#efdebf',wings:[[[-.001,.0037,17.5273]]],
    rooms:{centres:[9.67,27.81,45.8,63.95,81.97,100],v:4.58,width:4.14,depth:4.22,top:20.04}},
  // Hlavné námestie 20. Both photographed street fronts and the
  // independently measured aerial survive. The rear descends below
  // the street cornice, with a transverse pitch over the courtyard.
  3124:{edge:0,h:11.52,floor:8.38,customWalls:[2,3,4,5,6,7],color:'#cec3ac',wings:[
    [[.7692,-.0393,4.5573],[-.7014,.0129,23.8218]],
    [[.0333,-.6799,13.0007],[-40,0,432]],
    [[-.136,-.0363,13.3329],[45,0,-860]],
    [[0,-8,11.52]],
    [[14,-.27,-271],[0,0,11.52]]
  ]}
};

export function prepareCentreRoofs49(models){
  for(const b of models){
    const s=profiles[b.i];
    if(!s || !b.rf || b.ho?.length || b.airborneRoof || b.squareRoof)continue;
    const [x,z]=b.p[s.edge],[a,c]=b.p[(s.edge+1)%b.p.length];
    const length=Math.hypot(a-x,c-z),dx=(a-x)/length,dz=(c-z)/length;
    const u=Math.min(...b.p.map(([X,Z])=>(X-x)*dx+(Z-z)*dz));
    const v=Math.min(...b.p.map(([X,Z])=>(X-x)*dz-(Z-z)*dx));
    const wings=s.wings.map(wing=>wing.map(([a,c,h])=>[a,c,h-a*u-c*v]));
    b.centreRoof49=squareMesh(b,{edge:s.edge,eave:s.h,floor:s.floor,customWalls:s.customWalls,wings});
    if(b.i===3124 || b.i===2203)continue;
    b.h=s.h;
    if(b.i===3144)b.r='roofSlate';
    if(s.rooms)b.blockHeight=s.h;
    b.calibrated=false;
    b.estimate={source:'airborne',h:s.h};
    b.surveyRidge=Number(b.centreRoof49.top.toFixed(2));
    b.rise=Number((b.surveyRidge-b.h).toFixed(2));
    b.rf={m:s.rooms?'flat':'hip'};
  }
}

export function renderCentreWall49(b,i){
  return !!b.centreRoof49?.customWalls?.includes(i);
}

export function renderCentreRoof49(b,builder,yTop,key,color){
  const profile=b.centreRoof49;
  if(!profile)return false;
  const s=profiles[b.i];
  drawSquareRoof(builder,{...b,squareRoof:profile,square:b.square??{color:s.color}},yTop,key,color);
  if(s.rooms){
    const {x,z,tx:dx,tz:dz,outer}=profile,origin={x,z,dx,dz};
    const u=Math.min(...outer.map(p=>p[0])),v=Math.min(...outer.map(p=>p[1]));
    const rooms=s.rooms,cap=yTop-profile.eave+rooms.top;
    for(const centre of rooms.centres){
      roofBox(builder,origin,centre+u,-rooms.v-v,yTop-.04,cap-.1,rooms.width,rooms.depth,
        'plasterClean',[.73,.69,.61]);
      roofBox(builder,origin,centre+u,-rooms.v-v,cap-.12,cap,rooms.width+.14,rooms.depth+.14,'anthraciteMetal');
    }
  }
  if(b.i===3124){
    // Reuse the measured antenna from rowRoof. Extend the foot down to
    // the new slope without emitting the former roof or gable infills.
    rowRoof({addTri(){},addQuad(k,...args){
      if(k!=='anthraciteMetal')return;
      for(let j=0;j<4;j++){
        const [x,y,z]=args[j];
        if(y<yTop+b.rise-.5)args[j]=[x,y-.52,z];
      }
      builder.addQuad(k,...args);
    }},b,yTop,key,color);
  }
  return true;
}
