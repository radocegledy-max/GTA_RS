import {Color} from 'three';
import {localFacade47} from './retail47.js';

const color=h=>new Color('#'+h).toArray();
const pale=color('c8c0b9'),ochre=color('c58246'),stone=color('887769');
const frame=color('4e3b32'),brown=color('694f44'),edge=color('aba096');

// Daxnerova 470/2, drive 31. Heights in wall 11 coordinates. The two
// short flights and landing are inside the car collider, open to the sky.
function landing(f){
  const l=12.83,r=15.48,top=4.27,depth=-1.34;
  f.side(l,1.19,top,depth,0,1,stone);
  f.side(r,1.19,top,depth,0,-1,stone);
  f.slab(l,r,top,depth,0,[0,-1,0],stone);
  f.slab(l,r,1.19,depth,0,[0,1,0],stone);
  f.face(l,r,1.19,top,depth,frame);
  for(const [a,d] of [[12.91,13.50],[13.59,14.24],[14.31,14.93],[15.01,15.4]]){
    f.face(a,d,1.44,3.54,depth+.019,undefined,'shopGlass');
    f.face(a,d,3.64,4.18,depth+.019,undefined,'shopGlass');
  }
  for(const x of [14.13,14.38])f.box(x,x+.04,2.1,2.63,depth+.02,depth+.092,edge);

  // The landing is on a different level to the pavement (+0.21).
  for(const [near,far,h] of [[0,.40,1.19],[.40,.74,1.08],[.74,1,.97],[1,1.29,.86],
    [1.29,4.03,.75],[4.03,4.34,.64],[4.34,4.66,.53],[4.66,4.85,.43],[4.85,5.1,.32]])
    f.box(12.23,15.68,-2,h,near,far,stone);
  for(const u of [12.52,15.61]){
    for(const [v,h] of [[.28,2.09],[1.35,1.86],[3.92,1.86],[4.65,1.54]])
      f.box(u-.047,u+.047,.31,h,v-.045,v+.045,brown);
    for(const [v0,v1,h0,h1] of [[.27,1.35,2.09,1.86],[1.35,3.92,1.86,1.86],[3.92,4.69,1.86,1.52]]){
      const a=u-.065,d=u+.065;
      const quad=(p,q,r,s,n)=>f.builder.addQuad('plasterClean',p,q,r,s,[0,0],[1,0],[1,1],[0,1],n,brown);
      for(const [x,sign]of [[a,-1],[d,1]])
        quad(f.p(x,h0-.30,v0),f.p(x,h1-.30,v1),f.p(x,h1,v1),f.p(x,h0,v0),[sign*f.a,0,sign*f.c]);
      quad(f.p(a,h0,v0),f.p(d,h0,v0),f.p(d,h1,v1),f.p(a,h1,v1),[0,1,0]);
    }
  }
}

export function daxnerRecess86(b,i,builder,base){
  const s=b.roof52,o=s.steps86;
  const point=index=>s.v[index].slice(0,2);
  const [a,e,q,d]=o.back.map(point),cut=point(o.cut);
  const wall=(x,y,bottom,top,col)=>{
    const f=localFacade47({p:[x,y]},0,builder,base);
    f.face(0,f.L,bottom,top,0,col);
  };
  if(i===10){
    wall(b.p[10],a,-3,9.74,pale);
    wall(a,b.p[11],-3,7.47,ochre);
    wall(a,e,7.47,9.74,pale);
    wall(e,q,7.47,9.74,pale);
    wall(q,d,5.26,9.74,pale);
    wall(b.p[12],q,5.26,7.47,ochre);
  }else if(i===12){
    const f=localFacade47(b,11,builder,base);
    const end=Math.hypot(cut[0]-f.x,cut[1]-f.z);
    f.face(f.L,12.83,-3,4.27,0,ochre);
    f.face(15.48,end,-3,4.27,0,pale);
    f.face(f.L,end,4.27,5.26,0,brown);
    f.box(f.L,end,5.18,5.26,-.006,.18,frame);
    landing(f);
  }else if(i===14)wall(cut,d,-3,5.26,pale);
  else if(i!==13)return false;
  return true;
}
