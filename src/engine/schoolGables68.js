import {Color} from 'three';
import {localFacade47} from './retail47.js';

const tint=h=>new Color('#'+h).toArray();
const stone=tint('e7dbc8'),ivory=tint('f2e7d0'),ochre=tint('dec38d');
const shade=tint('a98b67'),lead=tint('907976'),slate=tint('725459');

// U along each original facade. The top edges come from local SRF1
// sections through the masonry, excluding the roof behind it. The relief
// depths and hidden returns are estimates. No alteration to the ridge.
export function schoolGables68(key,builder,base,start,end){
  const f=localFacade47({p:[start,end]},0,builder,base);
  const {p,box,L,n,a,c}=f;
  const quad=(q,N,color)=>builder.addQuad('plasterClean',...q,
    [0,0],[1,0],[1,1],[0,1],N,color);
  const side=(u,s,t,d,e,sign,color)=>{
    const q=[p(u,s,d),p(u,t,d),p(u,t,e),p(u,s,e)];
    quad(sign>0?q:q.reverse(),[a*sign,0,c*sign],color);
  };
  function crown(path,baseY,wall,cap){
    const layers=[[baseY,.27,-.42,.045,wall],[.27,.18,-.46,.17,ochre],
      [.18,.08,-.46,.23,ivory],[.08,0,-.52,.27,cap]];
    for(let j=1;j<path.length;j++){
      const [l,h]=path[j-1],[r,k]=path[j];
      const slope=(k-h)/(r-l),up=[-a*slope,1,-c*slope].map(v=>v/Math.hypot(slope,1));
      for(const [low,high,d,e,col] of layers){
        const sy=low===baseY?low:h-low,ty=low===baseY?low:k-low;
        const top=h-high,tip=k-high;
        const panel=v=>[p(l,sy,v),p(r,ty,v),p(r,tip,v),p(l,top,v)];
        quad(panel(e),n,col);
        quad(panel(d).reverse(),n.map(v=>-v),col);
        if(j===1)side(l,sy,top,d,e,-1,col);
        if(j===path.length-1)side(r,ty,tip,d,e,1,col);
        if(high===0)quad([p(l,top,e),p(r,tip,e),p(r,tip,d),p(l,top,d)],up,col);
        if(low!==baseY)quad([p(l,sy,d),p(r,ty,d),p(r,ty,e),p(l,sy,e)],up.map(v=>-v),shade);
      }
    }
  }
  // Draw a shaped surround with a clear opening. No rectangular fill
  // in front of the glazing or across the pilasters.
  function hood(x,s,w,h,color){
    const at=(j,r,d)=>p(x+(w+r)*Math.cos(j*Math.PI/24),s+(h+r)*Math.sin(j*Math.PI/24),d);
    for(let j=0;j<24;j++){
      const q=(r,d)=>at(j,r,d),v=(r,d)=>at(j+1,r,d);
      quad([q(0,.19),q(.115,.19),v(.115,.19),v(0,.19)],n,color);
      const angle=(j+.5)*Math.PI/24;
      const out=[a*Math.cos(angle),Math.sin(angle),c*Math.cos(angle)];
      quad([q(.115,.19),q(.115,-.01),v(.115,-.01),v(.115,.19)],out,ivory);
      quad([q(0,.19),v(0,.19),v(0,-.01),q(0,-.01)],out.map(v=>-v),shade);
    }
  }
  if(key==='2910_11'){
    // Bottova. Central bay: the shoulders are at 13.29 m. The rounded
    // front reaches 16.01 at U=2.7–3.2 before the 18.64 m ridge.
    crown([[0,13.28],[.71,13.28],[.97,13.45],[1.24,13.94],[1.54,14.57],
      [1.84,15.04],[2.12,15.44],[2.46,15.77],[2.8,15.94],[3.1,16.01],
      [3.43,15.97],[3.76,15.8],[4.05,15.57],[4.35,15.18],[4.63,14.73],
      [4.94,14],[5.18,13.45],[5.48,13.28],[L,13.28]],11.98,ivory,lead);
    hood(3.12,9.52,1.71,1.91,ochre);
    for(const l of [1.295,4.83])box(l,l+.115,7.36,9.52,-.01,.19,ochre);
    box(1.38,4.86,7.24,7.36,-.02,.21,shade);
    box(1.29,4.95,7.36,7.45,-.02,.28,ochre);
    box(1.36,4.88,5.92,6.12,-.01,.36,ochre);
    box(1.22,5.02,6.12,6.22,-.01,.46,ivory);
    for(const l of [1.57,4.42])box(l,l+.25,5.54,5.92,-.01,.32,shade);
  }
  if(key==='2910_5'||key==='2910_17'){
    const mid=L/2,peak=key==='2910_5'?12.64:12.49;
    const curve=Array.from({length:15},(_,j)=>{
      const x=j/7-1;
      return [mid+1.98*x,peak-(peak-12.14)*x*x];
    });
    crown([[0,12.14],...curve,[L,12.14]],11.79,ivory,lead);
    box(mid-1.68,mid+1.68,7.63,7.74,-.01,.19,shade);
    box(mid-1.75,mid+1.75,7.74,7.82,-.01,.23,ochre);
  }
  if(key==='2909_1'){
    // A solid decorative panel and a quoin separate the right end
    // from the four school windows. The far left is hidden by a tree.
    for(const l of [15.92,20.44]){
      for(let j=0;j<8;j++)box(l,l+.83,1.18+j*.62,1.74+j*.62,-.015,.15,ochre);
    }
    const mid=18.66;
    for(const u of [mid-1.06,mid+1.06]){
      box(u-.07,u+.07,3.18,4.53,-.01,.105,stone);
      box(u-.18,u+.18,4.48,4.74,.01,.15,ochre);
    }
    box(mid-1.19,mid+1.19,4.72,4.85,-.01,.18,stone);
    box(mid-.76,mid+.76,2.52,3.21,-.01,.087,stone);
    box(mid-.62,mid+.62,2.42,2.59,-.01,.137,ochre);
    for(const y of [1.13,1.98])box(16.75,20.44,y,y+.11,-.01,.131,ochre);
  }
  if(key==='4801_91'){
    // Daxnerova entrance. Above the balcony, a raised central front
    // and isolated posts break the flat eave. Do not model the sparse
    // returns above 22 m as a solid part of the central pavilion.
    crown([[0,17.57],[4.77,17.57],[5.18,18.16],[5.79,18.66],[6.02,19.24],
      [6.22,20.46],[6.54,20.85],[6.9,21.14],[7.38,21.6],[7.72,21.32],
      [8.14,20.99],[8.56,20.77],[8.83,20.1],[9.04,18.88],[9.63,18],
      [10,17.57],[L,17.57]],17.02,stone,slate);
    for(const [u,h] of [[.42,19.55],[4.1,20.43],[10.49,20.46],[14.07,19.41]]){
      box(u-.109,u+.109,17.35,h-.22,-.28,.116,stone);
      box(u-.16,u+.16,h-.22,h-.13,-.33,.16,ochre);
      box(u-.063,u+.063,h-.13,h,-.14,.005,slate);
    }
    for(const u of [2.62,12.48]){
      box(u-.74,u+.74,2.07,2.16,-.01,.199,stone);
      box(u-.82,u+.82,9.94,10.06,-.01,.202,stone);
    }
  }
}
