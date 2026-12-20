import {prepareHviezdoslavova,renderHviezdoslavova} from './hviezdoslavova28.js';
import {localFacade47} from './retail47.js';
import {band,cap} from './sobotkaUtilities.js';

// GKÚ Bratislava and NLC, Ortofoto_hres. Roof tints are HRES medians
// converted with sobotka_homes.tint on roofSlate. The BU peak for 5739 and the
// joint record for 4826 / 5372 constrain three of the four roofs. Other elevations are graphics estimates. There
// are no matching wall frames, so do not project stock doors or windows.
const plans={
  4293:{edge:4,rise:1.75,paint:[1.800,1.536,1.239],
    p:[[-10.1,-1209],[-15.8,-1208.4],[-15.3,-1204.6],[-13.9,-1204.7],[-13.5,-1200.8],[-4.5,-1201.9],[-5.2,-1208.9],[-10,-1208.3]]},
  5739:{edge:0,rise:2.40,paint:[2.785,2.237,1.766],second:[1.037,1.413,1.379],
    ref:'3473D297-525F-43F2-BAC8-493038099B23',
    p:[[1633.2153,1705.4837],[1643.0436,1709.8021],[1649.6997,1694.5274],[1638.2473,1689.4985],
      [1636.13,1694.3463],[1639.1934,1695.6887],[1636.8577,1701.0417],[1635.4184,1700.4099]]},
  4826:{edge:0,rise:3.2,paint:[4.029,2.827,1.807],
    p:[[-310,-377.3],[-302,-387.6],[-310.9,-397.5],[-311.3,-397.8],[-319.6,-387.9]]},
  5372:{edge:0,rise:3.2,paint:[4.082,2.865,1.861],
    p:[[-302,-387.6],[-310,-377.3],[-302.7,-369.3],[-294.8,-379.5]]},
};
const matches=(q,b)=>q && b.c==='house' && b.zbgis===q.ref && !b.ho?.length &&
  b.p.length===q.p.length && q.p.every(([x,z],i)=>b.p[i][0]===x&&b.p[i][1]===z);

const sharedRef='DBAA0ADA-14F2-4D69-85E0-0D888F7B2245';
export function prepareRoofPairs116(models){
  prepareHviezdoslavova(models);
  for(const b of models){
    const q=plans[b.i];
    if(!matches(q,b)||(b.estimate && b.estimate.ref!==sharedRef)||b.surveyRidge!=null)continue;
    b.roofPair116=true;
    b.rise=q.rise;
    b.rf={m:'gable',e:b.p};
    b.r='roofSlate';
    b.roofFinish44={key:b.r,rgb:q.paint};
    if(b.i===5739)b.h=6-(b.yg-b.y0)-q.rise;
    // Keep an identical eave and ridge on both sides of the common
    // wall on Hviezdoslavova, even though their local datums differ.
    if(b.i===5372||b.i===4826){
      // Building.343397 covers the pair (IoU .898). BU peak 10 m
      // above the lowest of the two footprints, game y0 = 1.08.
      b.h=1.08+10-b.yg-b.rise;
      b.estimate={source:'bu_group',ref:sharedRef,h:b.h};
    }
  }
}

