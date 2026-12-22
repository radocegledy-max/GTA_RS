// SRF1 profiles in metres above the same street datum as the renderer.
// The wall plate and the very top of a rooftop room are different surfaces.
// Never promote an isolated antenna or the duplicate Malohontská pass to a
// residential floor. Original cadastral polygons remain on the parent object.
function plate(b,h,floors,pitch,sill,crest=null) {
  b.h = h;
  b.calibrated = false;
  b.estimate = {source:'scan',h};
  b.series = {...b.series,floors,pitch,sill};
  b.rf = {m:crest ? 'hip':'flat',e:b.p};
  if (crest) {
    b.surveyRidge=crest;
    b.rise=crest-h;
    b.r='roofSlate';
  }
}

// U,V are the orthogonal axes of the longest wall and its left normal.
// Room footprints come from short perpendicular faces in the scan, with
// the hidden side completed parallel to the visible side.
function rooms(b,dx,dz,specs) {
  const u0 = Math.min(...b.p.map(([x,z])=>dx*x+dz*z));
  const v0 = Math.min(...b.p.map(([x,z])=>dx*z-dz*x));
  b.series = {...b.series,rooms:specs.map(([u,v,w,d,top,tip])=>({
    x:(u0+u)*dx-(v0+v)*dz, z:(u0+u)*dz+(v0+v)*dx, dx,dz,w,d,
    rise:top-b.h-.42, aerial:tip ? tip-top : undefined
  }))};
}

// A wing is a rendering section of one object. Keep the parent identifier,
// base elevation and wall finish. Mark every internal joint as a party wall.
function wing(b,p,f,h,floors,pitch,sill,edges={},crest=null) {
  const part = {i:b.i,c:b.c,w:b.w,x:b.x,r:b.r,y0:b.y0,yg:b.yg,p,f,series:{edges}};
  plate(part,h,floors,pitch,sill,crest);
  part.blockHeight=h;
  return part;
}
const grid=(centres,width)=>({windows:centres.map(x=>[x,width]),balconies:[]});
const between=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);

function mlynska(b) {
  // 2796 and 3128 share a 15.99 m wall. The two 4-storey sections meet
  // at nearly the same world Y. On 2796 the long side drops sharply at
  // U=16.1 and U=32.0. Its one-storey links have separate measured tops.
  const p=b.p, cut=between(p[5],p[6],.504);
  plate(b,12.56,4,3.14,1.31);
  // Only the bottom of p[7]–p[1] adjoins the link. At the upper
  // levels t_0_5 has four paired recesses across the exposed wall.
  const side={...grid([1.76,5.75,9.74,13.73],1.36),noDoor:true};
  // Registered photo 1776945887.955116 spans both sections of p[5]–p[6].
  // There is no door in the first gap between the three window axes.
  const exposed={...grid([3.12,7.94,12.76],1.51),noDoor:true};
  const main=wing(b,[p[1],p[2],p[3],cut,p[6],p[7]],[1,1,1,2,1,0],
    b.h,4,3.14,1.31,{3:exposed,5:side});
  // The fifth tall light is followed by two short panes, then one
  // more full-height light. The short pair has its own raised sill.
  const low={...grid([1.13,3.38,5.64,7.88,10.13,11.83,12.77,14.59],.79),noDoor:true};
  low.windows[5][1]=low.windows[6][1]=.54;
  const west=wing(b,[p[3],p[4],p[5],cut],[0,1,2,1],
    3.06,1,2.95,1.04,{2:low});
  const east=wing(b,[p[0],p[1],p[7],...p.slice(8)],[1,1,0,2,0,1,2,2,2],
    3.22,1,3.2,.73,{},5.2);
  east.mlynska78=true;
  east.r='roofChurchTerra';
  b.surveyWings=[main,west,east];
}

function cerencianska(b) {
  // The return of the trade building is a single low wing, not a fifth
  // row of offices. Main hip slopes run between Y=13.45 and 15.8.
  const p=b.p;
  plate(b,13.45,4,3.01,2.12,15.8);
  const main=wing(b,p.slice(1,10),[0,2,2,0,0,0,2,0,1],
    b.h,4,3.01,2.12,{1:grid([2,5.63,9.26,12.89,16.52,20.15,23.78,27.41,31.04,34.67],2.08)},15.8);
  const annex=wing(b,[p[0],p[1],p[9],p[10],p[11]],[0,1,2,0,0],5.08,1,3.1,1.72);
  annex.r='roofBitumen';
  b.surveyWings=[main,annex];
}

export function prepareApartmentSections(models) {
  for(const b of models) {
    if(b.c!=='cinziak')continue;
    switch(b.i) {
      case 2796: mlynska(b); break;
      case 4093: cerencianska(b); break;
      case 3128:
        // The end-wall pass repeats both street and coping ~4.5 m
        // higher. Only two stair housings cast shadows in GKÚ 2024.
        plate(b,12.62,4,3.06,1.15);
        rooms(b,.49101,-.87115,[[2.55,7.88,4.88,7.54,16.5],
          [26.11,7.93,5.14,7.62,16.5,20.92]]);
        break;
      case 2587:
        // Two almost identical 4 m service cores. The east aerial is the
        // only narrow point group over 21 m, not a seventh storey.
        plate(b,16.95,6,2.77,1.05);
        rooms(b,.80492,.59339,[[12.14,8.67,3.98,4.13,20.17],
          [30.07,8.86,3.93,4.16,20.01,24.01]]);
        break;
      case 5065:
        rooms(b,-.815,-.57945,[[5.47,9.43,2.63,3.41,18.91]]);
        break;
      case 2202:
        // Photograph 2202_2 and the registered rear wall both show three
        // rows under a continuous low eave. Returns slope in at both ends.
        plate(b,10.73,3,3.13,1.93,14.48);
        b.r='roofTerra';
        break;
      case 2383:
        // Taller glazed ground floor and a single upper row in the photos
        // of both returns. Keep the previous measured flat parapet.
        b.series={...b.series,floors:2,pitch:3.98,sill:1.28};
        break;
    }
  }
}
