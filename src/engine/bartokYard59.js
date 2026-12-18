import {Color} from 'three';
import {localFacade47} from './retail47.js';

// B. Bartóka 1039/6, rear of the two lower wings. Rectified frame
// 2393_10 spans 21.82 m and shows two short gridded lights in the
// RIGHT wing. On 2393_9 and 2393_11 only gutters and joints are clear.
// Keep all dormers and ridges under the independent airborne profile.
const paint=value=>new Color('#'+value).toArray();
const pale=paint('d5c9b9'),wall=paint('b9aea3'),grit=paint('998e83');
const iron=paint('493e38'),light=paint('e1dad2'),slate=paint('666566');
export function bartokYard59(builder,b,base,eave){
  const r=b.squareRoof;
  if(b.i!==2393 || b.p.length!==12 || eave<4.4 ||
    ![9,10,11].every(k=>r.customWalls?.includes(k)) ||
    Math.hypot(b.p[10][0]+348.8,b.p[10][1]-43.8)>.01 ||
    Math.hypot(b.p[11][0]+334.3,b.p[11][1]-60.1)>.01)return null;
  const {face,side,slab,box,L}=localFacade47(b,10,builder,base);
  const height=4.36,bottom=1.61,top=2.59,depth=-.163;
  const windows=[[13.82,15.77],[18.01,20.02]];
  // A disjoint set of wall rectangles cuts the two openings right through
  // the lower section. The roof mesh continues from 'height' to each gable.
  face(0,8.05,-2.6,height,0,pale);
  face(8.05,12.53,-2.6,height,0,grit);
  face(12.53,L,-2.6,bottom,0,wall);
  face(12.53,L,top,height,0,wall);
  let u=12.53;
  for(const [l,h] of windows){
    face(u,l,bottom,top,0,wall);
    side(l,bottom,top,depth,0,1,grit);
    side(h,bottom,top,depth,0,-1,grit);
    slab(l,h,bottom,depth,0,[0,1,0],light);
    slab(l,h,top,depth,0,[0,-1,0],grit);
    face(l,h,bottom,top,depth,undefined,'winGlassModern');
    for(const a of [l-.066,h])box(a,a+.066,bottom-.06,top+.06,-.01,.041,light);
    for(const y of [bottom-.06,top])box(l,h,y,y+.06,-.012,.05,light);
    for(let j=0;j<=6;j++){
      const x=l+.024+(h-l-.048)*j/6;
      box(x-.016,x+.016,bottom,top,-.151,-.087,iron);
    }
    for(const y of [bottom+.012,(bottom+top)/2,top-.041])box(l,h,y,y+.035,-.143,-.075,iron);
    u=h;
  }
  face(u,L,bottom,top,0,wall);
  // Wall grille over the pier between the windows, no glazing.
  box(17.39,18.16,2.88,3.63,-.01,.093,iron);
  for(let j=0;j<7;j++){
    const y=2.94+j*.094;
    box(17.42,18.13,y,y+.035,.08,.115,slate);
  }
  for(const [l,h] of [[.02,8.01],[12.55,L-.02]]){
    box(l,h,4.23,4.34,-.03,.22,iron);
    for(let x=l+.51;x<h-.1;x+=1.07)box(x-.044,x+.044,3.99,4.23,-.01,.139,iron);
  }
  box(8.06,12.52,3.52,3.64,-.03,.159,iron);
  const left=localFacade47(b,9,builder,base);
  left.box(.4,left.L-.07,4.28,4.39,-.025,.18,iron);
  left.box(4.84,4.96,.07,4.28,-.02,.148,slate);
  for(let j=0;j<10;j++){
    const x=6.27+j*1.65;
    left.face(x-.018,x+.018,.53,4.17,.019,grit);
  }
  left.face(6.23,23.46,2.79,2.83,.023,grit);
  const right=localFacade47(b,11,builder,base);
  right.box(.035,right.L-.04,4.21,4.34,-.02,.213,iron);
  return base+height;
}
