import {hotel59Sign} from './hotel59.js';
import {Color} from 'three';

// Street and courtyard faces around Hlavné námestie. Metres from p[edge]
// along that edge, heights relative to yg + 0.14. Atlas photographs can be
// vertically cropped at the old eave, so use the registered SRF1 sections
// for heights, never stretch a picture to the height of the roof.
// These plans affect the wall mesh only. The existing footprint, elevation,
// collider, roof and all other faces retain their independent surveys.
const plans = new Map();
export function centreElevation(b, edge) {
  if(b.hatvaniho103&&edge===3)return plans.get('4572_full');
  return plans.get(b.i+'_'+edge);
}

function add(key, eave, style, color, ground, trim, ...floors) {
  plans.set(key, {eave,style,color:'#'+color,ground:'#'+ground,trim:'#'+trim,floors});
}
const row = (bottom,top,...groups) => ({
  bottom,top,openings:groups.flat().sort((a,b)=>a.x-b.x),
});
const run = (xs,w,type='window',b,t) => xs.map(x=>({x,w,type,b,t}));
const door = (x,w,t,type='door') => ({x,w,b:0,t,type});
const shop = (x,w,b,t) => ({x,w,b,t,type:'shop'});

// Hlavné námestie 16A. The narrow splayed wall is a separate arched
// entrance. The section through the window extends beyond the atlas crop.
add('2020_0',8.78,'plain','e3dfe4','c6c3cd','f5f2ee',
  row(0,3.49,{...door(1.24,1.4,3.49,'portal'),recess:.35,landing:.48}),
  row(5.46,7.29,{x:1.21,w:.89,type:'arch',recess:.395}));
plans.get('2020_0').casement='#572f29';

// No. 15, atlas 13, inner front and return. The salmon centre interrupts
// the two groups of upper windows. The ground row turns at the short wall.
for (const [edge, ground, upper] of [
  [0,row(1.28,2.01,run([.76],.84)),row(5.64,6.12,run([.94],.79))],
  [1,row(.52,2.79,shop(.58,1.03),door(1.64,1.01,2.74),shop(3.12,1.78),
    door(5.61,2.49,3.09,'portal'),shop(8.82,2.62),door(10.85,1.16,2.7),shop(12.51,2.01)),
    row(4.44,6.06,run([.71,1.76,2.79,8.64,9.71,11.69,12.68],.58))],
  [2,row(.53,2.11,shop(1.59,1.43),shop(2.94,1.09),door(6,1.04,1.99),shop(9.25,3.69,1.82,2.68)),
    row(4.41,5.97,run([3.21,4.24,6.55,7.72,8.74],.57))],
]) add('2167_'+edge,8.01,'modern','acccbb','cd806f','e8e4d8',ground,upper);

// B. Bartóka 2. The four blocked windows and four blind arches on the
// left are handled as relief below, not perforations with reflective panes.
const upper3117 = [10.02,12.22,14.07,17.55,19.36,22.58];
add('3117_1',9.1,'plain','efe2c8','d6bea6','f4e3bf',
  row(.54,3.51,run([17.55,22.58],1.09,'arch'),door(19.36,1.19,3.53,'portal')),
  row(5.13,6.78,run(upper3117,.98)));

// Atlas views 3112_0 and 3112_2 each show one narrow recessed bay,
// separated from the right-hand return by a broad solid panel.
add('3112_0',5.28,'modern','b9b6b3','b9b6b3','d8d2c8',row(.81,2.68,run([2.77],1.38)));
add('3112_2',5.28,'modern','a9b5c3','a9b5c3','cbd1d7',row(.8,2.62,run([3.47],1.36)));
add('2156_0',3.99,'modern','c88164','c88164','eadbc9',
  row(.21,2.63,run([2.73,4.7,6.69,8.47],.96,'shop')));
for (const j of [1,3]) add('2156_'+j,3.99,'modern','85b4cd','85b4cd','e1dac6',
  row(0,2.64,door(j===1?3.47:3.26,.94,j===1?2.68:2.59)));

// Courtyard at 45/26 and the blind return at 42/23. Four gaps in the
// plaster strip of 2185 align with the low openings below them.
add('2185_4',10.27,'plain','e5bdb8','dbada5','eed7cc',
  row(.46,3.14,run([4.91,7.14,8.94],1.22),door(2.42,1.25,3.28)),
  row(4.52,6.82,run([2.46,4.9,7.08,8.91],1.19)));
add('2094_4',9.22,'plain','cbd5ba','cbd5ba','e0ded0',row(0,0));

