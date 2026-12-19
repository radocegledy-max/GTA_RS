import {Color} from 'three';
import {perforatedWall,measuredPaint} from './facadePlan.js';
import {houseLayout} from './houseSurvey.js';

// West Rimavská Sobota. Keys identify the oriented wall in both
// rs-scan-facades.photoKeys and the SRF1 cross-section. Distances are in
// metres from the first footprint vertex, heights from yg+.14. The old
// reference eave often clips an upper storey in the photo atlas. For
// 1812, 3920 and 1555 use the SRF1 elevations above the photo as well.
// Never mirror a reading on the return or the other half of a house.
const plans = new Map();
export const hasWestFront=(id,edge)=>plans.get(id)?.has(edge)??false;
const w = (left,right,sill,head)=>[left,sill,right,head];
const gate = (l,r,t,color,panels=0)=>({l,r,t,color,panels});
function front(key,door,...readings) {
  const [id,edge]=key.split('_').map(Number);
  if(!plans.has(id))plans.set(id,new Map());
  plans.get(id).set(edge,{door,windows:readings.filter(Array.isArray),
    gates:readings.filter(v=>!Array.isArray(v))});
}

// Individual jambs, transoms, cellar lights and small side windows.
// A null axis suppresses the procedural door on that face only.
front('1726_2',null,w(1.95,3.83,1.58,2.77),w(6.32,8.15,1.58,2.77));
front('1726_3',null,w(6.49,6.91,2.00,2.60),w(8.65,9.64,1.78,2.87),w(10.98,11.44,2.03,2.64));
front('1812_0',null,...[1.43,4.92].flatMap(b=>[
  w(1.22,3.22,b,b+1.67),w(5.96,6.90,b,b+1.67),w(7.84,8.83,b,b+1.67),w(11.57,13.47,b,b+1.67)]));
front('1812_1',null,w(1.65,2.82,1.43,3.1),w(2.07,4.11,4.92,6.54),w(7.45,9.64,4.92,6.54));
front('1814_0',null,w(.94,1.53,1.28,2.59),w(2.82,3.35,1.28,2.59),w(5.53,6.08,1.28,2.59));
front('3920_5',null,...[1.08,3.99].flatMap(b=>[w(.61,1.99,b,b+1.39),w(2.75,4.06,b,b+1.39)]));
front('1555_0',null,w(5.91,7.36,1.40,2.37),w(5.90,7.48,3.24,5.69));
front('1576_9',null,w(1.78,3.05,1.95,3.03),w(6.08,7.27,1.95,3.03));
front('1432_2',null,w(1.72,3.67,2.43,3.86),w(6.28,8.23,2.43,3.86));
front('1485_4',null,w(1.07,2.17,1.57,3.45),w(3.12,4.10,1.57,3.45),w(6.21,7.10,1.57,3.45));
front('1385_2',null,w(1.85,3.30,1.25,2.55),w(1.85,3.30,3.62,4.88));
front('1538_0',null,w(1.46,2.39,1.75,3.46),w(5.77,6.85,1.75,3.46),w(7.21,8.17,1.75,3.46));
front('834_0',null,w(1.26,3.20,1.62,3.52),w(6.44,8.31,1.62,3.52));
front('1511_2',null,w(7.25,8.21,1.08,2.81));
front('1456_0',null,w(1.21,3.51,1.15,2.59));
front('68_1',null,w(.60,2.31,1.43,2.64));
front('1173_1',null,w(.92,1.50,1.72,2.76),w(4.88,5.83,1.54,2.76));
front('1173_15',1.33);
front('1174_4',null,w(1.08,2.50,1.21,3.02));
front('1042_6',null,w(1.96,3.75,1.64,3.26),w(3.97,5.27,1.64,3.26));
front('1678_1',null,w(5.74,6.47,1.00,1.86));
front('1718_0',null,w(5.90,6.67,1.48,2.24),w(13.71,14.45,1.49,2.26));
front('1118_1',null,w(1.95,3.30,.64,1.18));
front('1154_0',null,w(1.23,2.57,1.54,2.60));
front('1619_4',4.07);
front('1184_0',.79);
front('1499_0',2.93);
front('1854_4',1.63);
front('1854_5',null); // exposed drain and service boxes
front('1761_22',null,w(1.01,1.52,.98,2.32));
front('1227_2',1.12,w(1.92,2.55,1.17,1.99));
front('1227_4',1.06);
front('1224_5',null,w(.68,1.54,.41,1.83),w(2.58,5.14,.41,1.83));
front('1224_7',1.70);
front('1228_2',null,w(.51,2.18,.54,1.91));
front('1228_7',9.85,w(3.11,4.75,.41,1.85),w(3.1,4.05,2.07,2.81),w(6.60,8.23,.41,1.85));
front('1204_6',null,w(.57,3.95,.49,2.35));
front('926_2',null,w(.57,2.29,2.18,2.80));
// Exposed uninterrupted plaster, including the long rear boundary walls.
for(const key of ['1762_0','1189_4','1641_11','1049_2','1150_3','1050_6','1379_10',
  '1391_2','1456_1','1470_1','1450_3','1455_0','1668_3'])front(key,null);

