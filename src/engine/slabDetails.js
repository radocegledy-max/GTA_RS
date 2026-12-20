import {roofBox} from './rimava.js';

// The three L-shaped blocks on Družstevná have a transverse ridge on the
// tall wing. Each pair of upper rings is inset from its own surveyed eave.
// [plan axis, main eave, lower ridge, cross ridge, cross-wing centre]
const wings={
  2484:[.58070,-.814118,11.86,14.18,17.92,5.5],
  2486:[.587154,-.809475,12.12,14.35,17.73,44.5],
  2487:[.595736,-.803180,11.77,14.12,17.49,44.1],
};
// Eave, crest and number of stacked residential rows in SRF1 cross-sections.
const pitched={
  2603:[11.46,16.56,4,'roofTerra'],
  2629:[11.69,16.61,4,'roofTerra'],
  2985:[10.61,14.38,3,'roofTerra'],
  3341:[7.73,12.03,3,'roofTerra']
};

// Isolated vertical returns with multiple hits above the roof plane.
// Each mast is located in plan coordinates, in metres above street level.
// Dimensions of rails and brackets are estimates. Do not assign these
// heights to the inhabited part of the building.
const fittings={
  854:[.690476,-.723356,[[17.12,13.61,36.51],[18.53,11.72,36.65]]],
  2361:[.900227,.435421,[[7.92,5.92,24.34],[28.28,2.77,23.53]]],
  2380:[.434603,-.900622,[[25.9,6.51,26.14],[29.7,5.9,24.09]]],
  2381:[.643966,.765054,[[27.8,6.73,19.94],[64.37,7,21.17]]],
  2487:[.595736,-.803180,[[43.88,6.45,23.38]]],
  4045:[.730646,-.682757,[[25.9,8.94,24.17],[62.9,6.56,26.72],[99.13,9,24.62]]]
};

function axes(p,dx,dz){
  const u=Math.min(...p.map(([x,z])=>x*dx+z*dz));
  const v=Math.min(...p.map(([x,z])=>z*dx-x*dz));
  return (a,c)=>[(u+a)*dx-(v+c)*dz,(u+a)*dz+(v+c)*dx];
}

export function prepareSlabDetails(models){
  for(const b of models){
    if(b.c!=='cinziak')continue;
    const g=wings[b.i],s=pitched[b.i];
    if(g||s){
      if(g){
        const [dx,dz,h,low,high,c]=g,at=axes(b.p,dx,dz);
        const ring=(x,z,a,d)=>[at(x,z),at(a,z),at(a,d),at(x,d)];
        const main=c<10?ring(12.4,11.75,45.3,12.05):ring(4.5,11.48,37.25,11.78);
        const cross=ring(c-.14,2.14,c+.14,16.3);
        b.rf={m:'mansard',e:b.p,k:[[main,[]],[cross,[]]]};
        b.r='roofSlate';
        b.h=h;
        b.ringHeights=[low-h,high-h];
        b.surveyRidge=high;
        b.series={floors:4,pitch:2.79,sill:1.55,family:'Družstevná'};
      }else{
        const [h,peak,floors,material]=s;
        b.h=h;
        b.r=material;
        b.rf={m:'hip',e:b.p};
        b.surveyRidge=peak;
        b.series={floors,pitch:2.78,sill:1.17,
          family:[2603,2629].includes(b.i)?'Školská':'Bytový dom'};
      }
      b.rise=b.surveyRidge-b.h;
      b.estimate={source:'scan',h:b.h};
      b.calibrated=false;
    }
    const field=fittings[b.i];
    if(field)b.fittingDatum=b.h;
  }
}

export function renderSlabDetails(b,builder,base){
  // Jánošíkova 1531/16,18. Three continuous blocks directly over
  // the measured ridge, registered tile -7_-1. No extrapolation to
  // the sparse blue samples at either end or the higher scan pass.
  if(b.i===2202&&b.p.length===9&&b.rf?.m==='hip'&&b.surveyRidge===14.48){
    const [x,z]=b.p[2],[p,q]=b.p[3],L=Math.hypot(p-x,q-z);
    const frame={x,z,dx:(p-x)/L,dz:(q-z)/L};
    for(const [u,w,top] of [[12.86,2.24,15.26],[17.85,2.50,15.15],[22.58,1.22,15.04]]){
      const ridge=base+b.h+3.75;
      roofBox(builder,frame,u,-5.34,ridge-.92,ridge+(top-14.48),w,.58,
        'plasterClean',[.385,.329,.297]);
    }
  }
  // Two rectangular returns on the rear slope of Družstevná 839/8.
  // Both appear in the ortho. The cluster beyond the front eave is
  // separate from the roof and does not determine the chimney heights.
  if(b.i===3341&&b.p.length===4&&b.rf?.m==='hip'&&b.surveyRidge===12.03){
    const [x,z]=b.p[0],[p,q]=b.p[1],L=Math.hypot(p-x,q-z);
    const frame={x,z,dx:(p-x)/L,dz:(q-z)/L};
    for(const [u,v,w,d,h] of [[2.88,-7.86,.55,1.22,12.02],[13.25,-7.78,.53,1.12,12.18]]){
      const top=base+b.h+(h-7.73);
      roofBox(builder,frame,u,v,base+b.h+.14,top,w,d,'plasterClean',[.43,.39,.37]);
    }
  }
  const fit=fittings[b.i];
  if(!fit || b.fittingDatum==null)return;
  const [dx,dz,sites]=fit,at=axes(b.fittingPlan??b.p,dx,dz);
  builder.antennaPass?.(true);
  for(const [u,v,height] of sites){
    const [x,z]=at(u,v);
    const top=base+height+(b.h-b.fittingDatum);
    const foot=base+b.h+.04;
    const mount={x,z,dx,dz};
    const part=(offset,w,d,y0,y1)=>roofBox(builder,mount,offset,0,y0,y1,w,d,'anthraciteMetal');
    part(0,.115,.115,foot,top);
    if(b.i===854) {
      for(const dy of [1.01,2.18,5.16])part(0,1.04,.09,top-dy,top-dy+.11);
      for(const sign of [-1,1]) for(const dy of [.56,4.07]){
        roofBox(builder,mount,sign*.46,0,top-dy-1.79,top-dy,.25,.29,'plasterClean',[.66,.68,.71]);
      }
    }else{
      part(0,.84,.065,top-.69,top-.62);
      part(0,.53,.065,top-1.04,top-.97);
    }
  }
  builder.antennaPass?.(false);
}
