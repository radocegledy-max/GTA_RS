import {renderSfosFace3131} from './sfos3131.js';
import {TRIM80,trim80} from './bases80.js';
import {trim73} from './floors73.js';
import {supplyHall69} from './supplyHall69.js';
import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';
import {facadeBands53} from './facades53.js';

// Hand readings of registered SRF1 vertical strips (abs(depth) < 0.95 m).
// X is metres from p[edge] towards the next vertex; Y is relative to yg+.14.
// Axes in a regular run are fitted through the whole visible row. No doors
// or windows transferred from the other side or a neighbouring building.
// Colours, glazing divisions and returns are interpretations of the samples.
const fronts=new Map();
const seq=(x,d,n)=>Array.from({length:n},(_,i)=>x+d*i);
const row=(axes,w,b,t,kind='window')=>axes.map(x=>({x,w,b,t,kind}));
const bank=(axes,w,...spans)=>spans.flatMap(([b,t])=>row(axes,w,b,t));
const gate=(axes,w,t)=>row(axes,w,null,t,'gate');
const door=(axes,w,t)=>row(axes,w,null,t,'door');
const front=(key,paint,...rows)=>fronts.set(key,{paint:new Color('#'+paint).toArray(),cells:rows.flat()});

// Production buildings. Separate loading doors and high lights, including
// the two different elevations of the same hall at 2650.
front('4097_4','a5b993',row([5.1,6.83,8.52,16.98,18.75,20.44],1.22,1.67,2.95),
  row(seq(5.1,1.69,3).concat(seq(11.04,1.69,3),seq(16.99,1.69,3)),1.24,6.38,7.77));
front('4097_5','c6d5aa',gate([3.23,9.21],2.42,3.98));
front('5778_0','b3c9d5',row(seq(2.84,6.08,11).filter((_,j)=>j!==7),4.77,1.36,5.02),
  gate([45.25],3.54,4.14));
front('5778_1','c3cfd5',row([2.77,8.8],4.79,1.39,5.06));
front('4107_5','e5e3dd',row([5.83,23.91],5.78,1.64,3.46),row([5.83,18.18,24.31],5.77,5.77,7.51));
front('4239_1','c8cacc',gate([8.08,19.65],3.25,2.93),gate([49.92,55.75],5.29,5.4),
  row([1.98,13.4,23.95,29.88],3.74,1.9,2.96),row(seq(35.14,1.18,9),.91,3.18,3.73));
front('4239_3','b9c9d7',gate([3.07,8.74],5.21,4.93),gate([38.46],3.73,3.68),
  row(seq(13.13,1.13,10),.86,3.07,3.68),row([29.66,47.23],11.32,1.76,3.05));
front('5149_2','e9e2d7',gate([9.16],5.27,4.43));
front('5577_3','cbd5da',row(seq(2.42,4.53,6),3.12,1.49,2.91));
front('5576_5','e2d5c6',row(seq(1.86,3.57,8),3.01,2.78,3.76));
front('5663_0','45617b',row([2.69,8.11,14.61,21.18,26.67],3.16,4.88,5.96));
front('4105_0','c8b7a3',row([3.92,18.81,24.83,30.96,36.98],2.53,4.43,5.34),door([30.94],2.04,4.15));
front('4105_2','e2d7c7',row([10.82,16.93,22.94,31.82,37.92,43.89],2.39,4.44,5.21),
  row([25.84,28.96],2.64,2.53,3.31),door([22.86],2,4.03));
front('3847_3','af8e7c',row([3.53,15.46],4.5,4.89,5.87));
front('4104_7','d8cbc1',row([2.79,9.96,16.08,22.15,27.93,34.02],.51,4.87,5.63));
front('4206_6','bcb6af',row([5.29,9.25,13.07,17.13,21.3],2.81,4.12,4.92),gate([9.23],3.93,3.78));
front('5477_3','799765',row([2.06,6.13,10.05,18.11,22.14,26.02],2.4,2.21,3.61),door([14.95],1.26,3.95));
front('3031_6','d4be9e',row([2.42,7.25],2.35,1.49,3.42),door([10.72],1.2,3.56),
  row([12.7],1.23,1.41,3.37),row([2.42,5.76,8.14,12.42],2.13,4.3,5.8));