// The post office. Red spandrels and masonry interrupt the long upper
// window bands. Do not copy the repetitive office windows onto the lower
// portion facing the parking lot. Room volumes above the parapet are
// handled separately in reviewedRoofs.
const post = (edge,...floors) => add('2198_'+edge,10.5,'modern','e1bf92','d9b084','dad6ce',...floors);
post(0,
  row(1.92,3.62,run([9.34,21.42],4.49),door(14.71,.98,3.1),shop(16.66,2.14,1.13,3.12),
    run([34.63],1.33)),
  row(5.39,7.11,run([4.59,10.61,16.75],4.73)),
  row(8.73,10.31,run([4.59,10.61,16.75],4.73)));
// The long opening here is a group of ground-floor entry doors.
post(1,row(.41,2.81,shop(7.23,1.54),door(8.87,1.53,2.79),shop(10.55,1.55)));
post(3,
  row(2.87,3.68,shop(2.62,4.97,.23,3.58),run([8.87,14.87,20.87,26.86,32.87,38.85],4.63),
    door(39.72,1.46,2.33)),
  row(5.38,7.12,run([8.75,14.75,20.75,26.75,32.75,38.75],4.78)));
post(5,
  row(2.91,3.74,door(11.04,1.38,2.31),door(17.23,1.14,2.32),
    run([10.28,17.07],1.37,'window',2.62,3.62),run([21.3,27.34,51.91,57.95],4.65),
    run([26.9],.98,'window',.92,1.39),shop(64.02,5.39,.39,3.72)),
  row(5.36,7.1,run([3.45,9.52,15.57],4.71),run([22.42],2.08,'window',6.21,7.09),
    run([27.34,33.38],4.56,'window',6.21,7.09),run([28.1,35.18],.94,'window',4.69,5.05),
    run([51.96,57.99,64.04],4.68)),
  row(8.73,10.34,run([51.96,57.99,64.04],4.68)));

// B. Bartóka 20. SRF1 25/26, plus 43 after the half-metre vertical
// offset at both cornices. The two rectangular timber doors are flush
// with the pavement. The last basement window is offset from the upper
// rows. Do not copy the corner pilasters of the generic classic style.
const bartok = (edge,axes,ground) => add('2128_'+edge,16.41,'plain','bac5a6','b3be9c','e8e6d3',
  ground,row(3.96,6.21,run(axes,1.13)),row(8.76,10.64,run(axes,1.1)));
bartok(5,[3.17,5.97,8.7,11.44,14.18,17.04,21.4,25.02,28.39],
  row(.18,2.18,run([3.17,17.04,25.02,28.39],1.49,'shop'),
    door(5.97,1.49,2.18),door(10.03,2.5,2.34,'portal'),door(14.18,1.36,2.18),door(21.33,2.64,2.4,'portal')));
bartok(3,[5.37,8.04,12.16,16.09,18.85],row(.24,1.52,run([5.37,8.04,16.09,18.85],.82),
  door(12.16,2.2,2.26,'portal')));
bartok(4,[3.32,7.12,11.47,15.46],row(.24,1.52,run([3.31,7.09,11.51,16.73],.86)));

// The low shopfronts on I. Hatvaniho. The arched portal on 584/8
// contrasts with the broad flat-headed gate on 64/12.
add('4572_3',3.8,'classic','e2bfa5','e2bfa5','e9d8c1',
  row(1.75,3.46,door(1.17,.97,3.46),run([3.12,5.08],1.02),door(8.1,1.94,3.55,'portal')));
// The original crop is retained for the short, unregistered template.
// In the actual scene the façade spans two levels. Register the two
// entries and their arched head against the full-height depth section.
add('4572_full',10.40,'classic','dec4b0','e2bfa5','e9d8c1',
  row(1.86,3.74,{...door(1.72,1.08,3.82),recess:.56},run([3.62,5.55],1.06),
    {...door(8.57,2.22,4.22,'portal'),recess:.36}),
  row(5.89,8.05,run([1.66,3.60,5.61,8.58],1.10)));
plans.get('4572_full').casement='#513c35';
// The camera frame only covers the shop floor. Keep the two high
// openings recorded by the full-height section above the original crop.
add('5348_3',10.05,'plain','a5adbf','a5adbf','cdd2db',
  row(.9,2.92,run([1.26,3.54,5.71],.94,'shop'),door(8.35,2.24,3.4)),
  row(5.51,7.15,run([2.955],2.05),run([7.69],1.58,'window',5.55,7.08)));
// The narrow pane next to the door shares its surround. In each of
// the four runs the three recesses are separated by solid piers.
add('4540_3',3.9,'modern','77818e','77818e','c9c7c1',
  row(.57,3.59,{...door(1.82,1.05,3.6),recess:.43},{...shop(2.67,.54),recess:.43},
      {...shop(4.80,1.66),recess:.43},{...shop(7.62,2.16),recess:.46}));

