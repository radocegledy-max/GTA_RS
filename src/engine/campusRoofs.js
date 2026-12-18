// Plan frames fitted to each school's OSM perimeter. Additional volumes use
// SRF1 sections in their own local street datum, not a single maximum across
// the whole site. Different scan passes are vertically offset by metres.
// The orthophoto resolves the long ridges and membranes, but not the exact
// construction of the joinery. Window frames and flashings are estimates.
import {roofBox} from './rimava.js';

const frames = {
  610: [-698.29946,207.52849, .38710469,-.92203577],
  909: [-1496.70357,47.66919, -.72612152,-.68756639],
  1795: [-1524.46581,163.11407, -.68428593,.7292138],
  2827: [-61.25285,591.17115, .47914919,-.87773347],
};

export function renderCampusRoof(b,builder,base) {
  const values = frames[b.i];
  if (!values || b.rf?.m!=='flat') return;
  const [x,z,dx,dz] = values, eave = base+b.h;
  const point = (a,v) => [x+a*dx+v*dz,z+a*dz-v*dx];
  // Local plan V runs in the opposite direction to roofBox's depth axis.
  function frame(a,v,angle=0) {
    const [x,z] = point(a,v), c=Math.cos(angle), s=Math.sin(angle);
    return {x,z,dx:dx*c+dz*s,dz:dz*c-dx*s};
  }
  const warm = [.76,.735,.665], cool = [.57,.625,.67];
  function solid(f,u,v,lo,hi,w,d,key='plasterClean',colour) {
    roofBox(builder,f,u,-v,eave+lo,eave+hi,w,d,key,colour);
  }
  function tier(f,w,d,h,colour,finish='roofFlatWhite') {
    solid(f,0,0,.035,h-.18,w,d,'plasterClean',colour);
    solid(f,0,0,h-.18,h-.04,w+.18,d+.18,'anthraciteMetal');
    solid(f,0,0,h-.04,h,w+.1,d+.1,finish);
  }
  function row(f,centres,depth,lo,hi,width) {
    const sign=Math.sign(depth);
    const pane=(u,v,b,t,w,d,key)=>solid(f,u,depth+v*sign,b,t,w,d,key);
    for(const u of centres){
      pane(u,.031,lo,hi,width,.085,'trimWhite');
      pane(u,.082,lo+.09,hi-.09,width-.17,.04,'winGlassModern');
      pane(u,.119,lo+.07,hi-.07,.065,.059,'trimWhite');
      pane(u,.14,lo-.055,lo+.02,width+.16,.32,'winFrameDark');
    }
  }
  const grid=(n,p)=>Array.from({length:n},(_,i)=>(i-(n-1)*.5)*p);
  if(b.i===909) {
    // The central teaching wing has one more storey than the west wing.
    // Two groups of classroom windows straddle a recessed stairwell.
    const main=frame(46.1,26.24,Math.PI/2);
    tier(main,51.25,16.76,3.98,warm,'roofBitumen');
    const bays=[-22.85,-19.94,-17.03,-14.12,-6.8,-3.89,-.98,1.93,4.84,7.75,10.66,13.57,16.48,19.39,22.3];
    for(const side of [-1,1]) {
      row(main,bays,side*8.38,.67,2.77,2.38);
      row(main,[-11,-8.93],side*8.38,.51,2.91,1.11);
    }
    // Small roof-access housing inside the connecting wing.
    tier(frame(30,60.9),6.1,5.3,.77,cool,'roofBitumen');
  } else if (b.i===610) {
    // The taller glazed teaching wing, narrow stair core and dark pitched
    // hall roof are three separate volumes on the same perimeter.
    const main=frame(54.65,66.94,.035);
    tier(main,62.9,9.12,3.41,[.84,.85,.835]);
    for(const side of [-1,1]) row(main,grid(20,3.03),side*4.56,.59,2.62,2.6);
    tier(frame(20.24,62.81,.035),4.63,14.26,5.04,cool);
    const f=frame(89.24,35.28,Math.atan2(50,10.93));
    const at=(u,v,y)=>[f.x+u*f.dx+v*f.dz,eave+y,f.z+u*f.dz-v*f.dx];
    for(const sign of [-1,1]){
      const u=25.05*sign;
      builder.addTri('plasterClean',at(u,-7.3,.07),at(u,7.3,.07),at(u,0,2.84),
        [0,0],[4,0],[2,1],[f.dx*sign,0,f.dz*sign],warm);
      const n=[f.dz*sign*.31,.95,-f.dx*sign*.31];
      builder.addQuad('roofSlate',at(-25.08,7.4*sign,.38),at(25.08,7.4*sign,.38),
        at(25.08,0,2.89),at(-25.08,0,2.89),[0,0],[14,0],[14,2.2],[0,2.2],n);
      solid(f,0,sign*7.3,.06,.42,50.12,.16,'anthraciteMetal');
    }
    solid(f,0,0,2.82,2.94,50.2,.25,'anthraciteMetal');
  } else if (b.i===1795) {
    // Keep the gym and its high glazing independent of the street wing.
    const teaching=frame(33.1,8.52);
    tier(teaching,39.52,9.85,2.55,warm,'roofBitumen');
    row(teaching,grid(12,2.93),-4.925,.58,2,2.36);
    tier(frame(48.7,9.95),6.48,9.35,3.33,cool);
  } else if (b.i===2827) {
    // The absolute cloud top is 16.4 m, but nearby paving in that same
    // pass is at 4.5–5.7 m. The existing 9.91 m BU reference describes
    // the lower section. Preserve the step over the continuous roof strip.
    const spine=frame(61.1,47.84,.065);
    tier(spine,64.16,6.51,1.71,cool);
    row(spine,grid(21,2.94),-3.255,.53,1.34,2.61);
    const hall=frame(46.3,25.9,.065);
    tier(hall,28.08,15.77,.68,warm);
    const strip=frame(72.19,22.53,Math.PI/2+.065);
    solid(strip,0,0,.12,.43,34.8,2.91,'anthraciteMetal');
    for(const u of grid(17,2.02)) solid(strip,u,0,.42,.49,1.88,2.65,'winGlassModern');
  }
}