// Public services and office wings. Preserve exposed blank piers, stair
// windows and interruptions for ground-floor access.
export const poolGlazingWidth=42.4;
front('908_15','deddd5',bank(seq(1.18,2,21),1.81,[2.24,4.71],[4.92,7.15]));
front('3041_1','c8c3b4',bank(seq(1.74,2.97,31),2.41,[4.96,6.52],[8.46,9.97]),
  row(seq(1.74,2.97,31).filter(x=>x<47||x>53),2.39,1.5,3.03),door([50.42],3.62,3.92));
front('3041_2','d4d0ca',bank([8.54],1.93,[5.53,7.06],[8.73,10.21]),door([8.53],1.51,2.94));
front('3032_0','e9d9c0',bank(seq(1.94,2.99,30),2.33,[1.15,2.82],[4.91,6.23],[7.98,9.45]));
for(const edge of [1,7])front('3032_'+edge,'dcdbd2',bank([8.19],1.98,[4.58,6.1],[7.52,9.25]),door([8.19],1.4,2.94));
front('3036_2','bfc4cb',row([5.35,8.48,11.21],2.23,6.3,8.51),row([14.68],1.82,4.63,8.82));
front('3036_3','cacdd0',row([6.17,8.19,14.09,16.98,19.9,22.82],1.87,6.34,8.51),door([9.17],2.65,3.42));
front('3036_4','c0c5d0',row([9.48,11.42],1.43,6.38,8.54));
front('3037_3','4d5560',gate([3.32,15.26],4.74,5.32),row([9.09,21.38],3.76,3.96,5.04));
front('1621_1','b49886',row(seq(3.64,6,6),4.08,5.07,6.34),gate(seq(3.64,6,6),4.03,4.35));
front('3927_3','d8d8d4',bank(seq(4.79,2.13,8),1.64,[1.15,2.82],[4.85,6.36],[8.03,9.51]));
front('3927_4','d8d8d4',bank(seq(1.39,2.08,6),1.58,[1.15,2.82],[4.85,6.36],[8.03,9.51]));
front('3927_5','d8d8d4',bank(seq(7.37,2.01,7),1.53,[1.15,2.82],[4.85,6.36]),
  row(seq(5.35,2.01,8),1.53,8.03,9.51));
front('2010_2','cd9167',row([2.41,3.85,8.16,9.6,13.5,15.1,16.7,20.72,22.2,26.52,28],1.21,2.45,4.81));
front('2432_8','d3a372',row([3.65,7.47,11.02,14.05,17.97],1.66,2.09,4.53));
front('4607_0','c1a08f',bank([2.91,9.11],1.83,[2,3.66],[5.06,6.78]));
front('4607_5','c1a08f',bank([5.68],1.9,[2.87,3.96],[6.21,7.02]));
// Three panes per light on 5071_3, now measured in centreFaces58.
front('3045_0','52637c',door([11.21],1.84,3.24));
front('2105_2','b2b1ad'); // uninterrupted wall below the blue fascia
front('2075_4','bf382b');

// Cross-streets and the less exposed returns. Short rows under shallow
// roofs are kept separate from upper office windows.
// Školská 872/17. Scan 3301_2 ends at the second row. The same
// ten axes are recessed between 7.4 and 9.0 m in the raw cloud.
// Three distinct floor-level openings interrupt the grey base.
front('3301_2','a8a6a4',
  bank([1.59,4.58,7.66,10.65,13.62,16.63,19.64,22.64,25.65,28.67],
    2.23,[4.17,5.76],[7.43,9.01]),
  row([.65],.81,.91,2.68),door([3.92],2.96,2.61),row([7.24],2.18,.92,2.73),
  row([9.77],1.09,.92,2.73),door([10.95],.92,2.73),
  row([13.37,16.4,19.54,22.59,25.53],2.26,.91,2.73),door([28.31],2.19,2.75));