// Malohontská and adjacent service elevations. The two rows on 2396
// have pairs on the first two axes, followed by three pairs after a gap.
const pairs = [2.97,4.28,6.78,7.5,8.52,9.31,10.44,11.13];
add('2396_4',7.24,'modern','d3d5d9','e9e9ea','f1f0ec',
  row(1.16,2.84,run(pairs,.57),door(15.71,4.44,2.11)),
  row(4.67,6.04,run(pairs,.58),run([15.58],4.61)));
add('2396_2',7.24,'modern','ecebe7','ecebe7','e0e0df',
  row(0,1.96,door(4.23,1.38,1.94),run([2.02],.51,'window',2.59,2.93)));
add('2390_7',4.64,'plain','de806d','de806d','ccc4b8',
  row(2.01,2.79,run([2.81,8.75,16.72],1.71),door(19.18,1.04,2.75)));
add('2385_1',7.43,'house','e4e0d9','e4e0d9','d6d3cf',
  row(1.93,2.93,run([7.61,10.06,13.66,16.13,19.61,22.1],1.27)),
  row(4.9,6.47,run([1.69,4.15,7.62,10.07,13.67,16.13,19.62,22.1],1.37)));
add('2385_3',7.43,'house','e8e7e2','e8e7e2','d8d6cf',
  row(1.99,2.92,run([8.58,11.02,14.71],1.28),door(17,1.24,2.9),door(20.52,1.18,2.94)),
  row(4.85,6.44,run([8.57,11.02,14.68,17,20.52,22.89],1.33),
    // Small high light beyond the three pairs, station adjusted by the
    // same 0.39 m measured on the neighbouring axes in pass 43.
    run([28.21],.72,'window',5.31,6.57)));
for (const [edge,xs] of [[0,[3.74,5.69]],[2,[.99,1.99]],[3,[7.16,8.28,11.21]]]) {
  add('2056_'+edge,7.59,'house','d9d9d6','d9d9d6','f6f5f0',
    row(1.76,2.93,run(xs,.74)),row(5.68,6.61,run(xs,.74)));
}

// B. Bartóka 20A. The light piers and dark recessed panels are continuous
// between the shops and the upper windows. Preserve the 3/5/3 rhythm.
const shops3101 = [[1,[2.32,5.54,8.72]],[2,[3.67,7.77,11.87,16.02,20.1]],[3,[2.42,5.63,8.87]]];
for (const [edge,xs] of shops3101) {
  const pos=edge===3?.39:0, w=edge===2?1.91:1.82;
  add('3101_'+edge,10.93,'modern','d7cfd0','d7cfd0','c9c2c2',
    row(.32+pos,3.16+pos,run(xs,w,'shop')),
    row(5.08+pos,6.85+pos,run(xs,w)));
}
// The one-storey return beside B. Bartóka 20A. The old 3.8 m crop
// stopped part way up the transoms. Photos 3102_2, _3 and full-height
// SRF1 returns in passes 25 and 43 show glazing to 4.9 m above grade.
// Keep the third opening of edge 1 behind the red cabinet.
for(const [i,xs,w,recess,divisions] of [
  [1,[2.69,7.43,12.16],2.58,.246,3],
  [2,[2.64],2.18,.16,3],
  [3,[2.79,6.45,10.17,13.85,17.57],1.91,.255,2]
]){
  const key='3102_'+i;
  add(key,6.58,'modern','eadfd6','eadfd6','d3cccc',
    row(.18,4.91,xs.map(x=>({...shop(x,w),recess}))));
  Object.assign(plans.get(key),{casement:'#27262b',transoms:false,divisions});
}