// Integral garages are below the same eave as the house. Use the actual
// clear widths, not a row of domestic windows or an extra inferred entry.
// Colours are approximate sRGB readings corrected for shade. A panel
// count distinguishes sectional overhead gates from steel double leaves.
front('1045_9',null,gate(.78,3.30,2.09,'dddcd7',5));
front('1114_1',null,gate(.78,3.45,2.23,'923632'));
front('1119_6',null,gate(1.62,4.34,2.03,'e4e3df',5));
front('1169_8',null,gate(4.43,9.61,2.28,'b0a599',5),w(3.49,4.61,4.08,5.49),w(6.42,8.26,4.16,5.38));
front('1402_0',null,gate(2.69,4.96,2.40,'e8e7e2',5),gate(5.61,7.95,2.40,'e8e7e2',5));
front('1411_3',null,gate(.48,2.81,2.57,'b6714d',6));
front('1431_3',null,gate(.59,5.19,2.39,'475063',5));
front('1476_4',null,gate(2.96,5.30,2.29,'965942',5),w(3.02,5.32,2.55,3.24));
front('1504_2',null,gate(.25,3.98,1.99,'7a3934',4));
front('1504_4',null,gate(.36,2.84,2.10,'7a3934',4));
front('1551_8',null,gate(.16,3.08,2.03,'48454a'));
front('1638_2',null,gate(1.02,4.32,2.06,'e4ddd4',4));
front('1645_0',null,gate(.87,3.35,2.03,'764236',5),gate(4.81,7.26,2.03,'764236',5));
front('1813_0',null,gate(.62,5.04,2.32,'775448',5),gate(6.68,10.81,2.32,'afada9',5));
front('1820_0',null,gate(1.65,4.40,2.27,'88a595'));
front('1823_7',null,gate(1.43,6.46,2.46,'8e4138',5));
front('1828_1',null,gate(.70,3.62,2.63,'753731',6),gate(4.21,7.13,2.63,'743633',6),gate(7.78,10.61,2.63,'4a3c3b',6));
front('1907_2',null,gate(1.87,4.18,1.99,'8e3037'));
front('1909_3',null,gate(1.10,6.55,2.95,'6a4536',6));
front('1948_1',null,gate(1.14,5.69,2.04,'44474a',4));

const paint={
  '6089_1':'dad5df','1204_6':'a34e32','1718_0':'d7cdcb','1456_1':'f2cd96',
  '1455_0':'d4d0c4','1555_0':'dbdee1','1576_9':'cab29e','1391_2':'e0dfd6',
  '1828_1':'c0b9b9','1909_3':'d9cdca','1431_3':'adb3c2','1551_8':'d3d0c7',
};
export function prepareWestHomeFronts(models) {
  for(const b of models) {
    if(b.c!=='house'||b.square||b.surveyedComplex||b.sectionEave)continue;
    if(b.i===6089) b.sectionPaint={...b.sectionPaint,1:'#'+paint['6089_1']};
    const plan=plans.get(b.i);
    if(!plan)continue;
    for(const [edge,{door,windows,gates}] of plan) {
      if(!b.p[edge] || b.f?.[edge]&1)continue;
      const tone=paint[b.i+'_'+edge];
      if(tone)(b.sectionPaint??={})[edge]='#'+tone;
      (b.sectionWindows??={})[edge]=[b.h,windows,door];
      if(gates.length)(b.westGates??={})[edge]=gates;
    }
  }
}