front('1217_0','b78263',row(seq(2.84,4.01,11),2.13,5.91,8.48));
front('1217_13','ad715d',row([4.99,13.48,23.91],7.59,5.12,8.68));
front('1612_6','ae9582',gate([30],3.64,3.98));
front('3031_5','d4be9e',bank([2.63,10.92],2.08,[2.09,3.66],[4.31,5.83]),door([6.73],1.78,3.2));
front('5133_3','b9c9de'); // Solid cladding. Do not duplicate the inferred gate.
front('5481_3','7d9d64',row([1.43,5.21,13.59,17.29],2.38,1.98,3.37),gate([9.39],2.82,4.16));
front('3037_2','cbd2d6',row([1.68,6.1,12.12,18.05,22.62],3.08,2.72,3.98));
front('3850_5','cdc5bb',bank(seq(1.46,3.03,4),2.39,[2.34,4],[6.13,7.76],[9.93,11.38]));
front('3850_1','cdc5bb',bank(seq(1.74,2.91,8),2.48,[2.34,4],[6.13,7.76],[9.93,11.38]));
front('3850_11','cdc5bb',bank(seq(1.47,2.93,11),2.4,[2.34,4],[6.13,7.76],[9.93,11.38]));
front('3286_6','e5e3d8',row(seq(2.91,1.98,16),1.69,4.58,5.88),row([4.93,6.95,8.97,10.99,13.01],1.68,2.34,3.71),
  gate([24.62],5.17,4.28),door([1.38,29.67],1.35,3.55));
front('2396_3','e2dfd1',row(seq(1,1.99,21).filter((_,j)=>j!==7),1.48,4.61,6.39),
  row(seq(1.02,1.99,21).filter((_,j)=>![1,10].includes(j)),1.6,1.07,2.83),door([3.06,20.91],1.37,2.94));
front('1_6','ca765e',row(seq(9.34,1.53,15),1.32,3.52,4.34),
  row([9.25,24.13,25.69,27.23,28.82,30.36],1.38,5.94,7.34));
front('4108_3','d2bda3',row(seq(4.44,3.01,22),2.48,4.37,5.13),
  gate([28.16,38.67],2.73,3.14));
front('5545_1','e9cfaf',row([2.32,5.89,9.76,14.31,17.64,30.11,33.96,37.88,41.92,46.01,49.87,53.98,57.94],
  2.02,1.24,2.49),row([21.92,25.84],1.25,1.17,2.46));
front('4088_5','c3c0bb');
front('3847_2','ae8f7e');
front('4037_10','969595',bank(seq(1.38,2.22,8),1.74,[2.42,3.42],[4.68,6.29],[7.83,9.46]));
front('4452_2','d7cdb5',bank([7.61],1.46,[4.56,6.17],[7.42,8.68]));
front('4452_1','e6d6b3',row([.99,3.79,6.72,9.51,12.56,15.38,18.48,21.12,23.01],1.61,7.15,8.94),
  row([.99,3.79,6.72,9.51,12.56,15.38,18.48,21.12,23.01],1.52,4.15,5.79),door([18.52],1.9,3.33));
// Kuzmányho 627/9. Corresponding basement openings in the ochre
// plinth on both sides of the corner. Attic lights follow the roof.
front('2457_8','efdca6',row([3.49,7.54],1.1,2.53,4.52),row([1.63,3.58,7.54],.94,.89,1.53));
front('2457_9','f0cf9d',row([1.83,3.92,7.29,10.06,13.22],1.17,2.51,4.44),
  row([7.44,10.12,13.54],.66,1.14,1.68),door([15.49],1.19,4.33));
front('4224_3','bba491',bank(seq(8.44,2.6,9),1.68,[1.09,3.62],[4.85,7.54]),gate([4.86],2.27,3.11));

// High-contrast cladding legible in the same point projections. Use solid
// panels only on the unbroken wall between openings, with no invented text.
// [start, end, lower, upper, sRGB]
const accents={
  '2457_8':[[0,1.16,-1,1.68,'d99e49'],[2.1,3.11,-1,1.68,'d99e49'],
    [4.06,7.07,-1,1.68,'d99e49'],[8.02,10.56,-1,1.68,'d99e49']],
  '2457_9':[[0,7.11,-1,1.78,'dc893e'],[7.78,9.79,-1,1.78,'dc893e'],
    [10.46,13.2,-1,1.78,'dc893e'],[13.88,14.89,-1,1.78,'dc893e'],[16.09,17.45,-1,1.78,'dc893e']],
  '3301_2':[[0,30.45,3.54,4.14,'e2bcaa'],[0,30.45,5.77,7.42,'dfa28c'],
    [0,30.45,9.02,10.63,'de9e85'],[0,30.45,3.19,3.39,'6e6c6d'],
    ...seq(3.09,3.01,9).flatMap(u=>[[u-.34,u+.34,4.14,5.77,'e1a694'],
      [u-.34,u+.34,7.42,9.02,'df9f88']])],
  '4107_5':[[9.46,11.38,4.14,6.6,'b42e2e'],[12.61,14.58,4.14,6.6,'bf3029']],
  '4097_4':[[.14,22.53,4.75,4.94,'dfdfce']],
  '4239_1':[[.03,34.21,3.24,4.56,'6183a0']],
  '4239_3':[[23.74,35.27,3.13,4.52,'6989aa'],[41.19,58.74,3.13,4.52,'6989aa']],
  '3041_1':[[.08,92.03,7.01,7.18,'9c9688']],
  '1_6':[[7.19,31.89,4.39,5.86,'d6614d']],
  '2105_2':[[.03,22.04,8.35,9.12,'344f6d']],
  '5545_1':[[.03,59.81,3.69,4.12,'b83028']],
  '5477_3':[[.03,28.09,4.48,4.78,'90332d']],
  '5481_3':[[.03,19.18,4.48,4.78,'90332d']],
  '908_15':[[.08,42.3,1.98,2.18,'795449'],[.08,42.3,4.74,4.89,'795449']],
};
for(const [key,pieces] of Object.entries(accents)){
  fronts.get(key).bands=pieces.map(([l,r,b,t,c])=>[l,r,b,t,new Color('#'+c).toArray()]);
}

