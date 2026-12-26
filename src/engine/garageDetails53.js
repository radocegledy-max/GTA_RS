import {Color,Vector3} from 'three';
import {rod} from './mastRod91.js';
import {localFacade47} from './retail47.js';

const paint=hex=>new Color('#'+hex).toArray();
const charcoal=paint('343b43'), aluminium=paint('9a9d9b'), bronze=paint('723633');
const milk=paint('d9d9cf'), slate=paint('515c6a'), paper=paint('d5ddda');

// Rectified image keys in the street atlas. The right pier is shared
// with the adjacent unit. Do not copy boxes onto a neighbour's door.
// [horizontal centre, vertical centre above threshold, width, finish]
const panels={
  '2102_0':[.37,1.52,.36,slate],
  '2137_3':[.23,1.56,.31,slate],
  '3089_3':[.18,1.51,.28,slate],
  '4338_1':[2.98,1.53,.49,bronze],
  '4365_1':[2.97,1.55,.47,bronze],
  '4367_3':[2.91,1.56,.47,charcoal],
  '4404_1':[2.94,1.57,.45,bronze],
  '4726_1':[.42,1.49,.31,milk],
};

export function garageSide53(b,i,builder,yStreet) {
  if(b.i===6124 && i===1 && b.westGarage54==='section' && b.garageEntry===2 &&
     b.p[1][0]===-1913.6 && b.p[1][1]===-148.21 &&
     b.p[2][0]===-1909.22 && b.p[2][1]===-152.74 && b.h>2){
    // Západ 4, w_6124_1 and composite 6124_1. Two flush access covers
    // and a continuous darker band. Leave the gate on the short side.
    const {box,face,L}=localFacade47(b,i,builder,yStreet);
    // 6124_0 and 6124_2 show the band only 28 cm high (garages78.json).
    if(!b.row78){
      face(0,L,-.18,.95,.009,paint('936962'));
      face(0,L,.95,1.02,.010,paint('c09a95'));
    }
    for(const [l,r] of [[3.80,4.14],[5.70,6.09]]){
      box(l,r,1.26,1.90,0,.022,paint('887a80'));
      face(l+.024,r-.024,1.284,1.876,.024,paint('d9c6cd'));
      box(l+.034,l+.062,1.47,1.63,.023,.043,slate);
    }
    return;
  }
  if(b.i===2057 && b.garageSlope && b.p.length===6 && (i===0||i===5)) {
    const {box,face}=localFacade47(b,i,builder,yStreet);
    if(i===0){
      box(1.005,1.275,1.59,1.73,0,.03,paint('422f2c'));
      face(1.045,1.235,1.62,1.70,.032,milk);
    }else{
      // 2057_5. The fence hides the sill and bottom of the window.
      box(6.57,7.99,1.29,1.89,-.01,.026,slate);
      face(6.635,7.925,1.35,1.835,.028,paint('28292a'));
      box(7.245,7.315,1.33,1.86,.025,.048,charcoal);
    }
  } else if(b.i===4874 && i===3 && b.p.length===4) {
    // At the exposed end, two high dark openings separated by masonry.
    // The first has a vertical grille. Foliage hides the rest of the wall.
    const {box,face,L}=localFacade47(b,i,builder,yStreet);
    if(Math.abs(L-5.95)>.03 || b.h<2.1)return;
    for(const [l,r,s,t,n] of [[3.14,3.98,1.18,1.89,3],[4.57,5.22,1.18,1.82,0]]){
      box(l-.045,r+.045,s-.05,t+.045,-.02,.024,slate);
      face(l,r,s,t,.026,undefined,'winGlassModern');
      box(l-.055,r+.055,s-.08,s-.03,0,.088,aluminium);
      for(let j=1;j<=n;j++){
        const u=l+j*(r-l)/(n+1);
        box(u-.014,u+.014,s,t,.022,.049,charcoal);
      }
    }
  } else if(b.i===3937 && (i===1 || i===2) && b.h>3.1) {
    // The two plaques and small cabinet are legible as shapes only.
    // Preserve the measured extent. No invented lettering or logo.
    const {face,box,L}=localFacade47(b,i,builder,yStreet);
    if(Math.abs(L-(i===1?6.52:3.16))>.02)return;
    const [l,r]=i===1?[.35,1.78]:[.5,1.84];
    box(l,r,1.42,2.38,-.01,.035,aluminium);
    face(l+.032,r-.032,1.45,2.35,.04,paper);
    if(i===1)box(4.99,5.58,1.28,1.89,-.01,.074,bronze);
  }
}

