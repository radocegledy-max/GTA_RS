import {sobotka4846} from './sobotka4846.js';
import {Color} from 'three';
import {localFacade47,inset} from './retail47.js';
import {perforatedWall} from './facadePlan.js';
import {drawSection} from './industrialRoofs.js';
import {panels} from './shops52.js';

const paint=h=>new Color('#'+h).toArray();
const pale=paint('ddcec0'),trim=paint('eee9db'),grey=paint('656772'),dark=paint('4d5158');

// h is the lowest exposed eave. 2872 and 4122 stay tied to the
// calibrated registry height, 3221 and 4087 retain estimated peaks.
// For those four only the roof divisions, colour changes and fold
// positions are visible on GKÚ/NLC HRES. Their pitch is estimated.
const survey={
  1401:[18,3.8,8.16,'roofSlate'],
  2872:[4,3.06,3.69,'roofFlatWhite',211.608,5.51],
  3221:[16,5.6,7.96,'roofFlatWhite',36.623],
  4087:[8,5.6,7.96,'roofFlatWhite'],
  4122:[4,4.11,4.78,'roofFlatWhite',146.535,5.55]
};
export function prepareIndustrial54(models){
  for(const b of models){
    const s=survey[b.i];
    if(!s||b.c!=='industrial'||b.p.length!==s[0]||b.ho?.length)continue;
    const [,h,top,r]=s;
    Object.assign(b,{h,r,rf:{m:'flat'},surveyRidge:top,rise:+(top-h).toFixed(2),industrial54:true});
    if(b.i===1401){
      b.calibrated=false;
      b.estimate={source:'scan',h};
    }
  }
}

const lerp=(a,b,t)=>a.map((x,j)=>x+(b[j]-x)*t);

// E. Putru / Kpt. Šmála. The registry calls this individualResidence.
// The scan contains two different levels of eaves. Its low wings
// and the front projection remain parts of a single editable object.
function residence(b,builder,top){
  const c=panels(b,builder,top),{p,ring}=c;
  const f=localFacade47(b,13,builder,top-b.h);
  // Section origin is 4.15 m before vertex 13, V increases towards
  // edge 13. Two distinct flues rise above the shallow main hip.
  const at=(u,v)=>f.at(u-4.15,v-20.71);
  p.push(lerp(p[14],p[15],.64),at(10.27,11.98),at(11.25,4.37));
  const main=q=>q===p[19]?8.16:6.71;
  const lower=q=>q===p[20]?5.06:3.98;
  ring([4,5,20],lower);ring([5,6,20],lower);
  ring([6,7,20],lower);ring([7,4,20],lower);
  ring([9,10,11,12],q=>q===p[9]||q===p[12]?4.54:3.8);
  ring([12,13,14,18],q=>q===p[12]||q===p[18]?4.54:3.97);
  ring([4,7,8,19],main);
  ring([8,9,12,19],main);
  ring([12,18,19],main);
  ring([18,15,16,17,0,1,2,3,4,19],main);
  c.close();
  for(const [u,v,h] of [[9.93,11.92,10.48],[4.05,11.38,8.93]]){
    const x=u-4.15,z=v-20.71;
    f.box(x-.36,x+.36,6.53,h,z-.41,z+.41,pale);
    f.box(x-.42,x+.42,h,h+.11,z-.47,z+.47,dark);
  }
  // Existing lower windows in 1401_0 and _2 come from the rectified
  // photos. The upper panes and their spans are from SRF1, not copies.
  for(const [edge,l,r,s,t] of [[0,.45,1.81,4.71,5.97],[2,.53,1.48,4.52,5.63],[16,1.04,1.99,4.46,5.65]]){
    const g=localFacade47(b,edge,builder,top-b.h);
    g.box(l,r,s,t,-.03,.095,trim);
    g.face(l+.063,r-.063,s+.08,t-.08,.103,undefined,'winGlassModern');
    g.box(l-.043,r+.043,s-.082,s,.01,.17,grey);
  }
  return true;
}

export function renderIndustrialRoof54(b,builder,top,key,rgb){
  if(!b.industrial54)return false;
  if(b.i===1401)return residence(b,builder,top);
  if(b.i===4087){
    const c=panels(b,builder,top),{p,ring}=c;
    p.push(lerp(p[3],p[4],.232));
    ring([1,2,3,8],5.6,'roofBitumen');
    ring([0,1,6,7],5.6,'roofBitumen');
    ring([1,8,4,5,6],7.96);
    c.close();
    return true;
  }
  const [,low,peak,,angle,ridge]=survey[b.i];
  const points=b.i===3221?[[0,low],[7.34,6.02],[7.34,6.47],[14.13,peak],[20,6.61]]
    :[[0,low],[ridge,peak],[100,low]];
  if(b.i===4122){
    // The thin darker crest strip is continuous except for the
    // short interruptions visible at 6, 8 and 13 metres.
    const f=localFacade47(b,0,builder,top-b.h);
    for(const [l,r] of [[1.82,4.92],[5.41,7.64],[8.46,12.88],[13.46,27.18]])
      f.box(l,r,peak-.055,peak+.036,-5.7,-5.33,grey);
  }
  return drawSection(b,builder,top,key,rgb,{angle,points});
}

// Two dark garage-size openings on the low wing. The scan does
// not establish access to the interior. Both doors remain shut.
export function renderIndustrialFace54(b,i,builder,base,dem){
  if(b.i===6092)return sobotka4846(b,i,builder,base,dem);
  if(b.i===6346&&b.c==='industrial'&&i===0&&!(b.f?.[i]&1)){
    // Sobôtka 34. Both passes give the same run of openings after
    // alignment along the facade. The second pass is displaced by
    // about 1.65 m laterally and 5 m vertically. Use one trace only,
    // from the lower pass, relative to the measured parapet.
    const f=localFacade47(b,i,builder,base),{x,z,a,c,n,L}=f;
    const windows=[5.55,8.68,10.19,11.74,13.3,19.77,21.21,22.72,24.24,25.79,27.23];
    const cells=windows.map(x=>({l:x-.35,r:x+.35,b:1.75,t:3.47}));
    for(const [l,r] of [[.74,3.54],[15.48,18.16],[29.24,31.63]])
      cells.push({l,r,b:dem.surfaceAt(...f.at((l+r)*.5,0))-base-.04,t:3.49,kind:'gate'});
    perforatedWall(builder,[x,z],[a,c],n,L,base,-3,b.h,cells,paint('d1967c'));
    for(const s of cells){
      inset(f,s,b.i);
      if(s.kind==='gate'){
        f.face(s.l,s.r,s.b,s.t,-.107,dark);
        const mid=(s.l+s.r)/2;
        f.face(mid-.024,mid+.024,s.b,s.t,-.094,grey);
      }
    }
    return true;
  }
  if(b.i!==1401||!b.industrial54||i!==10||b.f?.[i]&1)return false;
  const f=localFacade47(b,i,builder,base),{x,z,a,c,n,L}=f;
  const cells=[[.41,3.29],[4.27,7.25]].map(([l,r])=>({l,r,
    b:dem.surfaceAt(...f.at((l+r)*.5,0))-base-.04,t:2.96,kind:'gate'}));
  perforatedWall(builder,[x,z],[a,c],n,L,base,-3,b.h,cells,pale);
  for(const s of cells){
    inset(f,s,b.i);
    f.face(s.l,s.r,s.b,s.t,-.107,dark);
    for(let k=1;k<7;k++){
      const y=s.b+(s.t-s.b)*k/7;
      f.face(s.l,s.r,y,y+.025,-.091,grey);
    }
  }
  return true;
}
