import {Color} from 'three';
import {band} from './sobotkaUtilities.js';

// C 2771/104. The BU outline includes a short section at the south end.
// GKÚ Bratislava and NLC cycle 2 shows the smaller roof and its shadow.
// HRES shows a rough slab and exposed yard instead. Retain the registered
// ring, but use the main corners of BU Building.1269121 for the shell.
// Wall and ridge heights remain estimates. No wall survey or street image.
export const hall4085={
  c:'industrial',category:'industrial',h:5.6,source:'ortho_proxy',flag:'technical',
  ring:[[-1060.9,-500.2],[-1058.7,-549.6],[-1075.6,-550.3],[-1077.7,-501]],
  render:hall,
};
const shell=[[-1061.0774,-506.0483],[-1059.2129,-549.8848],[-1076.1032,-550.6022],[-1077.9644,-506.7156]];
const mix=(a,b,t)=>a.map((x,i)=>x+t*(b[i]-x));
const colour=hex=>new Color(hex).toArray();
function hall(b,builder,dem,grid){
  const [a,c,d,e]=shell;
  const eave=b.yg+.14+hall4085.h,peak=eave+3.2;
  const p=(u,v)=>mix(mix(a,c,u),mix(e,d,u),v);
  const crest=.665,low=-.04,high=1.04;
  const at=(u,v,h=0)=>{
    const [x,z]=p(u,v);
    const y=peak-(peak-eave)*Math.abs(v-crest)/(v<crest?crest:1-crest);
    return [x,y+h,z];
  };
  grid.addPolygon(shell);
  band(builder,shell,Math.min(...shell.map(v=>dem.surfaceAt(...v)))-.42,eave,'plasterClean',[.50,.49,.47]);
  for(const u of [0,1]){
    const [x,z]=p(u,0),[s,t]=p(u,1);
    const sign=u===0?-1:1;
    builder.addTri('plasterClean',at(u,0),at(u,1),at(u,crest),
      [0,0],[5.3,0],[5.3*crest,1],[sign*(z-t),0,sign*(s-x)],[.50,.49,.47],true);
  }
  const cover=(u,v,l,r,tint)=>{
    const q=[[u,l],[v,l],[v,r],[u,r]];
    const map=q.map(([a,b])=>[a*13,b*5]);
    builder.addQuad('plasterClean',...q.map(p=>at(...p)),...map,[0,1,0],colour(tint),true);
    builder.addQuad('roofSoffit',...q.map(p=>at(...p,-.06)),...map,[0,-1,0],null,true);
  };
  // The new dark surface meets the original pale one 26 m from the
  // southern gable. Two brown bands persist across all three cycles.
  cover(-.009,.589,low,crest,0x67828a);
  cover(.589,1.009,low,crest,0xe5f7f9);
  cover(-.009,.589,crest,high,0x5d777d);
  cover(.589,.86,crest,high,0xdaeff3);
  cover(.86,.893,crest,high,0x837468);
  cover(.893,.949,crest,high,0xdaeff3);
  cover(.949,.967,crest,high,0x76685c);
  cover(.967,1.009,crest,high,0xdaeff3);
  // Southern slab within the registry. Let cars and people use it.
  const pad=(u,v)=>{
    const [x,z]=mix(mix(a,e,u),mix([-1061.3122,-500.5561],[-1078.1923,-501.274],u),v);
    return [x,dem.surfaceAt(x,z),z];
  };
  for(let i=0;i<9;i++)for(let j=0;j<3;j++){
    const u=i/9,v=(i+1)/9,s=j/3,t=(j+1)/3;
    builder.addQuad('roadPlain',pad(u,s),pad(v,s),pad(v,t),pad(u,t),
      [u*4,s],[v*4,s],[v*4,t],[u*4,t],[0,1,0],i<3?[1.57,1.50,1.34]:[1.13,1.18,1.16]);
  }
}