// Sobôtka 117. The Tesco strip only resolves the southern 11 m of the
// east wall. Keep the existing unsurveyed bays farther north. Ground and
// roof returns are excluded by slicing at normal offsets −.85 ± .32 m.
// The dark reveal at U 3.3 is 16 cm behind its neighbours. Even the
// darker returns at U 6.0 are on the plaster plane, not in a recess.
export function westHomeBays(b,edge,length,groundAt,bays) {
  if(b.i!==6089||edge!==1||b.c!=='house')return bays;
  const measured=houseLayout({...b,sectionWindows:{1:[3.34,[[2.29,1.57,4.03,2.47]],null]}},edge,length,groundAt);
  return [...measured,...bays.filter(q=>q.source!=='model'||q.l>9.44)];
}

// The gate is closed and the original solid collision polygon still applies.
// Return the normal wall to the editor when an edited height no longer
// provides enough clearance for the observed opening.
export function renderWestHomeGates(b,i,builder,base,dem) {
  const gates=b.westGates?.[i];
  if(!gates||b.c!=='house'||(b.f?.[i]&1))return false;
  const [x,z]=b.p[i],[a,c]=b.p[(i+1)%b.p.length];
  const L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L;
  const normal=[-dz,0,dx];
  const point=(u,y,depth)=>[x+dx*u-dz*depth,base+y,z+dz*u+dx*depth];
  const ground=u=>dem.surfaceAt(x+dx*u,z+dz*u)-base;
  const tint=new Color(measuredPaint(b.i,i)||b.sectionPaint?.[i]||b.x).toArray();
  const cells=houseLayout(b,i,L,ground);
  for(const gate of gates) {
    const {l,r}=gate;
    const low=Math.min(ground(l),ground(r),ground((l+r)*.5))-.055;
    const top=Math.min(gate.t,b.h-.18);
    if(l<.09||r>L-.09||top-low<1.46||
      cells.some(q=>r>q.l-.09&&l<q.r+.09&&top>q.b-.09))return false;
    cells.push({...gate,b:low,t:top,kind:'gate'});
  }
  perforatedWall(builder,[x,z],[dx,dz],normal,L,base,
    Math.min(-3,...cells.map(q=>q.b-.2)),b.h,cells,tint);
  const quad=(key,P,Q,R,S,n,rgb)=>builder.addQuad(key,P,Q,R,S,[0,0],[1,0],[1,1],[0,1],n,rgb);
  const face=(key,l,r,s,t,d,rgb)=>quad(key,point(l,s,d),point(r,s,d),point(r,t,d),point(l,t,d),normal,rgb);
  const shadow=tint.map(v=>v*.60);
  // Interrupt the plinth at each gate. Avoid a painted strip over the
  // leaf and retain the downhill threshold on sloping driveways.
  let start=0;
  for(const {l,r} of gates) {
    face('plinthArch',start,l,-3,.30,.008);
    start=r;
  }
  face('plinthArch',start,L,-3,.30,.008);
  for(const {l,r,b:s,t,color,panels,kind} of cells) {
    const gate=kind==='gate',depth=gate?-.19:-.14;
    const corners=[[l,s],[r,s],[r,t],[l,t]];
    const normals=[[0,1,0],[-dx,0,-dz],[0,-1,0],[dx,0,dz]];
    for(let j=0;j<4;j++) {
      const p=corners[j],q=corners[(j+1)%4];
      quad('plasterClean',point(...p,0),point(...q,0),point(...q,depth),point(...p,depth),normals[j],shadow);
    }
    const frame=gate?'anthraciteMetal':'trimWhite';
    if(gate) {
      face('plasterClean',l,r,s,t,depth,new Color('#'+color).toArray());
      if(panels) {
        for(let j=1;j<panels;j++){
          const y=s+j*(t-s)/panels;
          face(frame,l+.055,r-.055,y-.010,y+.010,depth+.005);
        }
      } else {
        const u=(l+r)/2;
        face(frame,u-.021,u+.021,s,t,depth+.008);
        face(frame,u+.054,u+.22,s+.91,s+.953,depth+.016);
      }
    } else {
      face('sashPane',l,r,s,t,depth,new Color('#536772').toArray());
      if(r-l>1.3)face(frame,(l+r)/2-.026,(l+r)/2+.026,s+.055,t-.055,depth+.011);
      face('anthraciteMetal',l-.04,r+.04,s-.044,s,.017);
    }
    for(const u of [l,r-.055])face(frame,u,u+.055,s,t,depth+.018);
    for(const y of [s,t-.055])face(frame,l+.055,r-.055,y,y+.055,depth+.018);
  }
  face('anthraciteMetal',0,L,b.h-.085,b.h,.02);
  return true;
}
