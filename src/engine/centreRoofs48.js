import {postSideBands} from './postOffice76.js';
import {postEntrance77} from './postEntrance77.js';
import {squareMesh,drawSquareRoof} from './squareRoofMesh.js';
import {roofBox} from './rimava.js';
import {centreElevation,renderCentreTrim} from './centreFronts.js';
import {buildElevation} from './squareMasonry.js';

// Registered centre flight (public/airborne/centre.bin.gz, class 1).
// Robust plane fits on the inset polygons, checked against SRF1 where
// available. U runs along p[edge] to p[edge+1], V inward. The minimum
// of each coordinate is 0. Each triple is aU + bV + c metres above
// yg + .14. Intersect each roof's slopes, then unite the roof volumes.
// Steep planes close the vertical steps, not additional pitched roofs.
const profiles={
  // K. Mikszátha 45. The two long pitches meet a lower return, and
  // a narrow bright stack breaks the skyline near their common crest.
  4500:{edge:0,h:6.62,color:'#ddd3bc',wings:[
    [[.7058,-.0196,7.0222],[-.7447,-.0126,13.6979]],
    [[-.0012,-.7566,9.3915],[.74,0,3.54]]
  ]},
  // Tomášikova 4. The taller parallel eave at V<1 belongs to the
  // adjoining wall. Do not lift the roof to its measured 9.5 m.
  4558:{edge:2,h:3.72,color:'#e2c7af',wings:[
    [[.0019,-.8193,9.6262],[.0357,.8042,3.7289],[.84,0,2.77]],
    [[.0387,-.8168,6.9708],[-.8375,.0106,10.1749]]
  ]},
  // Tomášikova 8. The raised corner returns across the second pitch.
  4553:{edge:0,h:3.96,color:'#d5b896',wings:[
    [[-.029,.9573,1.1719],[-.0362,-.9893,15.1471]],
    [[-.5572,-.0065,15.9891],[.4903,.0276,-1.2276],[0,.91,.86]]
  ]},
  // Corner building on Tomášikova 2. A low shed abuts the inner angle
  // of the two tiled wings. Keep both photographed front elevations.
  2184:{edge:2,h:9.59,floor:2.86,customWalls:[0,4],color:'#c7c9d0',wings:[
    [[.575,-.0286,9.6472],[-.0174,.724,9.9899],[-.6321,-.007,17.7341],[-65,0,893]],
    [[.575,-.0286,9.6472],[-.0174,.724,9.9899],[-.0152,-.801,17.5666],[0,-65,691.2]],
    [[0,0,9.59],[0,-65,691.2]],
    [[0,0,9.59],[-65,0,893]],
    [[.0087,-.3747,7.6064]]
  ]},
  // The roof rises by one step along this long narrow courtyard.
  2183:{edge:6,h:5.4,floor:2.86,customWalls:[1,2,3,4,5],color:'#d8c8ae',wings:[
    [[-.0221,-.6093,5.4842]],
    [[.0017,-.6193,11.7064],[60,0,-175.8]],
    [[.0112,-.6764,13.2734],[60,0,-686.3]]
  ]},
  // Svätoplukova 3. Low lean-to on one side of the main gable.
  // Its slope is continued over the unsampled corner.
  2401:{edge:2,h:6.94,color:'#d3c7b2',wings:[
    [[.7735,-.0034,4.3116],[-.7492,-.0006,17.8884]],
    [[.2175,-.0132,7.0578],[-.7492,-.0006,17.8884]]
  ]},
  // Svätoplukova 13. Hipped front, crossing return and a short hip
  // ending above the small projection at the end of the building.
  4512:{edge:4,h:6.39,color:'#ddcfba',wings:[
    [[-.0302,.6837,6.7013],[-.0351,-.7602,15.8853],[.5693,.0181,6.7283],[-.7486,-.0707,22.0022]],
    [[.5693,.0181,6.7283],[-.6829,-.0496,15.9101],[-.0302,.6837,6.7013]],
    [[-.5553,-.0563,18.56],[-.47,.2397,14.7812],[.65,0,-4.21],[0,-.8,14.65]]
  ]},
  // The transverse gable intersects the centre of the main pitch.
  2156:{edge:2,h:4.39,color:'#c4ad8c',wings:[
    [[.0078,-.8726,10.0182],[-.0018,.8884,4.7597]],
    [[.8585,.0247,2.9375],[-.8557,-.0317,11.8505]]
  ]},
  // Jánošíkova 1. 37,950 supported flight samples across 71.8% of
  // the plan. SRF1 confirms the courtyard gate, the long lower roof,
  // and the change to a taller wing at the eastern end. The elevator
  // enclosure and its upper storey remain separate in reviewedRoofs.
  2198:{edge:5,h:10.5,floor:2.41,customWalls:[0,1,2,3,5],color:'#dbb88d',wings:[
    [[-.0169,-.0036,10.7052],[-75,0,2756.5]],
    [[0,0,10.58],[75,0,-3604.6],[0,-75,1572.4]],
    [[-.0004,-.0047,5.072],[0,70,-1312.88]],
    [[-.0035,.0986,2.9001],[0,70,-1011.4],[0,-70,1328]],
    [[0,.0306,7.9921],[0,70,-547.8],[0,-70,784.4]],
    [[0,0,5.39],[0,50,-919.61],[0,-50,951.39]]
  ]}
};

