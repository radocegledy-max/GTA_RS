// SRF1 roof sections, fitted in the principal frame of each cadastral plan.
// Parapet Y (city datum excluding the common 14 cm base offset), height
// above parapet, width, depth, estimated sRGB of the core, [X,Z,Ux,Uz],
// [centre along U, front along V] per machine room. Dimensions in metres.
// Use the continuous wall edge, excluding masts and isolated scan returns.
// Upper walls are inset where scan and plan disagree at the shaft returns.
// 929 lacks distinct roof-room returns. The setback on 2377 is
// independent of this lift-room series and retains the BU wall height.
import {renderDob126} from './dobPenthouse126.js';
const roofs={
  // Športová 1539. Edge 20 local u is directed west. The first
  // room is supported by 188 high returns. Only two on the next one.
  602:[22.79,2.42,3.68,2.55,"d7ccc4",[-727.8,-45.2,-.7637645,.645495],[[9.61,-5.06]]],
  850:[24.7,2.56,4.35,4.6,"a75167",[-1474.071,136.813,0.7256239,0.6880916],[[9.2,1.56],[23.56,1.44],[37.94,1.17],[56.15,1.16],[70.59,1.21],[85.02,1.9]]],
  853:[24.42,1.98,4.6,3.2,"a84250",[-1312.104,130.211,0.7288481,0.6846755],[[9.72,4.56],[24.08,4.68],[42.03,4.51]]],
  854:[24.71,2.81,4.35,4.8,"994555",[-1498.097,134.43,0.6904757,-0.7233555],[[13.19,4.05],[31.14,3.81],[45.61,3.82],[63.86,4.0],[78.27,4.4]]],
  855:[24.1,2.05,4.65,4.3,"a4435a",[-1373.092,254.919,0.6931087,-0.7208331],[[9.97,1.59],[24.27,1.43],[42.51,1.04],[56.85,0.82],[75.06,1.08],[89.46,1.15],[103.83,1.14]]],
  856:[24.27,2.36,4.4,3.7,"c6bfc2",[-1399.115,63.203,0.7244968,0.6892782],[[9.64,5.13],[24.06,5.2],[38.41,4.94],[56.63,4.95],[71.06,4.99],[85.42,5.05]]],
  857:[18.55,3.17,4.15,3.8,"c49787",[-1407.991,168.965,0.3290755,-0.9443036],[[11.73,4.77],[29.75,4.55]]],
  927:[25.81,3.2,4.9,5.1,"cb654d",[-1579.615,232.614,0.6896552,0.7241379],[[9.31,5.52],[23.72,5.14],[38.12,4.4],[56.28,3.83],[70.69,3.26],[85.02,2.87],[99.47,2.41]]],
  928:[25.98,2.34,4.7,5.1,"df9f55",[-1682.358,108.648,0.7181246,0.6959146],[[8.74,5.19],[23.13,5.21],[37.48,5.34],[55.6,4.31],[70.06,5.24],[88.0,5.53]]],
  929:[28.01,0,0,0,"",[-1759.338,142.947,0.7328454,0.6803952],[]],
  930:[25.59,3.07,4.6,4,"a34e5e",[-1636.596,269.482,0.7140356,0.7001094],[[9.11,1.15],[23.43,1.23],[41.63,1.26],[55.99,1.32],[74.19,1.72],[88.55,1.72],[106.71,1.77],[121.17,1.9]]],
  931:[26.47,1.84,4.7,5.1,"ac5e6f",[-1679.37,232.805,0.6965809,-0.7174783],[[10.0,1.75],[24.32,1.71],[42.52,1.69],[56.92,1.49]]],
  932:[26.25,2.43,4.65,4,"c9c4c6",[-1749.43,129.922,0.70114,-0.7130237],[[11.67,4.6],[26.13,4.42],[40.37,2.98]]],
  933:[25.59,2.79,4.6,4,"aa454f",[-1661.777,267.578,0.6900753,-0.7237375],[[14.88,4.32],[32.78,4.51],[47.26,4.48],[65.42,4.53],[79.88,4.85],[94.3,4.95]]],
  935:[25.81,1.62,4.75,5,"cf9979",[-1449.74,235.291,0.7207273,0.6932187],[[10.14,5.56],[24.57,5.32],[42.57,5.25]]],
  936:[25.81,2.96,4.7,4.45,"d49358",[-1522.817,374.943,0.6798349,-0.7333652],[[9.69,1.4],[24.03,1.45],[42.23,1.66],[56.61,1.65],[74.73,1.7],[89.16,1.8],[107.36,1.7],[121.65,1.82]]],
  945:[16.74,2.36,4.3,3.65,"b74c51",[-1239.244,276.505,0.4359992,-0.8999471],[[8.93,5.28],[26.82,5.58]]],
  1276:[25.65,0.82,3.9,2.1,"a2c6ec",[-712.806,201.394,0.8239525,0.5666588],[[10.16,2.53],[24.48,2.65],[42.56,2.67]]],
  1277:[25.22,1.16,3.9,2.1,"a6c8e8",[-673.624,228.42,0.8239199,0.5667063],[[9.38,2.63],[27.44,2.52],[41.79,2.6]]],
  2358:[13.56,1.98,4.05,4,"b4b4ac",[-578.4,409.9,0.8970733,0.4418818],[[9.77,2.41],[27.96,2.41]]],
  2361:[13.32,1.9,4.05,4,"d7b49b",[-481.0,457.3,0.9002268,0.4354213],[[10.05,2.45],[27.96,2.45]]],
  // v54: 18.82 was the height above the street, not the datum Y, so the
  // block stood 22.5 m high. Airborne scan: deck 18.8 m, parapet 19.0–19.2 m
  // above the street (lift room 21.3–22.7 m); the stored street base is -4.09.
  2374:[15.13,2.81,4.1,4.1,"bbc5d4",[-75.913,342.494,0.4190582,-0.9079594],[[6.97,5.88]]],
  // Dobšinského 44/46: eight rows, rim 26.41 m above base plus
  // 2.30 m of plant to the BU maximum 28.71 m. The sparse second
  // east-wall pass is displaced upwards by another 3.33 m.
  2376:[20.46,2.3,4.05,4.05,"e3c2a8",[-268.0,657.2,0.0079997,-0.999968],[[9.6,3.12],[27.7,3.12]]],
  2380:[13.48,1.92,4,4,"d4d7e3",[-288.1,768.8,0.4346026,-0.9006223],[[9.97,3.25],[27.92,3.25]]],
  // The upper return repeats the entire frontage AND the road 4.5–5.1 m
  // higher. Use the pass matching the terrain, keeping both roof rooms.
  2794:[8.13,2.77,4.86,6.7,"b8bfca",[-25.8,432.7,0.4914422,-0.8709102],[[18.45,5.1],[42.25,5.1]]],
  3330:[33.58,2.52,8.6,4.45,"cbcdd7",[596.597,3.412,0.8216589,0.5699796],[[12.4,1.96]]],
  4045:[16.04,1.88,3.92,3.96,"c2c6d1",[-776.076,-194.69,0.7306456,-0.6827569],[[10.24,4.39],[28.28,5.59],[46.23,6.8],[64.9,3.2],[83.0,4.44],[101.2,5.76],[119.13,6.87]]],
};

