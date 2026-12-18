// Plan frames fitted to each school's OSM perimeter. Additional volumes use
// SRF1 sections in their own local street datum, not a single maximum across
// the whole site. Different scan passes are vertically offset by metres.
// The orthophoto resolves the long ridges and membranes, but not the exact
// construction of the joinery. Window frames and flashings are estimates.
import {roofBox} from './rimava.js';
import {gymnasiumSpine65} from './gymnasium58.js';
import {renderSchool610} from './school610.js';

const frames = {
  909: [-1496.70357,47.66919, -.72612152,-.68756639],
  1795: [-1524.46581,163.11407, -.68428593,.7292138],
  2827: [-61.25285,591.17115, .47914919,-.87773347],
};

export function renderCampusRoof(b,builder,base,roofKey,roofRgb) {
  if(b.i===610 && b.p.length===38 && b.rf?.m==='flat'){
    renderSchool610(b,builder,base,roofKey,roofRgb);
    return true;
  }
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
    // The highest band is behind the intermediate 14.45 m return.
    // Its front follows V=31.4 in the frame used by gymnasium58.
    const spine=frame(62.363,40.85685,.07229815);
    gymnasiumSpine65(builder,spine,eave,cool);
    const hall=frame(46.3,25.9,.065);
    // HRES shows two equal white slopes over the hall. Preserve
    // the existing short fascia. The shallow rise is an estimate.
    solid(hall,0,0,.035,.68,28.08,15.77,'plasterClean',warm);
    const at=(u,v,h)=>[hall.x+u*hall.dx-v*hall.dz,eave+h,hall.z+u*hall.dz+v*hall.dx];
    for(const s of [-1,1]){
      const edge=s*7.885,x=s*14.04;
      builder.addQuad('roofFlatWhite',at(-14.04,edge,.68),at(14.04,edge,.68),
        at(14.04,0,1.52),at(-14.04,0,1.52),[0,0],[6,0],[6,2],[0,2],[0,1,0],undefined,true);
      builder.addTri('plasterClean',at(x,-7.885,.68),at(x,7.885,.68),at(x,0,1.52),
        [0,0],[3,0],[1.5,.2],[s*hall.dx,0,s*hall.dz],warm);
    }
    const strip=frame(72.19,22.53,Math.PI/2+.065);
    solid(strip,0,0,.12,.43,34.8,2.91,'anthraciteMetal');
    for(const u of grid(17,2.02)) solid(strip,u,0,.42,.49,1.88,2.65,'winGlassModern');
  }
}