export function prepareCentreRoofs48(models){
  for(const b of models){
    const s=profiles[b.i];
    if(!s || !b.rf || b.ho?.length || b.airborneRoof || b.squareRoof)continue;
    const [x,z]=b.p[s.edge],[a,c]=b.p[(s.edge+1)%b.p.length];
    const length=Math.hypot(a-x,c-z),dx=(a-x)/length,dz=(c-z)/length;
    const u=Math.min(...b.p.map(([X,Z])=>(X-x)*dx+(Z-z)*dz));
    const v=Math.min(...b.p.map(([X,Z])=>(X-x)*dz-(Z-z)*dx));
    const wings=s.wings.map(wing=>wing.map(([a,c,h])=>[a,c,h-a*u-c*v]));
    b.centreRoof48=squareMesh(b,{edge:s.edge,eave:s.h,floor:s.floor,customWalls:s.customWalls,wings});
    b.h=s.h;
    b.calibrated=false;
    b.estimate={source:'airborne',h:s.h};
    // The top here is the roof itself, excluding chimneys and lift heads.
    b.surveyRidge=Number(b.centreRoof48.top.toFixed(2));
    b.rise=Number((b.surveyRidge-b.h).toFixed(2));
    b.rf={m:b.i===2198?'flat':'hip'};
  }
}

// Split the post-office street elevations into the same intervals as
// the roof, keeping the registered openings in their original positions.
function segments(i,L){
  switch(i){
    case 0:return [[0,19.24,10.5],[19.24,L,4.81]];
    case 1:return [[0,L,4.81]];
    case 3:return [[0,5.42,4.81],[5.42,L,9.88]];
    case 5:return [[0,36.61,9.97],[36.61,48.2,2.39],[48.2,L,10.5]];
    default:return [];
  }
}
export function renderCentreWall48(b,i,builder,base,dem,grid){
  if(!b.centreRoof48?.customWalls?.includes(i))return false;
  if(b.i!==2198 || i===2)return true; // Full-height infill in drawSquareRoof.
  if(i===1&&postEntrance77(b,builder,base,grid))return true;
  const source=centreElevation(b,i);
  const [x,z]=b.p[i],[a,c]=b.p[(i+1)%b.p.length],len=Math.hypot(a-x,c-z);
  const dx=(a-x)/len,dz=(c-z)/len;
  for(const [l,r,h] of segments(i,len)){
    const plan={...source,eave:h,floors:source.floors.map(f=>({...f,openings:f.openings
      .filter(o=>o.x>=l&&o.x<r).map(o=>({...o,x:o.x-l}))})).filter(f=>f.openings.length)};
    const surface=u=>dem.surfaceAt(x+(l+u)*dx,z+(l+u)*dz)-base;
    if(plan.floors.length){
      const side=i===0&&l===0&&Math.abs(len-37.71)<.05;
      const rear=i===5&&l===48.2&&Math.abs(len-67.42)<.05;
      if(side||rear){
        plan.eave=5.23;
        plan.floors=plan.floors.slice(0,1);
        postSideBands(builder,base,b.h,rear);
      }
      buildElevation(builder,plan,b.i,[x+l*dx,z+l*dz],[dx,dz],[-dz,0,dx],r-l,base,plan.eave*b.h/10.5,surface);
    }else{
      const at=(u,t)=>[x+dx*u,base+t,z+dz*u];
      const top=h*b.h/10.5;
      builder.addQuad('plasterClean',at(l,-2.6),at(r,-2.6),at(r,top),at(l,top),
        [0,0],[4,0],[4,1],[0,1],[-dz,0,dx],[.29,.22,.16]);
    }
  }
  if(i===5&&Math.abs(len-67.42)<.05){
    // Registered run 43 shows two dark red infills above the doors.
    // The thin upright at U=12.59 begins below the lintel and has a
    // lighter cap above the roof edge. Its fixings are estimated.
    const frame={x,z,dx,dz},shift=b.h-10.5;
    const upright=(u,d,w,t,lo,hi,rgb)=>roofBox(builder,frame,u,d,
      base+lo+shift,base+hi+shift,w,t,'plasterClean',rgb);
    for(const mid of [6.24,12.20])
      upright(mid,.018,.87,.084,5.38,7.10,[.223,.042,.044]);
    const rust=[.27,.13,.073];
    upright(12.59,.16,.17,.19,3.54,10.64,rust);
    upright(12.59,.16,.18,.21,10.64,11.50,[.44,.45,.51]);
    for(const y of [3.81,7.26,10.33])
      upright(12.59,.114,.24,.31,y,y+.069,rust);
  }
  renderCentreTrim(b,i,builder,base);
  return true;
}