// The red sheet metal on Malohontská flares out by 0.30–0.35 m
// per vertical metre. The two passes are offset by 4–5 m, including the
// pavement. Match lower-pavement returns to the street in the DEM.
// [lower crease, upper fold] above local street, independent of room data.
const folded={
  2229:[19.11,20.56],2230:[19.14,20.93],2231:[19.12,20.58],
  2232:[19.59,21.18],2233:[19.43,21.05],
};
// P. Hostinského 1037 has a continuous central ridge and two slopes.
// Česká 3457 has a steeper roof. Use the measured street-facing slope
// for the less visible rear. Values are eaves and ridge above local street.
const pitched={2321:[14.92,17.51,'roofTerra'],944:[17.24,21.22,'roofSlate']};

export function prepareBlockRoofs(models){
  for(const b of models){
    if(b.c!=='cinziak'||(b.series&&!b.blockRoof)||b.surveyRidge||b.zbgis||!Number.isFinite(b.yg))continue;
    const profile=pitched[b.i]??folded[b.i];
    if(profile && b.rf?.m===(b.i===944 || b.foldedRim?'flat':'mansard')){
      const [h,crest,material]=profile;
      b.h=b.blockHeight=h;
      b.estimate={h,source:'scan'};
      b.calibrated=false;
      if(material){
        b.r=material;
        b.rf={m:'hip',e:b.p};
        b.rise=Number((crest-h).toFixed(2));
        b.surveyRidge=crest;
      }else{
        b.r='roofBitumen';
        b.rf={m:'flat'};
        b.foldedRim=crest-h;
      }
      continue;
    }
    const row=roofs[b.i];
    if(!row || b.rf?.m!=='flat')continue;
    const [level,rise,width,depth,paint,frame,rooms]=row;
    b.h=Number((level-b.yg-.42).toFixed(2));
    b.blockHeight=b.h;
    b.estimate={h:b.h,source:'scan'};
    b.calibrated=false;
    const tint=paint.match(/../g)?.map(c=>((parseInt(c,16)/255+.055)/1.055)**2.4);
    b.blockRoof={rise,width,depth,tint,frame,rooms};
  }
}

