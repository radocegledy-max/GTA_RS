// ZBGIS BAE9DA6B-3A03-423E-B12D-8ED7856092F5, Tomášová C 833/141,
// corresponding to OSM 88543222. The site use comes from the local user.
// The scan predates or does not show the current fit-out. Keep the current
// use in metadata. Do not mask the surveyed doors with synthetic signage.
export function prepareWestRestaurant(models) {
  const b=models.find(m=>m.i===5942);
  if (!b) return;
  b.c='commercial';
  b.use='commerceAndServices';
  b.restaurant=true;
  b.w='plasterClean';
  b.r='roofFlatWhite';
  b.x='#d3d4d2';
  b.l=1;
}

const up=[0,1,0], down=[0,-1,0];
const neg=v=>v.map(x=>-x);
const length=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const render=[.64,.66,.66], reveal=[.34,.35,.34], red=[.235,.042,.058];
const metal='anthraciteMetal', glass='shopGlass', stone='plinthArch';
const source='6A9061C8-18FD-40C8-AC6C-F7535BE19FEF';

// Building.2419487, adjoining the restaurant on C 833/142 and C 833/143.
// This independent BU polygon shares two nodes with #5942. Rejecting
// near neighbours during the original import omitted the entire hall.
// Preserve the original footprint and the established editor IDs.
const footprint=[[-1832.8447,-92.5086],[-1839.3798,-85.4231],[-1826.2581,-73.2235],
  [-1819.4889,-80.2436],[-1828.2781,-88.2938]];
export function addWestHall(models,raw,dem) {
  const i=6536;
  if(raw.length<i || (raw[i] && raw[i].zbgis!==source) ||
     models.some(m=>m.i===i || m.zbgis===source))return;
  const neighbour=models.find(m=>m.i===5942);
  if(!neighbour || neighbour.p?.length!==5 || length(neighbour.p[1],footprint[0])>.001 ||
     length(neighbour.p[2],footprint[4])>.001)return;
  const p=footprint.map(q=>q.slice());
  const round=v=>Math.round(v*1000)/1000;
  const ground=p.map(q=>dem.heightAt(...q)),y0=round(Math.min(...ground));
  const yg=round(ground.reduce((sum,y)=>sum+y,0)/p.length);
  // ZBGIS peak is 6.00 m above the lowest point on the perimeter.
  const h=round(6-(yg-y0)-.42);
  raw[i]={p,t:'industrial',h:6,n:'',zbgis:source};
  models.push({i,c:'industrial',p,f:[2,0,0,0,1],w:'plasterClean',x:'#cdcecc',
    r:'roofFlatWhite',rf:{m:'flat'},h,yg,y0,l:0,calibrated:true,zbgis:source,
    referenceHeight:h,westHall:true});
}

// Each aperture has its own reveals. The intervals for 5942 are measured
// on the rectified views 5942_3 and 5942_0 and checked in SRF1. Door
// leaves and mullion profiles are modelled, not textures from the photo.
// Coordinates in metres, left and right from the start of the BU edge.
const light=(l,r,s,h,n)=>({l,r,s,h,n});
const door=(l,r,h,n)=>({l,r,h,n,solid:true});
const fronts=[
  [light(.05,5.19,4.14,4.68,9),light(6.11,14.01,3.43,4.64,6)],
  [],[],
  [door(1.71,3.13,2.44,1),light(4.84,9.64,1.84,2.36,5),
    door(9.81,12.32,2.35,2),light(12.45,15.46,1.84,2.36,3),
    light(4.84,15.46,2.52,4.85,10),light(15.96,18.19,1.82,2.29,2),
    light(15.96,18.19,4.18,4.84,2)],
  // End return. A short upper light and red bay are visible in SRF1.
  [light(.63,3.09,4.46,5.08,1),door(5.65,8.94,3.48,2)]
];
// Only the narrow dark band above the parking-side opening of the second
// hall is clear. The vehicle obscures the lower returns. Do not extrapolate
// either a doorway or a through route there.
const hallFront=[light(4.05,8.18,4.24,4.91,1)];

