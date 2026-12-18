import {Color} from 'three';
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
  if(b.i===4874 && i===3 && b.p.length===4) {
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