// Keep the local editor's eave adjustment and the lift rooms in sync.
// Each shell begins directly on the flat deck and has a closed coping.
export function renderBlockRoof(b,builder,base){
  if(b.series?.dob126&&b.rf?.m==='flat')return renderDob126(b,builder,base+b.h);
  if(b.foldedRim && b.rf?.m==='flat')renderFold(b,builder,base+b.h);
  const detail=b.blockRoof;
  if(!detail?.rooms.length || b.rf?.m!=='flat')return;
  const {rise,width,depth,tint,frame:[x,z,ux,uz],rooms}=detail;
  const top=base+b.h+.42+rise;
  const normals=[[uz,0,-ux],[ux,0,uz],[-uz,0,ux],[-ux,0,-uz]];
  const world=(u,v,h)=>[x+ux*u-uz*v,h,z+uz*u+ux*v];
  function quad(mat,A,B,C,D,w,h,n,color){
    builder.addQuad(mat,A,B,C,D,[0,0],[w/4,0],[w/4,h/4],[0,h/4],n,color);
  }
  for(const [u,v] of rooms){
    function shell(lo,hi,lip,mat,color){
      const a=u-width/2-lip,b=u+width/2+lip,c=v-lip,d=v+depth+lip;
      const corners=[[a,c],[b,c],[b,d],[a,d]];
      for(let j=0;j<4;j++){
        const A=corners[j],B=corners[(j+1)%4];
        quad(mat,world(...A,lo),world(...B,lo),world(...B,hi),world(...A,hi),
          j%2?d-c:b-a,hi-lo,normals[j],color);
      }
      return corners;
    }
    shell(base+b.h+.08,top-.15,0,'plasterClean',tint);
    const rim=shell(top-.15,top,.08,'anthraciteMetal');
    quad('roofFlatWhite',...rim.map(q=>world(...q,top)),width+.16,depth+.16,[0,1,0]);
    quad('anthraciteMetal',...rim.map(q=>world(...q,top-.15)),width+.16,depth+.16,[0,-1,0]);
  }
}

// A folded, closed flashing on each exposed street/courtyard bay.
// The five connected segments share end walls. Keep them free of trim.
function renderFold(b,builder,bottom){
  const height=b.foldedRim;
  const uv=[[0,0],[1,0],[1,1],[0,1]];
  for(const [i,[x,z]] of b.p.entries()){
    const [ex,ez]=b.p[(i+1)%b.p.length];
    const len=Math.hypot(ex-x,ez-z),tx=(ex-x)/len,tz=(ez-z)/len;
    if(len<2.8||Math.abs(tx*.816+tz*.578)<.96)continue;
    const at=(u,d,y)=>[x+tx*u-tz*d,bottom+y,z+tz*u+tx*d];
    const profile=[[.01,0],[height*.31,height],[-.12,height],[-.12,.08]];
    const ends=[0,len].map(u=>profile.map(([d,y])=>at(u,d,y)));
    const [a,c]=ends;
    const normals=[[-tz,-.31,tx],[0,1,0],[tz,0,-tx],[0,-1,0]];
    const face=(p,n)=>builder.addQuad('burgundyRoof',...p,...uv,n,null,true);
    for(let j=0;j<4;j++){
      const k=(j+1)%4;
      face([a[j],c[j],c[k],a[k]],normals[j]);
    }
    face(a,[-tx,0,-tz]);
    face(c,[tx,0,tz]);
  }
}