export function renderRoofPairs116(b,builder,base,key,rgb){
  if(renderHviezdoslavova(b,builder,base,key,rgb))return true;
  const q=plans[b.i];
  if(!matches(q,b))return false;
  const south=b.i===5372,solar=b.i===4293,split=b.i===5739;
  const f=localFacade47(b,q.edge,builder,base);
  // u follows the ridge-normal direction except on 4293, where v is
  // the normal. The two Hviezdoslavova IDs share the same local origin.
  const skew=split ? .04 : solar ? 0 : .175;
  const world=(u,v)=>south?f.at(f.L-u-skew*v,v):f.at(u+skew*v,-v);
  const local=([x,z])=>{
    const a=(x-f.x)*f.a+(z-f.z)*f.c;
    const c=(x-f.x)*f.c-(z-f.z)*f.a;
    return south?[f.L-a+skew*c,-c]:[a-skew*c,c];
  };
  const middle=solar?4.46:split?5.18:6.79;
  const low=solar?-.22:split?-3.12:-.12;
  const high=solar?8.85:split?10.98:13.18;
  const side=([u,v])=>(solar?v:u)-middle;
  const y=d=>base+b.h+q.rise*(1-Math.abs(d)/(d<0?middle-low:high-middle));
  const point=([u,v],dy=0)=>{
    const [x,z]=world(u,v);
    return [x,y(side([u,v]))+dy,z];
  };
  const uv=([u,v])=>[u/3.2,v/3.2];
  const plate=(l,r,s,t,tint=rgb)=>{
    const pts=[[l,s],[r,s],[r,t],[l,t]],map=pts.map(uv);
    builder.addQuad(key,...pts.map(p=>point(p)),...map,[0,1,0],tint,true);
    builder.addQuad('roofSoffit',...pts.map(p=>point(p,-.085)),...map,[0,-1,0],null,true);
  };
  const edge=(a,c)=>{
    const A=point(a),C=point(c);
    builder.addQuad('anthraciteMetal',A,C,point(c,-.085),point(a,-.085),
      [0,0],[1,0],[1,1],[0,1],[A[2]-C[2],0,C[0]-A[0]],null,true);
  };
  // Split each wall at its intersection with the ridge. Even the
  // recessed walls then meet the appropriate roof slope exactly.
  const bottom=b.y0-.52;
  for(let i=0;i<b.p.length;i++){
    const a=b.p[i],c=b.p[(i+1)%b.p.length],d=side(local(a)),e=side(local(c));
    const steps=d*e<0?[0,d/(d-e),1]:[0,1];
    const p=(s,h)=>[a[0]+s*(c[0]-a[0]),h,a[1]+s*(c[1]-a[1])];
    const n=[a[1]-c[1],0,c[0]-a[0]],length=Math.hypot(...n);
    for(let j=1;j<steps.length;j++){
      const l=steps[j-1],r=steps[j],L=y(d+l*(e-d))-.035,R=y(d+r*(e-d))-.035;
      builder.addQuad('plasterClean',p(l,bottom),p(r,bottom),p(r,R),p(l,L),
        [l*length/3,0],[r*length/3,0],[r*length/3,(R-bottom)/3],[l*length/3,(L-bottom)/3],
        n,[.54,.52,.48],true);
    }
  }
  if(solar){
    // Nine full modules in each of two rows. Frame and mounting heights
    // are visual estimates. The rear extension stops at the west notch.
    plate(-.18,10.32,low,middle);
    plate(-1.60,-.18,3.8,middle);
    plate(-1.60,10.32,middle,high);
    const ring=[[-.18,low],[10.32,low],[10.32,middle],[10.32,high],
      [-1.6,high],[-1.6,middle],[-1.6,3.8],[-.18,3.8]];
    for(let j=0;j<ring.length;j++)edge(ring[j],ring[(j+1)%ring.length]);
    for(let j=0;j<2;j++)for(let i=0;i<9;i++){
      const u=.29+1.075*i,v=.08+j*2.08;
      for(const [g,h,col] of [[.01,.058,[.53,.61,.66]],[.071,.074,[.023,.047,.086]]]){
        const pts=[[u+g,v+g],[u+1.075-g,v+g],[u+1.075-g,v+2.08-g],[u+g,v+2.08-g]];
        builder.addQuad('plasterClean',...pts.map(p=>point(p,h)),...pts.map(uv),[0,1,0],col,true);
      }
    }
    return true;
  }
  const start=split?-.58:south?-10.68:0,end=split?17.24:south?0:14.46;
  for(const [left,right] of [[low,middle],[middle,high]]){
    if(split){
      plate(left,right,start,8.48);
      plate(left,right,8.48,end,q.second);
    }else plate(left,right,start,end);
    if(start!==0)edge([left,start],[right,start]);
    if(end!==0)edge([right,end],[left,end]);
  }
  edge([high,start],[high,end]);
  edge([low,end],[low,start]);
  if(!split){
    // Two small dark projections beside the same ridge, one per ID.
    // The soffit gauge and the amount projecting above the tiles are
    // not measured. Keep the cap just above the crest.
    const v=south?-5.45:10.72;
    const p=[[6.82,v-.31],[7.32,v-.31],[7.32,v+.31],[6.82,v+.31]].map(q=>world(...q));
    const peak=base+b.h+q.rise;
    band(builder,p,peak-.33,peak+.30,'plasterClean',[.22,.19,.175]);
    cap(builder,p,peak+.30,'anthraciteMetal');
  }
  return true;
}
