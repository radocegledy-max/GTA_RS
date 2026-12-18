import earcut from 'earcut';

// Nám. Š. M. Daxnera 413/1A. SRF1 returns in local coordinates relative
// to (-70,113), yaw .701. Successive cross walls have crests at 22.1,
// 24.9, 27.7, 30.4, 33.4, 36.1 m and a raised core at 38.1 m.
// The orthophoto confirms that the six bays occupy only the east end.
const eave=33.4, peak=38.1;
export function prepareDaxnera(models){
  for(const b of models){
    if(b.i!==2119||b.zbgis||b.square||b.p?.length!==10||b.ho?.length)continue;
    b.daxnera=true;
    b.h=eave;
    b.rf={m:'flat'};
    b.surveyRidge=peak;
    b.rise=4.7;
    b.calibrated=false;
    b.estimate={source:'scan',h:eave};
  }
}

export function renderDaxnera(b,builder){
  const base=b.yg+.14, scale=b.h/eave;
  const y=h=>base+(h>0?h*scale:h);
  const c=Math.cos(.701),s=Math.sin(.701);
  const world=(u,v)=>[-70+c*u+s*v,113-s*u+c*v];
  const rect=(l,r,n,f)=>[world(l,n),world(l,f),world(r,f),world(r,n)];
  const plaster='plasterClean',metal='anthraciteMetal',glass='shopGlass',white='trimWhite';
  const up=[0,1,0];
  function cap(p,h,key='roofBitumen',normal=up){
    const indices=earcut(p.flat());
    const pts=p.map(([x,z])=>[x,y(h),z]), uv=p.map(([x,z])=>[x/4,z/4]);
    for(let i=0;i<indices.length;i+=3){
      const a=indices[i],d=indices[i+1],e=indices[i+2];
      builder.addTri(key,pts[a],pts[d],pts[e],uv[a],uv[d],uv[e],normal,null,true);
    }
  }
  function walls(p,draw){
    p.forEach(([x,z],i)=>{
      const [x2,z2]=p[(i+1)%p.length],L=Math.hypot(x2-x,z2-z);
      const tx=(x2-x)/L,tz=(z2-z)/L;
      const at=(u,h,d)=>[x+tx*u-tz*d,y(h),z+tz*u+tx*d];
      function face(key,lo,hi,d=0,l=0,r=L){
        const w=(r-l)/3,h=(hi-lo)/3;
        builder.addQuad(key,at(l,lo,d),at(r,lo,d),at(r,hi,d),at(l,hi,d),
          [0,0],[w,0],[w,h],[0,h],[-tz,0,tx],null,true);
      }
      // Only the structural bays and bands are resolved by the scan.
      // Interpolate the finer divisions and frame depth within each bay.
      function ribbon(lo,hi,n){
        face(glass,lo,hi);
        face(metal,hi-.38,hi-.32,.024);
        face(white,lo,lo+.064,.035);
        for(let j=0;j<=n;j++){
          const u=.04+(L-.08)*j/n;
          face(metal,lo,hi,.045,u-.034,u+.034);
        }
      }
      draw(i,L,face,ribbon);
    });
  }
  function solid(p,lo,hi,key){
    walls(p,(_i,_L,face)=>face(key,lo,hi));
    cap(p,hi,key);
  }
  // Retain every podium vertex, including the two jogs and party wall.
  const deck=7.65;
  walls(b.p,(i,L,face,ribbon)=>{
    if(L<7||(b.f?.[i]&1)){face(plaster,-3,deck);return;}
    const panes=Math.round(L/1.53);
    face('plinthArch',-3,.29);
    ribbon(.29,2.4,panes);
    face(plaster,2.4,4.17);
    ribbon(4.17,5.94,panes);
    face(plaster,5.94,deck);
    face(metal,deck-.13,deck,.025);
  });
  cap(b.p,deck);
  const west=rect(-29.02,-22.3,-11.88,12.05);
  walls(west,(i,L,face,ribbon)=>{
    face(plaster,deck,8.98);
    ribbon(8.98,10.82,Math.round(L/1.5));
    face(plaster,10.82,12.44);
    face(white,12.32,12.44,.04);
  });
  cap(west,12.44,'roofFlatWhite');

  const axis=i=>-.59+3.625*i;
  solid(rect(-.74,21.32,-7.77,8.03),deck,9.52,plaster);
  const levels=[22.1,24.9,27.7,30.4,33.4,36.1,33.6];
  for(let i=0;i<7;i++){
    const u=axis(i);
    const rib=rect(u-.134,u+.134,-7.75,8.02);
    // Continuous windowless dividing walls. Only the narrow central
    // recess on the exposed low end interrupts the concrete.
    walls(rib,(side,L,face)=>{
      if(i===0&&side===0){
        face(plaster,9.52,levels[i],0,0,7.36);
        face(metal,9.52,levels[i],0,7.36,9.15);
        face(plaster,9.52,levels[i],0,9.15,L);
      }else face(plaster,9.52,levels[i]);
    });
    cap(rib,levels[i],'roofFlatWhite');
    if(i===6)break;
    const ramp=i<4;
    const floorCount=(ramp?2:3)+i;
    const slab=rect(u+.113,axis(i+1)-.113,-6.84,7.08);
    const h=10.14+floorCount*2.83;
    walls(slab,(side,L,face,ribbon)=>{
      if(side===0||side===2)return;
      face(metal,9.52,10.14);
      for(let j=0;j<floorCount;j++){
        const start=10.14+j*2.83;
        face(plaster,start,start+.67);
        ribbon(start+.67,start+2.56,3);
        face(white,start+2.56,start+2.83);
      }
    });
    if(!ramp){cap(slab,h);continue;}
    // Light diagonal fascia on the first four terraces. Its lower edge
    // starts one pitch higher in each successive bay on the south face.
    const bottom=slab.map(([x,z])=>[x,y(h),z]);
    const roof=slab.map(([x,z],k)=>[x,y(h+(k<2?1.18:3.85)),z]);
    for(const j of [1,3]){
      const next=(j+1)%4;
      builder.addQuad(plaster,bottom[j],bottom[next],roof[next],roof[j],
        [0,0],[1,0],[1,1],[0,1.2],j===1?[s,0,c]:[-s,0,-c],null,true);
    }
    builder.addQuad('roofBitumen',...roof,[0,0],[0,4],[1,4],[1,0],up,null,true);
  }
  // The high shaft stands on the southern half of the two tallest bays.
  const core=rect(13.71,21.31,-1.34,8.56);
  solid(core,29.89,37.85,plaster);
  cap(core,29.89,'roofSoffit',[0,-1,0]);
  const coping=rect(13.62,21.40,-1.43,8.65);
  solid(coping,37.85,peak,'roofFlatWhite');
  cap(coping,37.85,'roofSoffit',[0,-1,0]);
}
