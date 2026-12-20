import {Color} from 'three';
import {perforatedWall} from './facadePlan.js';
import {localFacade47} from './retail47.js';

// Novosadská 3705/44. Projection 1420_0 stops at 3.8 m. SRF1 measures
// the upper opening, its deep back wall and the top of the balustrade.
// The bottom 0.6 m of the photo is occluded. Continue the leaves down to
// grade without inferring any steps or secondary door panels there.
const paint=x=>new Color('#'+x).toArray();
const plaster=paint('f1e0d4'),surround=paint('e7afa0'),stain=paint('773f2a');
const wood=paint('ac6039'),copper=paint('b06264'),gate=paint('c67f68');
const profile=[
  // Left edge, sill, right edge, head, recess.
  [1.57,1.37,3.88,2.85,.34],
  [7.04,1.41,7.57,2.88,.27],
  [4.78,-.09,6.09,2.59,.18],
  [8.14,-.09,10.87,2.56,.43],
  [2.48,3.32,5.86,5.16,1.43]
];
export function novosadska95(b,i,builder,base,walls){
  if(b.i!==1420||i!==0||b.c!=='house'||b.h!==5.27||b.cloudRoof90?.crest!==7.6111||
    b.p.length!==4||!b.p.every(([x,z],j)=>b.cloudRoof90.ring[j][0]===x&&b.cloudRoof90.ring[j][1]===z))return false;
  const f=localFacade47(b,0,builder,base),{box,face}=f;
  if(walls)walls[0]={tint:plaster,street:true,exposed:true};
  const cuts=profile.map(([l,b,r,t,d])=>({l,b,r,t,d}));
  perforatedWall(builder,f.at(0,0),[f.a,f.c],f.n,f.L,base,-2,b.h,cuts,plaster);
  for(const [j,{l,b:s,r,t,d}] of cuts.entries()){
    const edge=j===4?plaster:surround;
    f.side(l,s,t,-d,0,1,edge);
    f.side(r,s,t,-d,0,-1,edge);
    f.slab(l,r,t,-d,0,[0,-1,0],edge);
    f.slab(l,r,s,-d,0,[0,1,0],edge);
    face(l,r,s,t,-d,j===3?gate:stain);
    if(j!==3){
      face(l-.094,l,s-.06,t+.062,.01,surround);
      face(r,r+.094,s-.06,t+.062,.01,surround);
      face(l,r,t,t+.062,.01,surround);
    }
    if(j<2){
      face(l+.063,r-.063,s+.06,t-.07,.006-d,undefined,'winGlassModern');
      if(!j)for(const x of [2.54,3.28])box(x-.041,x+.041,s,t,.012-d,.073-d,wood);
      box(l-.07,r+.07,s-.062,s,.006-d,.055,wood);
    }
  }
  // Entry door at u=5.43, separate from the recessed sectional door.
  face(4.86,6.00,-.08,2.49,-.164,wood);
  for(const x of [5.17,5.47])face(x-.041,x+.041,1.66,2.03,-.157,paint('3b2018'));
  face(5.86,6.00,.97,2.44,-.157,paint('3b2018'));
  box(5.34,5.49,2.72,2.98,0,.14,paint('3a3434'));
  for(const y of [1.15,1.4,1.65])box(8.15,10.86,y-.012,y+.012,-.43,-.412,paint('d49382'));
  // Shallow projecting hood. Lower lip measured at v=0.75 m.
  const quad=(s,t,n)=>builder.addQuad('plasterClean',f.p(7.76,s,0),f.p(11.25,s,0),
    f.p(11.25,t,.75),f.p(7.76,t,.75),[0,0],[1,0],[1,.3],[0,.3],n,copper,true);
  quad(2.84,2.71,[0,1,0]);
  quad(2.77,2.64,[0,-1,0]);
  for(const x of [7.76,11.25])builder.addQuad('plasterClean',
    f.p(x,2.77,0),f.p(x,2.64,.75),f.p(x,2.71,.75),f.p(x,2.84,0),
    [0,0],[1,0],[1,1],[0,1],[f.a,0,f.c].map(a=>x<8?-a:a),copper);
  box(7.76,11.25,2.58,2.71,.73,.77,copper);
  box(11.50,11.98,1.49,2.05,.001,.038,paint('c2c3d0'));

  // The railing and rear surface are on distinct planes in the returns.
  face(2.57,5.77,3.38,4.23,-1.422,paint('ce986f'));
  face(2.93,5.48,4.23,5.09,-1.421,undefined,'winGlassModern');
  box(2.48,5.86,3.35,3.43,-.23,-.09,wood);
  box(2.48,5.86,4.14,4.21,-.23,-.09,wood);
  for(const x of [2.55,4.18,5.74])box(x-.046,x+.046,3.32,4.21,-.24,-.08,stain);
  face(2.58,4.14,3.43,4.14,-.17,paint('dfb484'));
  for(let x=4.28;x<5.7;x+=.10)box(x-.018,x+.018,3.43,4.14,-.19,-.141,paint('d5a477'));
  return true;
}
