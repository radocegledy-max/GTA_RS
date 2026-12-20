import {Color} from 'three';
import {roofBox} from './rimava.js';

// U measured along each registered wall, D positive outwards.
// Depths extracted from the SRF1 returns in front of the fitted facade.
const tint=h=>new Color('#'+h).toArray();
const pale=tint('e7dece'),dark=tint('65534d'),brick=tint('ac5143');
const cream=tint('e5c595'),blush=tint('ad7356'),brown=tint('734842');

export function renderCivicDetail55(key,builder,base,dem,grid,[x,z],[a,c],plan){
  const L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L,frame={x,z,dx,dz};
  const p=(u,v,d)=>[x+dx*u-dz*d,base+v,z+dz*u+dx*d];
  const ground=(u,d)=>{
    const [X,,Z]=p(u,0,d);
    return dem.surfaceAt(X,Z)-base;
  };
  const box=(l,r,s,t,n,f,col)=>roofBox(builder,frame,(l+r)/2,(n+f)/2,
    base+s,base+t,r-l,f-n,'plasterClean',col);
  const quad=(q,n,col)=>builder.addQuad('plasterClean',...q,
    [0,0],[1,0],[1,1],[0,1],n,col);
  const barrier=(l,r,n,f)=>grid?.addPolygon([[l,n],[l,f],[r,f],[r,n]]
    .map(([u,d])=>[x+dx*u-dz*d,z+dz*u+dx*d]));
  if(key==='4503_3'){
    // K. Mikszátha. Horizontal landing at 1.31 m; the rail and ramp
    // are visible to the left of both doors. Continue the lower end
    // down to the local DEM, which is below the scan at this corner.
    const l=.49,r=5.84,d=2.22,top=1.31,low=ground(l,d/2);
    const slope=(top-low)/(r-l),normal=[-dx*slope,1,-dz*slope].map(v=>v/Math.hypot(slope,1));
    const level=u=>low+(u-l)*slope;
    box(r,L,-.86,top,0,d,pale);
    quad([p(l,low,0),p(l,low,d),p(r,top,d),p(r,top,0)],normal,pale);
    quad([p(l,-.86,d),p(r,-.86,d),p(r,top,d),p(l,low,d)],[-dz,0,dx],pale);
    for(let j=0;j<=6;j++){
      const u=l+(r-l)*j/6;
      box(u-.022,u+.022,level(u)-.03,level(u)+.94,d-.09,d-.036,brick);
    }
    for(const h of [.31,.58,.9]){
      const q=[p(l,low+h,d-.044),p(r,top+h,d-.044),p(r,top+h+.04,d-.044),p(l,low+h+.04,d-.044)];
      quad(q,[-dz,0,dx],brick);
      quad(q.reverse(),[dz,0,-dx],brick);
    }
    barrier(l,L,0,d);
    // Two small plaques between the doors. The text is unreadable.
    box(8.35,8.94,3.44,3.86,.02,.08,tint('afb4c5'));
    box(8.43,8.86,2.38,2.81,.02,.09,brown);
  }
  if(key==='4801_91'){
    // Daxnerova. Posts stand 2.9 m in front of the wall, distinct
    // from the shallower stone balcony at 6 m above ground.
    const iron=tint('443b33');
    for(const u of [5.93,9.24]){
      box(u-.084,u+.084,ground(u,2.91)-.2,3.11,2.83,2.99,iron);
      barrier(u-.12,u+.12,2.8,3.03);
    }
    box(5.58,9.57,3.05,3.18,0,3.22,iron);
    for(const u of [5.94,7.56,9.18])box(u-.045,u+.045,3.17,5.79,.04,.56,iron);
    for(let j=0;j<12;j++){
      const arch=(j,r)=>p(7.585+1.655*Math.cos(j*Math.PI/12),2.13+r*Math.sin(j*Math.PI/12),2.95);
      const q=[arch(j,.73),arch(j,.84),arch(j+1,.84),arch(j+1,.73)];
      // Vertical rather than radial thickness at the ends.
      q[0][1]-=.045;
      q[3][1]-=.045;
      quad(q,[-dz,0,dx],iron);
      quad(q.reverse(),[dz,0,-dx],iron);
    }
    box(5.05,9.97,5.84,6.12,0,.82,cream);
    box(5.12,9.91,6.12,6.86,.49,.59,tint('9d8a76'));
    box(5.02,10.01,6.86,7.06,.36,.78,cream);
    for(let u=5.29;u<9.91;u+=.34)box(u-.052,u+.052,6.13,6.86,.53,.74,cream);
  }
  if(key==='3111_1'||key==='3111_31'||key==='3111_36'||key==='3111_38'){
    // Šrobárova. SRF1 places the belts on both classroom wings at
    // 2.5–2.74 and 6.46–6.81 m. The low one stops at the portal.
    const entry=key==='3111_38';
    const portal=entry&&plan.floors[0].openings.find(o=>o.type==='door');
    const left=entry?portal.x-portal.w/2:0,right=entry?portal.x+portal.w/2:L;
    for(const [l,r] of entry?[[0,left],[right,L]]:[[0,L]]){
      box(l,r,2.46,2.56,-.01,.16,blush);
      box(l,r,2.56,2.74,-.01,.24,pale);
    }
    box(.02,L-.02,6.44,6.59,-.01,.086,blush);
    box(.02,L-.02,6.59,6.79,-.01,.13,pale);
    if(!entry){
      box(.02,L-.02,11.26,11.40,-.01,.18,blush);
      box(.02,L-.02,11.40,11.56,-.01,.31,pale);
    }
    // Derive the dark returns from the actual masonry openings. Using
    // one independent list of offsets displaced them by up to 1.1 m.
    for(const {bottom,openings} of plan.floors.slice(1)){
      for(const {x,w} of openings){
        box(x-w/2-.117,x+w/2+.117,bottom-.147,bottom-.081,-.01,.136,blush);
      }
    }
    if(entry){
      const stone=tint('b3aaa1');
      // SRF1 t_0_1: pavement Y=-.07, four successive tread clusters
      // at .04, .15, .37 and .48 (11 cm voxels). Interpolate equal
      // rises. The last tread meets the recessed threshold.
      const level=ground(portal.x,0)+portal.landing;
      for(const [j,d] of [1.31,1.01,.68,.36].entries()){
        const t=level-.15*(3-j);
        box(left-.31,right+.31,j===0?-.64:t-.15,t,-.012,d,stone);
      }
      box(left,right,level-.15,level,-portal.recess,-.012,stone);
      barrier(left-.31,right+.31,0,1.31);
    }
  }
  if(key==='5579_1'){
    // Hotel Carrera. Two projecting entrance hoods; the separate
    // striped valance stops at the first hood, well before the second.
    for(const u of [20.41,30.77]){
      const l=u-2.02,r=Math.min(L-.02,u+2.02);
      box(l,r,2.98,3.17,-.03,1.31,dark);
      box(l+.14,r-.14,3.18,3.42,.02,1.08,brown);
      for(const a of [l+.09,r-.09]){
        box(a-.064,a+.064,ground(a,.9)-.15,3.03,.82,.96,cream);
        barrier(a-.084,a+.084,.78,1);
      }
    }
    box(7.41,18.42,2.99,3.09,-.02,.52,dark);
    for(let j=0;j<43;j++)box(7.41+11*j/43,7.41+11*(j+1)/43,2.76,3.09,.49,.54,j%2?brown:pale);
  }
}