// A smooth overhead door is one leaf with a low central pull. Keep the
// steel backing and surveyed instance tint. Return true to suppress the
// generic high latch and the four hinges of a two-leaf swing door.
export function garageGate53(b,i,builder,base,u,width,h,rgb) {
  if(!rgb || b.west || b.c!=='garage' || h<1.6)return false;
  if(yardGates[b.i]?.[0]===i&&b.surveyGates?.[i])return yardGate(b,i,builder,base,u,width,h,rgb);
  if(localGates[b.i]?.[0]===i&&b.surveyGates?.[i])return localGate70(b,i,builder,base,u,width,h,rgb);
  const key=b.i+'_'+i;
  const whiteRow=b.i>=1913 && b.i<=1932 && i===1;
  const section=key==='2049_1', ribbed=key==='2632_3';
  const panel=panels[key];
  const vents=key==='1294_3'||key==='1301_1';
  if(!whiteRow && !section && !ribbed && !panel && !vents)return false;
  const {face,box,L}=localFacade47(b,i,builder,base);
  const a=u-width/2, z=u+width/2;
  if(panel){
    const [center,y,w,col]=panel;
    const l=center-w/2,r=center+w/2;
    if(l>.035 && r<L-.035 && (l>z+.065||r<a-.065)){
      const dh=w<.4?.32:.235;
      box(l,r,y-dh,y+dh,-.018,.034,charcoal);
      face(l+.024,r-.024,y-dh+.024,y+dh-.024,.036,col);
      if(w<.4)face(l+.02,r-.02,y-.02,y+.02,.038,charcoal);
    }
  }
  if(vents && b.yg+.14+b.h-base-h>.29){
    for(const center of [u+.55,u+.84])box(center-.053,center+.053,h+.147,h+.247,0,.01,charcoal);
  }
  if(!whiteRow && !section && !ribbed)return false;
  const color=new Color().setRGB(...rgb.map(q=>q/255),'srgb').toArray();
  const groove=color.map(v=>v*.59);
  face(a,z,.01,h-.01,.083,groove);
  face(a+.022,z-.022,.04,h-.028,.085,color);
  if(section)for(let k=1;k<5;k++) {
    const y=h*k/5;
    face(a+.02,z-.02,y-.011,y+.011,.088,groove);
  }
  if(ribbed)for(let k=1;k<27;k++){
    const x=a+width*k/27;
    face(x-.007,x+.007,.042,h-.03,.087,groove);
  }
  box(a+.018,z-.018,.015,.045,.081,.099,slate);
  const y=whiteRow?h*.29:h*.36;
  box(u-.032,u+.032,y-.038,y+.04,.08,.105,charcoal);
  box(u-.062,u+.062,y-.011,y+.011,.105,.136,charcoal);
  return true;
}

// Rectified photo coordinates in wall-reviews. The crop stops above the
// ground in 2619_0. Only its top, side edges and the wicket are measured.
// [edge, first corner, centre along edge, width, top above datum, sRGB]
// Gates in individually rectified XGRIDS views. Coordinates in metres
// along the photographed wall. Colours are approximate in courtyard shade.
// Left and right jambs, visible top and widths are checked in garage103_test.
// The lower parts of 2068, 2655 and 2667 are partially hidden by vegetation.
const yardGates={
  2142:[1,352.7,556.3,2.01,2.32,2.30,[81,49,46]],
  2712:[0,377.1,732.9,1.99,2.34,1.99,[90,81,76]],
  3176:[3,290.8,434.4,1.95,2.94,1.84,[56,41,38]],
  3200:[3,269,477.7,1.29,2.34,2.22,[76,49,39]],
  2667:[3,272.3,676,1.78,2.16,2.28,[49,49,46]],
  2068:[3,354.5,553.3,2.11,2.44,2.21,[60,39,42]],
  2655:[2,323.1,592.6,1.82,2.6,2.42,[106,34,32]]
};