export const measuredFrontKeys=[...fronts.keys(),'3131_3'];
const measuredIDs=new Set(measuredFrontKeys.map(key=>Number(key.split('_')[0])));
export function renderMeasuredFront(b,i,builder,base,dem,mats) {
  if(b.i===3131&&i===3)return renderSfosFace3131(b,i,builder,base,dem);
  // v54: a body split off by height keeps its share of the measured wall
  // (roofFixes54): [edge of the whole plan, metres from that edge's start].
  const share=b.front54?.[i], id=share?b.partOf:b.i;
  if(!measuredIDs.has(id))return false;
  const plan=fronts.get(id+'_'+(share?share[0]:i));
  if(!plan || (b.f?.[i]&1))return false;
  // Edge 15 includes the triangular base of the sloping end panel.
  // Stop the two rows of 21 lights at the start of that panel.
  const pool=b.plavaren90&&i===15;
  if(pool)b={...b,h:8.35};
  const [x,z]=b.p[i], [a,c]=b.p[(i+1)%b.p.length];
  const span=Math.hypot(a-x,c-z),dx=(a-x)/span,dz=(c-z)/span;
  const len=pool?poolGlazingWidth:span;
  const point=(u,y,d)=>[x+dx*u-dz*d,base+y,z+dz*u+dx*d];
  const n=[-dz,0,dx], openings=[];
  const kuzmanyho=b.i===2457&&b.p.length===14&&b.p[9][0]===37.2&&b.p[9][1]===-132.8;
  for(const q of plan.cells) {
    const {w,kind}=q,u=q.x-(share?share[1]:0),l=u-w/2,r=u+w/2;
    if(share&&(r<=.05||l>=len-.05))continue;
    const ground=dem.surfaceAt(x+dx*u,z+dz*u)-base;
    const landing=kuzmanyho&&i===9&&kind==='door';
    const low=q.b===null ? ground+(landing?.40:-.045) : Math.max(q.b,ground+.12);
    const top=Math.min(q.t,b.h-.08);
    if(l<.05 || r>len-.05 || top<low+.28)return false;
    openings.push({l,r,b:low,t:top,kind});
  }
  perforatedWall(builder,[x,z],[dx,dz],n,len,base,-3,b.h,openings,plan.paint);
  // v53: brick piers and plaster fields pictured on this wall (facades53.json).
  facadeBands53(builder,b,i,[x,z],[dx,dz],n,len,base,-3,openings);
  const quad=(key,P,Q,R,S,N=n,tint)=>builder.addQuad(key,P,Q,R,S,
    [0,0],[1,0],[1,1],[0,1],N,tint);
  const bronze=pool?new Color('#775143').toArray():null;
  const face=(key,l,r,s,t,d)=>{
    const trim=bronze&&key==='trimWhite';
    quad(trim?'plasterClean':key,point(l,s,d),point(r,s,d),point(r,t,d),point(l,t,d),n,trim?bronze:undefined);
  };
  const shade=plan.paint.map(v=>v*.55);
  for(const {l,r,b:s,t,kind} of openings) {
    const gate=kind==='gate',door=kind==='door',d=gate?-.29:door?-.21:-.14;
    const corners=[[l,s],[r,s],[r,t],[l,t]];
    for(let j=0;j<4;j++) {
      const p=corners[j],q=corners[(j+1)%4];
      quad('plasterClean',point(...p,0),point(...q,0),point(...q,d),point(...p,d),
        [[0,1,0],[-dx,0,-dz],[0,-1,0],[dx,0,dz]][j],shade);
    }
    face(gate?'garageWall':door?'shopGlass':'winGlassModern',l,r,s,t,d);
    const frame=door||gate?'anthraciteMetal':'trimWhite';
    const divisions=gate?1:door?2:Math.ceil((r-l)/1.28);
    for(let j=0;j<=divisions;j++){
      const v=l+.029+j*(r-l-.058)/divisions;
      face(frame,v-.029,v+.029,s,t,d+.025);
    }
    for(const y of [s,t-.06])face(frame,l,r,y,y+.06,d+.032);
    if(!gate && t-s>1.71)face(frame,l,r,t-.487,t-.433,d+.032);
  }
  for(const [l,r,s,t,tint] of plan.bands??[]){
    if(r>len || t>b.h-.1 || openings.some(q=>q.r>l && q.l<r && q.t>s && q.b<t))continue;
    quad('plasterClean',point(l,s,.01),point(r,s,.01),point(r,t,.01),point(l,t,.01),n,tint);
  }
  if(b.i===5576&&i===5&&x===665.3&&z===-345.3&&a===694.3&&c===-345.3&&b.h===4.58){
    // 5576_5 is a scan, not the photograph of the adjacent end.
    // The full-length ochre strip sits below an overhanging metal edge.
    const f=localFacade47(b,i,builder,base);
    f.face(0,len,3.89,4.13,.016,new Color('#a6684c').toArray());
    f.face(0,len,4.13,4.29,.016,new Color('#874530').toArray());
    f.box(0,len,4.29,4.47,-.012,.50,new Color('#482a28').toArray());
    f.box(0,len,4.47,4.56,-.012,.51,new Color('#45424b').toArray());
  }
  if(b.i===5778&&i===0&&b.h>=10)supplyHall69(b,builder,base,openings,mats);
  trim73(i,()=>quad(TRIM80,point(0,b.h-.093,.028),point(len,b.h-.093,.028),point(len,b.h,.028),point(0,b.h,.028),n,trim80(b)));
  if(kuzmanyho)kuzmanyhoDetails(localFacade47(b,i,builder,base),i,openings,b.h);
  return true;
}

