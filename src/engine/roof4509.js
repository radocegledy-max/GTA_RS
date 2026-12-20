import {band} from './sobotkaUtilities.js';
import {housePitch62} from './houseSections.js';

// Tomášová C 313/4, Building.56627. GKÚ/NLC HRES export, 36 m at
// 432 px from (-1110, 373). Keep the plan and the collision hull at
// ground level. The pale roof extends much further to the southwest.
// SRF1 only sees a small patch of the south hip. The common eave,
// unseen ridge levels and the junction at the re-entrant corner are
// estimates. There is no clear ground view to place any openings.
const vertices=[
  [321,277,0],[158,98,0],[53,194,0],[111,258,0],[145,227,0],
  [140,325,0],[257,330,0],[258,277,2.05],[151,168,2.16],
  [199,277,2.15],[226,248,2.19],[113,202,1.76],
];
const faces=[
  [7,10,9],[0,1,8],[0,8,10],[0,10,7],[0,7,6],[6,7,9],
  [6,9,5],[5,9,4],[4,9,10],[4,10,8],
  [8,11,4],[3,4,11],[2,3,11],[2,11,1],[1,11,8],
];
export const roof4509={
  c:'garage',category:'ancillary',source:'model',flag:'ortho_bu',h:3.1,
  ring:[[-1084.2,395.4],[-1096.9,381.5],[-1101.1,385.4],[-1096.6,390.2],
    [-1097,398.3],[-1088.9,398.7],[-1088.4,399.3]],
  evidence:'Tomášová, súp. č. 4509 · svetlá členitá strecha s presahom na juhozápade. Sken zachytil iba malú časť južnej strechy. Výšky a účel stavby sú neisté.',
  render(b,builder,dem,grid){
    const y=b.yg+.14+roof4509.h+(b.h-2.9);
    const points=vertices.map(([u,v,rise])=>[-1110+u/12,y+rise,373+v/12]);
    grid.addPolygon(b.p);
    band(builder,b.p,Math.min(...b.p.map(p=>dem.surfaceAt(...p)))-.4,y,'plasterClean',[.66,.61,.52]);
    // Close the soffit at the common eave instead of extending the
    // walls across the covered part of the yard.
    const bottom=points.slice(0,7).map(([x,,z])=>[x,y-.095,z]);
    band(builder,bottom.map(([x,,z])=>[x,z]),y-.095,y,'roofSoffit',[.55,.47,.36]);
    for(const f of faces){
      const tri=f.map(i=>points[i]);
      housePitch62(builder,'roofSand4509',null,...tri);
      const under=tri.map(([x,,z])=>[x,y-.095,z]);
      builder.addTri('roofSoffit',...under,...under.map(([x,,z])=>[x/3,z/3]),[0,-1,0],[.64,.58,.50],true);
    }
  }
};