function yardGate(b,i,builder,base,u,width,h,rgb){
  const f=localFacade47(b,i,builder,base);
  const a=u-width/2,z=u+width/2;
  const col=new Color().setRGB(...rgb.map(q=>q/255),'srgb').toArray();
  f.face(a,z,.01,h-.01,.083,col);
  if(b.i===2667){
    // Two narrow lights are present on both independent sides of the door.
    for(const mid of [1.32,2.39]){
      f.box(mid-.104,mid+.104,h-1.11,h-.31,.084,.096,charcoal);
      f.face(mid-.078,mid+.078,h-1.077,h-.34,.098,paint('81807a'));
    }
  }
  if(b.i===3200||b.i===2667){
    const trim=b.i===3200?paint('948775'):slate;
    f.box(u-.032,u+.032,.01,h,.085,.124,trim);
    if(b.i===3200){
      // Three light uprights on the outer frame. The far left one is
      // occluded, so only model the two visible full-height edges.
      f.box(z+.018,z+.066,.02,h+.06,.106,.151,trim);
      f.box(a-.072,z+.075,h+.025,h+.082,.13,.17,trim);
    }
  }
  if(b.i===2712){
    const lower=paint('403a38');
    f.face(0,a-.07,-.04,.59,.012,lower);
    f.face(z+.07,f.L,-.04,.59,.012,lower);
  }
  if(b.i===3176){
    f.box(a-.12,z+.075,h+.14,h+.207,.01,.28,paint('968a7e'));
  }
  if(b.i===2655)f.box(.285,.435,1.53,1.65,.006,.04,paint('403733'));
  if(b.i===2142){
    // Small hoop just above the door. The rim and pale hanging net
    // are visible, their projection from the wall is approximate.
    const spot=2.12,t=h+.24,r=.212;
    const red=paint('bd4f48');
    f.box(spot-.091,spot+.091,t-.025,t+.025,0,.233,red);
    const pt=(j,q,y)=>new Vector3(...f.p(spot+q*Math.cos(j*Math.PI/8),y,.426+q*Math.sin(j*Math.PI/8)));
    for(let j=0;j<16;j++){
      rod(builder,pt(j,r,t),pt(j+1,r,t),.021,red);
      if(!(j%2))rod(builder,pt(j,r,t-.008),pt(j+1,.112,t-.31),.009,milk);
    }
  }
  return true;
}

const localGates={
  2619:[0,329.5,475.2,1.63,2.52,2.09,[134,87,104]],
  2664:[1,282.9,662.6,2.03,2.02,2.11,[64,54,55]],
  2704:[4,376.4,753,1.60,2.49,2.21,[151,147,154]]
};

export function prepareLocalGates70(models){
  for(const b of models){
    if(b.i===2057 && b.c==='garage' && !b.west && !b.zbgis &&
       b.p?.length===6 && b.p[0][0]===200.4 && b.p[5][1]===482.6 &&
       b.rf?.m==='flat' && b.h===2.9 && !(b.f[0]&1) && !b.garageSlope) {
      // Two roof patches projected on 2057_5. Clearance at each corner
      // is relative to the common wall top, not to the local terrain.
      const h=1.97;
      Object.assign(b,{h,garageSlope:[2.31,3.91,3.42,2.32,2.39,2.03].map(y=>y-h),
        surveyRidge:3.91,rise:3.91-h,rf:{m:'shed'},r:'roofTerra',
        calibrated:false,estimate:{source:'scan',h},garageEntry:0,gateCounts:{0:1},
        surveyGates:{0:[{span:[2.64,2.31],height:1.75,rgb:[69,61,55]}]}});
      continue;
    }
    const row=yardGates[b.i]??localGates[b.i];
    if(!row||b.c!=='garage'||b.west||b.garageEntries)continue;
    const [i,x,z,u,w,t,rgb]=row;
    if(b.p?.[i]?.[0]!==x||b.p[i][1]!==z||b.f?.[i]&1)continue;
    b.garageEntry=i;
    b.gateCounts={...b.gateCounts,[i]:1};
    b.surveyGates={...b.surveyGates,[i]:[{span:[u,w],height:t,rgb}]};
  }
}

function localGate70(b,i,builder,base,u,width,h,rgb){
  const {face,box,L}=localFacade47(b,i,builder,base);
  const a=u-width/2,z=u+width/2;
  const col=new Color().setRGB(...rgb.map(q=>q/255),'srgb').toArray();
  const trim=b.i===2704?milk:col.map(c=>c*.61);
  const surface=b.yg+.14+b.h-base;
  if(b.i===2664){
    face(0,L,-.04,.97,.014,paint('6a5449'));
    face(0,L,.97,surface-.08,.014,paint('ab6d47'));
  }
  if(b.i===2619)face(0,L,-.05,surface-.08,.014,paint('be989a'));
  if(b.i===2704)face(0,L,h+.08,surface-.09,.014,paint('977962'));
  face(a,z,.01,h-.01,.083,col);
  if(b.i===2619){
    for(const p of [u-.36,u+.36])face(p-.014,p+.014,.008,h,.087,trim);
    face(a,z,h-.66,h-.638,.088,trim);
    box(u-.321,u+.321,h-.34,h-.068,.085,.106,trim);
    face(u-.304,u+.304,h-.32,h-.091,.108,paint('452a35'));
    box(u+.386,u+.43,h-.93,h-.792,.083,.154,trim);
  }else{
    box(u-.026,u+.026,.012,h,.086,.117,trim);
    if(b.i===2664){
      face(a+.055,a+.735,h-.54,h-.079,.089,paint('272223'));
      box(a+.049,a+.742,h-.57,h-.53,.084,.115,trim);
    }else{
      for(const p of [a-.024,z+.024])box(p-.048,p+.048,0,h+.075,.135,.157,trim);
      box(a-.08,z+.08,h-.025,h+.096,.155,.184,trim);
    }
  }
  return true;
}