export function buildWestRestaurant(b,builder,dem) {
  const wing=!!b.westHall;
  const street=b.yg+.14;
  const scale=b.h/(wing?b.referenceHeight??b.h:5.474);
  const level=y=>street+(y>0?y*scale:y);
  const parapet=(b.h+.42)/scale;
  const centre=b.p.reduce(([a,c],[x,z])=>[a+x/b.p.length,c+z/b.p.length],[0,0]);
  const paint=(material)=>Array.isArray(material)?['plasterClean',material]:[material,undefined];
  function face(material,a,b,c,d,normal) {
    const [key,rgb]=paint(material);
    const w=length(a,b)/2.8,h=length(d,a)/2.8;
    builder.addQuad(key,a,b,c,d,[0,0],[w,0],[w,h],[0,h],normal,rgb,true);
  }
  b.p.forEach(([x,z],edge)=>{
    const [xx,zz]=b.p[(edge+1)%b.p.length];
    const L=Math.hypot(xx-x,zz-z);
    const t=[(xx-x)/L,0,(zz-z)/L], n=[-t[2],0,t[0]];
    const pt=(u,y,d)=>[x+t[0]*u+n[0]*d,level(y),z+t[2]*u+n[2]*d];
    const ground=u=>{
      const [a,,c]=pt(u,0,.24);
      return ((dem?.surfaceAt?.(a,c)??street)-street+.03)/scale;
    };
    function panel(m,l,r,bottom,top,d=0) {
      if(r<=l || top<=bottom)return;
      face(m,pt(l,bottom,d),pt(r,bottom,d),pt(r,top,d),pt(l,top,d),n);
    }
    function box(m,l,r,bottom,top,back,front) {
      if(r<=l || top<=bottom)return;
      const a=pt(l,bottom,front), c=pt(r,bottom,front), d=pt(r,top,front), e=pt(l,top,front);
      const f=pt(l,bottom,back), g=pt(r,bottom,back), h=pt(r,top,back), i=pt(l,top,back);
      face(m,a,c,d,e,n);
      face(m,g,f,i,h,neg(n));
      face(m,f,a,e,i,neg(t));
      face(m,c,g,h,d,t);
      face(m,e,d,h,i,up);
      face(m,f,g,c,a,down);
    }

    const bays=wing?(edge===0?hallFront:[]):fronts[edge];
    const floor=b.y0-street-2;
    const finish=wing?[.62,.63,.63]:edge===2?[.75,.74,.72]:render;
    const openings=bays.map(s=>({...s,low:s.s??Math.max(-.35,Math.min(.4,ground((s.l+s.r)/2)))}));
    // Cut the plaster at every sill and head, including where a band runs
    // above several independent openings. Shared wall drawn once by #5942.
    if(wing&&edge===4) {
      // Keep the side closed in the standalone editor and after a height
      // override. Recess just the contact surface to avoid co-planar faces.
      panel(finish,0,L,floor,parapet-.105,-.018);
      box(metal,0,L,parapet-.105,parapet,-.18,-.018);
    }else{
      const cuts=[...new Set([floor,.19,parapet,...openings.flatMap(o=>[o.low,o.h])])].sort((a,b)=>a-b);
      for(let j=1;j<cuts.length;j++) {
        const lo=cuts[j-1],hi=cuts[j];
        const wall=hi<=.19?stone:finish;
        let x=0;
        for(const o of openings.filter(o=>o.low<hi && o.h>lo).sort((a,b)=>a.l-b.l)) {
          panel(wall,x,o.l,lo,hi);
          x=o.r;
        }
        panel(wall,x,L,lo,hi);
      }
    }
    for(const {l,r,low,h,n:parts,solid} of openings) {
      for(const u of [l,r]) {
        const [a,c]=u===l?[0,-.17]:[-.17,0];
        face(reveal,pt(u,low,a),pt(u,low,c),pt(u,h,c),pt(u,h,a),u===l?t:neg(t));
      }
      face(reveal,pt(l,h,-.17),pt(r,h,-.17),pt(r,h,0),pt(l,h,0),down);
      box(solid?stone:metal,l,r,low-.04,low+.02,-.18,solid?.09:.048);
      if(solid){
        panel(metal,l,r,low,h,-.166);
        for(let k=0;k<parts;k++){
          const a=l+(r-l)*k/parts,d=l+(r-l)*(k+1)/parts;
          panel(red,a+.014,d-.014,low+.02,h-.02,-.142);
        }
        const u=parts===2?(l+r)/2-.16:r-.21;
        box([.27,.28,.29],u,u+.125,low+.99,low+1.025,-.143,-.081);
      }else{
        panel(glass,l,r,low,h,-.166);
        const frame=!wing&&edge===3&&parts===10?[.52,.53,.54]:reveal;
        for(let k=0;k<=parts;k++){
          const u=l+k*(r-l)/parts;
          box(frame,u-.021,u+.021,low+.02,h,-.165,-.081);
        }
        for(const y of [low+.034,h-.015])box(frame,l,r,y-.021,y+.015,-.165,-.07);
      }
    }
    if(!wing&&edge===3) {
      // The textured strip is confined to the return at the right.
      panel([.42,.43,.42],18.3,L,.19,parapet-.23,.007);
      box(reveal,4.74,15.52,2.39,2.46,-.01,.102);
    }
    if(!wing&&edge===0) {
      box(reveal,.04,5.27,3.32,3.42,-.01,.18);
      box(reveal,6,14.14,3.29,3.39,-.01,.14);
    }

    // Flat roof, recessed deck, metal coping, and continuous shadow line.
    const deck=b.h/scale-.009, cap=parapet-.105;
    const a=pt(0,deck,0), c=pt(L,deck,0), d=[centre[0],level(deck),centre[1]];
    const uv=([x,,z])=>[x/5,z/5];
    builder.addTri('roofFlatWhite',a,c,d,uv(a),uv(c),uv(d),up);
    if (wing && edge===4)return;
    box(metal,-.045,L+.045,cap,parapet,-.21,.06);
    box(reveal,0,L,deck,cap,-.17,-.01);
    box(metal,0,L,cap-.12,cap-.085,-.006,.032);

  });
}
