import {Vector3} from 'three';
import {rod} from './mastRod91.js';

// 1778491044.513854, 1778491037.518204 and 1778491048.811181 show the
// three low horse chestnuts along the curb and the slide behind them.
// Axis estimates use low SRF1 returns. The column of foliage above each
// trunk supplies its robust top. Widths and stock sizes are approximate.
export const treeIsland2797={
  ring:[[132.3,362.8],[135.7,356.8],[125.5,350.8],[122,356.8]],
  h:0,
  trees:[[126.11,350.4,14.55,.86],[129.15,352,14.68,.78],[132.19,353.92,14.24,.85]],
  render(b,builder,dem,grid){
    const L=Math.hypot(10.2,6),ux=10.2/L,uz=6/L;
    const at=(u,v)=>[125.5+u*ux-v*uz,350.8+u*uz+v*ux];
    function ground(u,v,h=0){
      const [x,z]=at(u,v);
      return [x,dem.surfaceAt(x,z)+h,z];
    }
    const edge=-1.98;
    // Curbed lawn. Cars and loose garden chairs in the panoramas are
    // transient. Keep parking and the interior of the lawn passable.
    for(let i=0;i<10;i++){
      const l=-1.8+i*1.6,r=l+1.6;
      for(let j=0;j<7;j++){
        const a=edge+1.54*j,c=a+1.54;
        builder.addQuad('parkLawn',ground(l,a,.079),ground(l,c,.079),ground(r,c,.079),ground(r,a,.079),
          [l/4,a/4],[l/4,c/4],[r/4,c/4],[r/4,a/4],[0,1,0]);
      }
      rod(builder,new Vector3(...ground(l,edge,.035)),new Vector3(...ground(r,edge,.035)),.118,[.55,.52,.48]);
    }
    for(const [x,z] of treeIsland2797.trees){
      grid.addPolygon(Array.from({length:10},(_,i)=>[x+.36*Math.cos(i*.2*Math.PI),z+.36*Math.sin(i*.2*Math.PI)]));
    }
    // White slide at the rear. The descending run and upright ladder
    // return distinct sections. The two side rails are visible above it.
    const pos=(u,v)=>at(6.45+.881*u+.472*v,7.53-.472*u+.881*v);
    const [x,z]=pos(1,0);
    const p=(u,v,h)=>{
      const [a,c]=pos(u,v);
      return new Vector3(a,dem.surfaceAt(x,z)+.079+h,c);
    };
    const white=[.84,.84,.78];
    const chute=(u,h,v,t)=>{
      const left=p(u,-.215,h),right=p(u,.215,h),ul=p(v,-.215,t),ur=p(v,.215,t);
      const n=right.clone().sub(left).cross(ul.clone().sub(left)).normalize();
      builder.addQuad('anthraciteMetal',left.toArray(),right.toArray(),ur.toArray(),ul.toArray(),
        [0,u],[1,u],[1,v],[0,v],n.toArray(),[.84,.8,.52]);
      builder.addQuad('anthraciteMetal',ul.toArray(),ur.toArray(),right.toArray(),left.toArray(),
        [0,v],[1,v],[1,u],[0,u],n.negate().toArray(),white);
      for(const d of [-.236,.236])rod(builder,p(u,d,h+.04),p(v,d,t+.04),.084,white);
    };
    chute(.04,.12,.32,.17);
    chute(.32,.17,1.81,1.11);
    chute(1.81,1.11,2.1,1.11);
    for(const v of [-.236,.236]){
      rod(builder,p(2.16,v,-.09),p(2.07,v,1.39),.057,white);
      rod(builder,p(2.07,v,1.39),p(1.81,v,1.15),.049,white);
    }
    for(let j=1;j<=4;j++){
      const u=2.16-j*.013;
      rod(builder,p(u,-.23,.222*j),p(u,.23,.222*j),.051,white);
    }
    grid.addPolygon([pos(.04,-.28),pos(.04,.28),pos(2.19,.28),pos(2.19,-.28)]);
  }
};