// Close only the part above each street wall. Never leave a second,
// solid panel in front of the glazing. The roof clipper can subdivide
// a perimeter edge on either side of an opening.
function postBuilder(b,builder,yTop) {
  const base=yTop-b.h;
  const lines=[0,1,3,5].map(i=>{
    const [x,z]=b.p[i],[a,c]=b.p[i+1],L=Math.hypot(a-x,c-z);
    const dx=(a-x)/L,dz=(c-z)/L;
    return {i,L,u:([X,,Z])=>(X-x)*dx+(Z-z)*dz,d:([X,,Z])=>(X-x)*dz-(Z-z)*dx};
  });
  return {
    addTri:(...args)=>builder.addTri(...args),
    addQuad(key,a,c,d,e,t,u,v,w,n,color){
      const edge=lines.find(q=>Math.abs(q.d(a))+Math.abs(q.d(c))<.0001);
      if(!edge)return builder.addQuad(key,a,c,d,e,t,u,v,w,n,color);
      const l=edge.u(a),r=edge.u(c);
      if(r<=l+.000001)return;
      const at=(s,h)=>{
        const k=(s-l)/(r-l);
        return [e[0]+k*(d[0]-e[0]),h??e[1]+k*(d[1]-e[1]),e[2]+k*(d[2]-e[2])];
      };
      for(const [left,right,h] of segments(edge.i,edge.L)){
        const start=Math.max(left,l),end=Math.min(right,r),bottom=base+h*b.h/10.5;
        if(end<=start+.000001)continue;
        const p=at(start),q=at(end),span=(end-start)/3;
        p[1]=Math.max(bottom,p[1]);q[1]=Math.max(bottom,q[1]);
        if(p[1]>bottom+.00001 || q[1]>bottom+.00001)builder.addQuad(key,at(start,bottom),at(end,bottom),q,p,
          [0,0],[span,0],[span,(q[1]-bottom)/3],[0,(p[1]-bottom)/3],n,color);
      }
    }
  };
}

export function renderCentreRoof48(b,builder,yTop,key,color){
  const profile=b.centreRoof48;
  if(!profile)return false;
  const s=profiles[b.i],dest=b.i===2198?postBuilder(b,builder,yTop):builder;
  drawSquareRoof(dest,{...b,squareRoof:profile,square:{color:s.color}},yTop,key,color);
  if(b.i===2198&&b.p.length===10&&profile.x===-420&&profile.z===-38.7){
    // Jánošíkova 1. Two reddish boxes on the low wing, independently
    // resolved by flight points and route 43. The line spanning several
    // roofs at 13.5 m is above both and is not part of either stack.
    const {x,z,tx:dx,tz:dz}=profile,origin={x,z,dx,dz},base=yTop-profile.eave;
    for(const [u,v,top] of [[31.24,-1.92,12.12],[33.72,-1.94,12.40]]){
      roofBox(builder,origin,u,v,base+9.98,base+top-.12,.58,1.26,'plasterClean',[.232,.105,.093]);
      roofBox(builder,origin,u,v,base+top-.12,base+top,.72,1.44,'anthraciteMetal',[.34,.34,.36]);
    }
  }
  if(b.i===4558&&b.p.length===7&&profile.x===-398.5&&profile.z===-168.1){
    // Tomášikova 391/4. The taller eave crosses the shared edge by up
    // to 0.8 m. A separate stack projects through the low roof. Fourteen
    // airborne cap returns at 10.25–10.40 m and returns along the sides
    // locate it inside this footprint, away from the party wall.
    const {x,z,tx:dx,tz:dz}=profile,base=yTop-profile.eave;
    // The two visible sides turn 6.2 degrees from the shared edge.
    const c=Math.cos(.109),s=Math.sin(.109);
    const stack={x:x+8.78*dx+1.03*dz,z:z+8.78*dz-1.03*dx,
      dx:c*dx-s*dz,dz:s*dx+c*dz};
    roofBox(builder,stack,0,0,base+4.25,base+10.14,.76,.80,'plasterClean',[.50,.335,.245]);
    roofBox(builder,stack,0,0,base+10.14,base+10.22,.82,.90,'plasterClean',[.38,.26,.20]);
    roofBox(builder,stack,0,0,base+10.22,base+10.36,.88,.98,'plasterClean',[.19,.14,.15]);
  }
  if(b.i===4500){
    // Airborne top returns at U 5.0–5.4 and V 5.0–6.2. The ground
    // pass resolves the upper cap at 13.15–13.30. The broad upper
    // returns at the far end of this parcel have no matching roof plane.
    const {x,z,tx:dx,tz:dz}=profile,origin={x,z,dx,dz},base=yTop-profile.eave;
    roofBox(builder,origin,5.1,-5.57,base+9.32,base+13.13,.72,1.52,'plasterClean',[.77,.755,.71]);
    roofBox(builder,origin,5.1,-5.57,base+13.12,base+13.26,.94,1.71,'plasterClean',[.79,.786,.76]);
  }
  return true;
}