// Kuzmányho 627/9. Rail and sill depths are estimates. Pass 20
// distinguishes the two door threshold levels, the exposed unit and
// the dark utility panel from the surrounding amber wall.
function kuzmanyhoDetails(f,edge,cells,h){
  const pale=[.83,.77,.66],brown=[.16,.116,.094],metal=[.22,.19,.177];
  for(const {l,r,b,t,kind} of cells){
    if(kind==='door'||t-b<1.6)continue;
    const u=(l+r)/2;
    f.box(l-.11,r+.11,b-.08,b,-.15,.17,brown);
    f.face(u-.03,u+.03,b,t,-.096,pale);
    for(const x of [l-.061,r+.061])f.box(x-.06,x+.06,b,t,-.02,.04,pale);
    f.box(l-.12,r+.12,t,t+.12,-.02,.084,pale);
  }
  if(edge!==9)return;
  const sill=cells.find(c=>c.kind==='door').b;
  f.box(14.78,16.2,sill-.87,sill-.205,-.25,.25,metal);
  f.box(14.80,16.18,sill-.205,sill,-.25,.035,pale);
  for(const x of [14.77,16.21])f.box(x-.10,x+.10,sill-.42,4.52,-.02,.09,pale);
  f.box(14.6,16.38,4.52,4.71,-.02,.16,pale);
  // Drainpipe and condenser. Do not copy its diagonal cast shadow.
  f.box(14.14,14.24,.28,h,-.02,.14,metal);
  f.box(10.94,11.8,3.75,4.36,.055,.5,pale);
  for(const x of [11.03,11.68])f.box(x-.034,x+.034,3.68,3.765,-.02,.49,metal);
  for(let i=-5;i<=5;i++){
    const y=4.05+i*.042,w=Math.sqrt(.238**2-(i*.042)**2);
    f.face(11.22-w,11.22+w,y-.014,y+.014,.511,metal);
  }
  f.box(5.34,6.39,1.39,2.1,-.02,.071,[.15,.059,.029]);
}