// Fine details legible on a particular wall. The relief scales vertically
// with height edits, just as squareBays scales the neighbouring windows.
export function renderCentreTrim(b,edge,builder,base) {
  const plan=centreElevation(b,edge);
  if (!plan) return;
  const [x,z]=b.p[edge], [ex,ez]=b.p[(edge+1)%b.p.length];
  const len=Math.hypot(ex-x,ez-z), tx=(ex-x)/len,tz=(ez-z)/len;
  const n=[-tz,0,tx],scale=b.h/plan.eave;
  const point=([u,y,d])=>[x+u*tx-d*tz,base+y*scale,z+u*tz+d*tx];
  const uv=([u,y,d])=>[(u+d)/2.6,(y+d)/2.6];
  const color=value=>new Color('#'+value).toArray();
  function quad(c,N,...vs) {
    builder.addQuad('plasterClean',...vs.map(point),...vs.map(uv),N,c);
  }
  function strip(c,l,r,bottom,top,d=.019) {
    const A=[l,bottom,d],B=[r,bottom,d],C=[r,top,d],D=[l,top,d];
    quad(c,n,A,B,C,D);
    if(d<.04)return;
    const shade=c.map(v=>v*.72);
    quad(c,[0,1,0],D,C,[r,top,0],[l,top,0]);
    quad(shade,[0,-1,0],A,B,[r,bottom,0],[l,bottom,0]);
    quad(shade,[-tx,0,-tz],A,D,[l,top,0],[l,bottom,0]);
    quad(shade,[tx,0,tz],B,C,[r,top,0],[r,bottom,0]);
  }
  if(b.hatvaniho103&&edge===3){
    const ivory=color('edd7bc'),shade=color('a28775');
    strip(shade,0,len,8.40,8.47,.045);
    strip(ivory,0,len,8.47,8.61,.12);
    strip(ivory,0,len,8.67,8.75,.085);
  }
  if(b.i===2396&&edge===2&&b.h===7.24&&Math.abs(len-5.805)<.02){
    // 2396_2. The dark rectangular frame over the service door has no
    // readable inscription. The wall behind is solid in pass 43.
    strip(color('ecebe7'),0,len,3.1,7.24,.64);
    const frame=color('736a66');
    for(const y of [3.32,4.42])strip(frame,3.42,5.13,y,y+.07,.66);
    for(const u of [3.42,5.06])strip(frame,u,u+.07,3.39,4.42,.66);
  }
  if(b.i===2385&&edge===1)hotel59Sign(builder,point,n,26.06,3.8);
  if(b.i===3117) {
    const stone=color('f4dfb9'),shade=color('b59871'),fill=color('e2bb8d');
    const blind=[1.81,3.85,5.94,8.05];
    // The upper plaster infills have a stone frame and projecting cap.
    for(const u of blind) {
      strip(shade,u-.57,u+.57,5.13,7.22,.043);
      strip(color('ead9b9'),u-.49,u+.49,5.22,7.13,.052);
      strip(stone,u-.59,u+.59,5.09,5.19,.114);
    }
    for(const u of [...blind,...upper3117]) {
      strip(shade,u-.69,u+.69,7.38,7.51,.087);
      strip(stone,u-.81,u+.81,7.51,7.69,.184);
    }
    // Segmental arches with solid infill. No window light or glass.
    for(const [u,bottom] of [[8.03,1.34],[10.13,1.52],[12.25,.35],[14.04,.35]]) {
      const curve=(j,w,h,d)=>[u+w*Math.cos(Math.PI*j/12),2.93+h*Math.sin(Math.PI*j/12),d];
      strip(fill,u-.52,u+.52,bottom,2.93,.058);
      for(const m of [-1,1]) {
        const a=u+.565*m;
        strip(stone,a-.045,a+.045,bottom,2.93,.086);
      }
      for(let j=0;j<12;j++) {
        const a=curve(j,.52,.52,.058),c=curve(j+1,.52,.52,.058);
        const mid=[u,2.92,.058];
        builder.addTri('plasterClean',...([mid,a,c].map(point)),...([mid,a,c].map(uv)),n,fill);
        quad(stone,n,curve(j,.52,.52,.086),curve(j,.61,.61,.086),
          curve(j+1,.61,.61,.086),curve(j+1,.52,.52,.086));
      }
    }
    strip(shade,0,len,4.8,4.86,.137);
    strip(stone,0,len,4.86,4.94,.166);
  }
  if(b.i===2167) {
    const coral=color('c87767');
    if(edge===1) {
      strip(coral,4.22,7.27,3.16,7.69,.024);
      for(const [a,c] of [[.02,4.22],[7.27,len-.02]]) strip(coral,a,c,2.86,3.05,.184);
    }
    if(edge===2) strip(coral,7.34,11.2,2.79,2.93,.151);
  }
  if(b.i===2198) {
    const grey=color('a6abb0');
    if(edge===0 || edge===5) strip(grey,edge===0?0:48.31,len,3.82,5.23,.092);
    if(edge===3) {
      const red=color('893936');
      for(const u of [5.89,11.72,17.73,23.75,29.74,35.75])
        strip(red,u-.43,u+.43,5.4,7.08,.031);
    }
    if(edge===5) {
      // The entrance gate between the two runs of windows. The scan is
      // occluded behind it; leave the present collision wall untouched.
      const iron=color('604d3b');
      strip(color('897867'),37.28,47.79,.32,2.36,.055);
      for(let k=0;k<=40;k++) {
        const u=37.32+k*.26;
        strip(iron,u-.022,u+.022,.32,2.37,.071);
      }
      for(const h of [.33,1.02,2.27]) strip(iron,37.28,47.79,h,h+.074,.087);
    }
  }
  if(b.i===3101) {
    const panel=color('8d8989'),shift=edge===3?.39:0;
    for(const o of plan.floors[1].openings)
      strip(panel,o.x-o.w/2,o.x+o.w/2,3.24+shift,4.93+shift,.017);
  }
}
