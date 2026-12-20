import {roofBox} from './rimava.js';

// 4620 (RS_2383). Use the same coordinates as the SRF1 sections in
// scripts/service4620_runs.py, measured from the first end on edge 2.
// The shorter end lies inside the supplied outline. Retain the original
// plan for the record and change the visible geometry and collider together.
const dx=.65079137,dz=.7592566;
export function serviceEnd4620(b,edges){
  const p=b.source4620??b.p;
  if(b.zbgis||b.square||b.ho?.length||p.length!==8)return;
  const [x,z]=p[2];
  const u=([a,c])=>(a-x)*dx+(c-z)*dz;
  if(Math.abs(x+384.1)>.05||Math.abs(z-76.4)>.05||Math.abs(u(p[5])-39.64)>.06)return;
  const end=(i,j)=>p[i].map((a,k)=>a+(p[j][k]-a)*(u(p[i])-36.85)/(u(p[i])-u(p[j])));
  b.source4620=p;
  b.p=p.slice();
  b.p[4]=end(4,3);
  b.p[5]=end(5,6);
  // Wall 5 is read in the opposite direction. Keep the two registered
  // window centres fixed on the map when its starting corner moves.
  const cut=Math.hypot(p[5][0]-b.p[5][0],p[5][1]-b.p[5][1]);
  edges[5].windows=edges[5].windows.map(([a,w])=>[a-cut,w]);
  // New end wall, identified by two separate strips of recessed returns
  // with a solid band between them. There is no photo key for this side.
  edges[4]={windows:[[1.46,2.32],[4.32,2.36],[6.98,2.08],[9.36,1.26]],balconies:[]};
}

export function roof4620(b,builder,base){
  const [x,z]=b.p[2],frame={x,z,dx,dz};
  const dark='anthraciteMetal',light='roofFlatWhite';
  const zero=base+b.h-8.06;
  const box=(u,v,lo,hi,w,d,key=light)=>roofBox(builder,frame,u,v,zero+lo,zero+hi,w,d,key);
  // GKÚ Bratislava / NLC orthomosaic and the raised ends in pass 24.
  // The second unit has the same T plan. Its hidden height is inferred.
  for(const u of [11.53,23.72]){
    box(u,5.84,8.10,8.52,3.54,.59,dark);
    for(const dir of [-1,1])box(u+dir*1.04,5.84,8.5,9.43,1.14,.55);
    box(u,5.47,8.46,9.28,.6,1.34,dark);
    box(u,5.47,9.27,9.49,.47,1.42);
  }
  // Narrow head on the front projection and return onto the flat roof.
  // The rectangular sections approximate the outside of the housings.
  box(19.08,-.57,8.10,9.88,1.46,1.39);
  box(19.08,-.57,9.86,9.99,1.54,1.46,dark);
  box(19.35,.72,8.12,9.21,.56,1.33);
  box(19.21,-1.08,9.99,10.16,.71,.29);
  // A separate upright and crosspiece above the west end are resolved
  // by 25 and 43 independently. Do not count these as another floor.
  builder.antennaPass?.(true);
  box(2.24,8.12,8.10,9.44,.68,.67,dark);
  box(2.24,8.12,9.43,10.10,.79,.51);
  box(2.03,7.84,8.10,12.95,.16,.17,dark);
  box(2.39,7.75,12.69,12.99,.92,.35);
  box(2.71,7.55,12.58,12.89,.25,.23,dark);
  box(33.91,6.43,8.10,10.37,.17,.13,dark);
  builder.antennaPass?.(false);
}
