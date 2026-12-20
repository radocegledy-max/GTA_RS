import {Vector3} from 'three';
import {roofBox} from './rimava.js';
import {rod} from './mastRod91.js';

// Warehouse 2426. The L in the old basemap crosses the concrete access
// lane and ends before the tall wing. Keep that source ring intact in
// the register. Use the two measured roof sections in the scene only.
// SRF1, XGRIDS 1778490765.787268 and 1778490768.885340, GKÚ/NLC HRES.
export const shed2798={
  ring:[[85.4,416.7],[87.6,412.5],[78.8,407.7],[74.5,415.4],[77.8,417.2],[79.8,413.5]],
  h:3.45,
  render(b,builder,dem,grid){
    const L=Math.hypot(8.8,4.8),frame={x:78.8,z:407.7,dx:8.8/L,dz:4.8/L};
    const {x,z,dx,dz}=frame,base=b.yg+.14;
    const at=(u,v)=>[x+dx*u-dz*v,z+dz*u+dx*v];
    const p=(u,v,h)=>{
      const [a,c]=at(u,v);
      return new Vector3(a,h==null ? dem.surfaceAt(a,c) : base+h,c);
    };
    const steel=[.28,.27,.25],grey=[.4,.4,.43],pale=[.64,.67,.68];
    const box=(u,v,a,t,w,d,tint,wall=false)=>{
      roofBox(builder,frame,u,v,base+a,base+t,w,d,'pavilionRoof',tint);
      if(wall)grid.addPolygon([at(u-w/2,v-d/2),at(u-w/2,v+d/2),at(u+w/2,v+d/2),at(u+w/2,v-d/2)]);
    };
    function face(a,b,c,d,colour,key='pavilionRoof'){
      const normal=b.clone().sub(a).cross(c.clone().sub(a)).normalize();
      const l=b.distanceTo(a)/2.8,w=c.distanceTo(b)/2.8;
      builder.addQuad(key,a.toArray(),b.toArray(),c.toArray(),d.toArray(),
        [0,0],[l,0],[l,w],[0,w],normal.toArray(),colour);
    }
    // Open yard. Loose pallets, sacks and vehicles differ between visits.
    for(let i=0;i<7;i++)for(let j=0;j<4;j++){
      const a=i*2.7,c=j*3-2.6;
      face(p(a,c),p(a,c+3),p(a+2.7,c+3),p(a+2.7,c),[1.46,1.42,1.38],'roadPlain');
    }
    const panel=(ring,colour)=>{
      const lows=ring.map(q=>p(...q)),highs=lows.map(q=>q.clone().add(new Vector3(0,.055,0)));
      face(...highs,colour);
      face(lows[3],lows[2],lows[1],lows[0],steel);
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        face(lows[i],lows[j],highs[j],highs[i],steel);
      }
      grid.addCeiling?.(ring.map(([a,c])=>at(a,c)),base+Math.min(...ring.map(q=>q[2])));
    };
    // Two runs independently give a rise of .26–.29 m per metre on
    // the front sheet. The lower rear edge is partly hidden by trees.
    const low=2.58,peak=3.20;
    for(const [a,c,h,k] of [[2.97,5.30,low,peak],[5.30,7.70,peak,low]]){
      for(const [l,r,col] of [[2.28,7.03,[.55,.48,.43]],[7.03,12.37,pale]])
        panel([[l,a,h],[l,c,k],[r,c,k],[r,a,h]],col);
    }
    box(7.325,3.10,2.48,2.58,10.05,.10,steel);
    for(const [u,v] of [[3.52,3.32],[6.58,3.23],[9.38,3.12],[12.32,3.18]]){
      box(u,v,-.15,2.72,.10,.10,steel,true);
      box(u,(v+3.1)/2,2.49,2.58,.10,v-3.01,steel);
    }
    box(3.38,5.91,-.16,2.54,.10,5.02,grey,true);
    // Higher wing. The oblique leading edge is visible from the lane.
    // The rear limit follows the bottom of the long corrugated side.
    panel([[12.31,1.96,3.395],[12.31,9.73,3.395],[17.02,9.73,3.185],[17.02,-.26,3.185]],grey);
    box(16.86,4.75,-.16,3.19,.084,9.6,grey,true);
    for(let j=0;j<96;j++)box(16.914,j*.1,-.07,3.17,.026,.034,[.26,.24,.25]);
    box(16.86,.43,-.14,2.19,.11,1.07,pale,true);
    box(16.56,-.075,-.14,2.19,.54,.08,pale,true);
    // Short end braces above the pale screen are resolved in the first
    // frame. Their gauges and the corrugation pitch are approximations.
    const end=(u,h)=>p(u,1.96-(u-12.31)*2.22/4.71,h);
    rod(builder,end(12.37,2.38),end(16.81,2.38),.063,steel);
    rod(builder,end(16.6,2.16),end(16.6,3.2),.068,steel);
    rod(builder,end(16.63,2.16),end(15.86,2.39),.057,steel);
    rod(builder,end(12.37,2.38),p(12.32,3.17,2.39),.063,steel);
  }
};
