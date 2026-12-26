import {renderTrzna58} from './estateFacades58.js';
import {trim73} from './floors73.js';
import {renderStreetPhoto55} from './houseFronts55.js';
import {Color} from 'three';
import {returns116,fits116,finish116} from './returns116.js';
import {measuredPaint,perforatedWall} from './facadePlan.js';
import {rows63,leaf63,plainDoor63,glass63,canopies63} from './doorSwaps63.js';

// Hand readings in metres on original oriented edges (rs-buildings-3d).
// [sill, head, width, ...centres]. 0 marks a pedestrian threshold,
// null a vehicle opening. Upper courses are independent measurements
// in SRF1, not copies of a ground floor or rescaled atlas fragments.
// A missing key retains the normal layout. [] means confirmed solid.
const rows={
  '5075_4':[[.51,1.81,1.27,2.52],[0,1.87,1.32,4.58],[null,1.88,2.2,7.19],[3.32,4.55,1.28,1.26,3.01,5.24,7.47]],
  '5075_3':[[.82,1.26,.58,4.61],[3.79,4.24,.58,4.61]],
  '5078_3':[[.66,1.83,2.24,2.27,5.47],[.66,1.83,1.16,8.48],[3.64,4.85,2.24,2.27,5.47],[3.64,4.85,1.16,8.48]],
  '5078_2':[],
  '5079_0':[[null,2.02,2.46,2.14],[3.49,4.85,2.12,2.12,9.97],[3.49,4.85,3.15,5.84],[6.46,7.84,2.12,2.12,9.97],[6.46,7.84,3.15,5.84]],
  '5086_6':[[null,2.05,2.36,1.68],[.53,1.77,1.53,5.97,9.74],[3.37,4.7,2.01,2.09,10.01],[3.37,4.7,3.43,5.97],[6.38,7.7,2.01,2.09,10.01],[6.38,7.7,3.43,5.97]],
  '5087_2':[[null,1.98,2.81,1.52],[.94,1.62,1.72,5.42],[2.46,4.95,3.61,2.14,6.21],[5.49,7.98,3.61,2.14,6.21]],
  '5093_1':[[null,2.05,2.42,1.84],[.86,1.72,1.59,5.64,9.53],[3.55,4.95,2.11,1.91,9.51],[6.5,7.9,2.11,1.91,9.51],[3.5,4.81,2.86,6.15],[6.54,7.82,2.86,6.15]],
  '5094_0':[[null,2.06,2.46,1.37],[.84,1.59,1.9,5.43],[2.79,4.84,3.21,1.82,5.34],[5.77,7.85,3.21,1.82,5.34],[0,2.11,1.17,8.71]],
  '5104_2':[[0,2.25,1.05,1],[2.14,3.49,1.66,3.94,7.61],[2.9,6.46,1.05,1],[5.07,6.45,1.66,3.94,7.61]],
  '5105_2':[[1.3,2.68,2.12,5.7],[null,2.47,1.95,9.57],[3.12,5.66,1.28,2.25],[4.21,5.66,2.12,5.7,9.64]],
  '5114_0':[[1.87,3.02,1.98,5.47],[1.87,3.02,1.02,2.31],[4.14,6.34,1.02,2.31],[4.82,6.34,1.98,5.47]],
  '5300_2':[[null,2.05,2.42,1.77],[1.03,1.73,1.91,5.95],[3.18,4.93,3.37,2.27,6.61],[6.25,7.91,3.37,2.27,6.61],[0,2.04,.93,9.39]],
  // A. Markuša. Compare the full-height returns, the 3.8 m crops miss
  // the top of the stair glazing and the upper windows facing the road.
  '4182_1':[[1.27,2.38,1.98,1.22,7.62],[3.77,5.23,1.99,1.22,7.62]],
  '5037_4':[[.94,2.23,1.94,2.8,7.65],[4.01,5.43,1.94,2.8,7.65]],
  '5037_3':[[1.13,2.52,1.83,2.07],[4.22,5.54,1.83,2.07]],
  '5074_1':[[.42,1.85,2.24,1.57],[.42,1.85,3.37,6.69],[3.55,4.91,2.24,1.57],[3.55,4.91,3.37,6.69]],
  '5080_2':[[.42,1.86,1.34,2.14],[0,1.92,1.32,4.22],[null,1.95,2.65,6.81],[3.44,4.86,1.34,2.14,4.51],[2.97,4.86,1.35,7.08]],
  '5080_3':[[1.03,1.84,.77,.71,2.57],[3.45,4.79,1.2,5.11]],
  '5080_1':[[3.71,4.53,.81,4.5]],
  '5081_2':[[null,2.18,2.52,1.49],[.77,2.24,2.07,4.48,8.68],[3.41,4.84,2.18,5.05,9.1]],
  '5082_1':[[.75,2.15,2.01,1.22,6.21],[3.55,4.82,1.63,1.25,4.39,7.07]],
  '5083_0':[[0,2.34,2.29,1.87],[.93,2.42,2.15,5.22,9.42],[3.81,5.13,2.17,2.02,5.64,9.34]],
  '5085_1':[[.62,2.12,1.52,1.87],[0,2,1.28,4.06],[null,2.02,2.36,6.59],[3.45,4.89,1.48,2.2,4.46],[2.5,4.89,1.37,6.78]],
  '5086_5':[[2.62,3.92,.74,1.5,3.8],[5.87,7.21,.74,1.5,3.8]],
  '5088_0':[[.92,2.34,1.62,2.08],[.92,2.34,2.14,6.17],[3.66,4.94,2.36,2.03,6.67]],
  '5094_3':[[.95,1.55,.56,1.92]],
  '5096_2':[[2.05,3.26,1.01,6.45],[4.8,6.27,1.05,6.45]],
  '5096_3':[[0,2.26,1.42,3.5],[1.68,3,1.85,6.52],[4.57,5.85,1.85,6.52],[2.94,5.87,1.41,3.5]],
  '5097_3':[[0,2.39,1.32,1.89],[2.05,3.18,1.97,5.01],[4.95,6.21,1.97,5.01],[2.05,3.18,1.83,7.85],[4.95,6.21,1.83,7.85]],
  '5098_0':[[0,2.08,1.61,1.65],[2.24,3.61,2.18,4.69,8.48],[5.25,6.86,2.18,4.69,8.48],[3.69,6.85,1.57,1.61]],
  '5098_3':[[2.7,3.5,.75,1,2.42],[5.61,6.44,.75,1,2.42]],
  '5099_1':[[2.17,3.05,1.07,2.49],[1.62,3.07,1.14,6.21],[2.17,3.07,.59,8.71,9.62],[4.98,6.07,1.07,2.49],[4.51,6.07,1.14,6.21]],
  '5101_0':[[0,2.18,1.32,1.6],[2.11,3.52,2.12,5.4,8.92],[2.93,6.52,1.42,1.64],[5.08,6.5,2.12,5.4,8.92]],
  '5106_0':[[1.45,3,1.48,1.66,4.43],[2.24,3.12,.91,6.68,8.32],[4.4,5.93,1.48,1.66,4.43],[5.17,6.03,.91,6.68,8.32]],
  '5116_0':[[1.51,2.99,1.12,1.42,4.88],[2.2,3.03,.61,6.99,8.58],[4.41,5.91,1.12,1.42,4.88],[5.11,5.95,.61,6.99,8.58]],
  '5111_3':[[0,2.66,1.48,5.44],[2.03,3.58,2.05,8.74],[4.99,6.62,2.05,5.49,8.74],[4.99,6.62,.76,3.35]],
  '5076_3':[], '5079_4':[], '5083_7':[], '5089_1':[], '5093_0':[],
  '5097_0':[], '5098_1':[], '5101_1':[], '5107_3':[], '5116_7':[],

  // Cukrovarská, Čerenčianska, Dostojevského, Jarná and side streets.
  // Rows above the atlas cut line and small basement vents checked
  // against the co-registered laser returns on this particular edge.
  '4623_2':[[1.64,2.93,1.54,1.71,5.38]],
  '4613_3':[[1.38,2.79,1.69,3.17]],
  '4617_1':[[1.56,2.96,1.81,2.11,6.29],[.75,1.14,.28,1.98,6.34]],
  '4627_1':[],
  '4627_2':[[1,2.09,1.72,3.18,7.82],[3.71,4.96,1.72,3.18,7.82]],
  '4627_3':[[1.22,2.21,1.08,5.08,7.93],[3.98,4.87,1.08,5.08,7.93]],
  '4628_3':[[1.7,2.68,1.68,7.21],[4.04,5.15,1.68,7.21]],
  '4629_4':[[1.68,3.12,1.71,2.71,7.76],[4.71,6.14,1.71,2.71,7.76]],
  '4630_5':[[2.86,4.11,1.58,2.42],[5.88,7.1,1.58,2.42]],
  '4630_7':[],
  '4631_0':[[1.22,2.18,1.65,2.09],[3.95,4.9,.51,6.71]],
  '4656_3':[[1.85,3.21,2.18,1.67,5.39,8.89],[4.62,6.03,2.18,1.67,5.39,8.89],[7.41,8.81,2.18,1.67,5.39,8.89],[10.1,11.39,2.18,1.67,5.39,8.89]],
  '4673_3':[[2.09,3.26,2.09,2.64,7.61]],
  '4756_5':[[1.91,3.26,1.96,1.99,6.39]],
  '4758_7':[[1.73,3.07,2.31,2.51]],
  '4758_9':[[1.65,3,2.33,1.56]],
  '4759_2':[],
  '4759_6':[[2.31,3.03,.55,2.23],[4.75,5.73,.54,2.23],[4.02,6.01,.71,4.26]],
  '4771_1':[[2.64,3.94,2.14,3.05]],
  '4776_0':[[2.35,4,2.01,3.54]],
  '4849_7':[[1.28,3.23,1,6.91]],
  '4966_1':[[1.48,3.01,1.87,2.62,6.7]],
  '4981_0':[[2.03,4.16,1.36,7.64]],
  '4983_1':[[1.42,2.87,1.98,2.28,6.53]],
  // K. Mikszátha 71. The shaded return at 5018_4 is solid.
  // In both runs the broad front light is slightly left of centre.
  '5018_4':[],
  '5018_5':[[2.21,3.64,2.32,2.84]],
  '5028_1':[[.51,1.06,2.08,1.93,6.72],[2.63,4.06,1.99,1.93,6.72]],
  '5030_0':[[.5,1.07,1.85,1.81,8.43],[2.56,3.93,1.85,1.81,8.43]],
  '5033_4':[[.47,1.08,1.22,6.79],[2.56,3.89,1.22,6.79]],
  '5036_0':[[1.11,2.22,1.58,2.99,7.79],[3.88,5.01,1.58,2.99,7.79]],
  '5038_8':[[2.21,3.66,1.57,2.77,7.98]],
  '5040_1':[[2.14,3.7,1.71,3.25,7.01]],
  '5054_0':[[1.08,2.97,1.69,2.21,7.7]],
  '5358_2':[[.92,2.36,2.1,2.23,8.66],[3.86,5.27,2.1,2.23,8.66]],
  '5336_1':[[1.39,2.88,2,1.8],[0,2.49,2.61,5.59],[null,2.3,2.26,9.13]],

  // Historic houses and narrow returns. No repetition onto other walls.
  '2042_0':[[2.37,3.73,1.77,2.57,6.63]],
  '2471_6':[[2.52,4.7,1.11,.68,2.64],[.38,.93,.8,2.5]],
  '2471_4':[[2.49,4.59,1.27,1.03]],
  '2623_4':[[.45,1.19,.86,5.8,12.58,16.08],[0,2.74,1.31,9.2],[2.78,4.53,1.51,2.27,5.8,12.58,16.08],[5.85,7.6,1.51,2.27,5.8,12.58,16.08],[8.93,10.68,1.51,2.27,5.8,12.58,16.08],[4.25,5.88,1.22,9.2],[7.32,8.95,1.22,9.2]],
  // Tržná 978/1. Rear SRF1 returns and frames 1776946514.365147,
  // 1776946515.664341. Blank end walls retain their 51 survey.
  '2623_6':[[2.78,4.53,1.51,5.86,9.23,12.69],[5.85,7.6,1.51,5.86,9.23,12.69],[8.93,10.68,1.51,5.86,9.23,12.69],
    [2.03,4.53,2.26,2.36,16.18],[5.1,7.6,2.26,2.36,16.18],[8.18,10.68,2.26,2.36,16.18]],
  '2662_0':[], '2668_2':[],
  '2702_4':[[2.75,3.2,.84,3.87]], '2710_5':[],
  ...Object.fromEntries(Object.entries(returns116).map(([k,v])=>[k,v.bays])),
  '2714_2':[[1.74,3.13,1.09,1.96]],
  '2772_1':[[1.03,2.31,1.88,2.31,6.36,10.31]],
  '2838_9':[[1.38,2.66,1.41,1.7]],
  '2850_5':[[1.47,2.89,1.73,5.03]],
  '2866_1':[[1.19,2.6,1.97,7.89],[4.01,5.36,1.98,7.89]],
  '2884_2':[[.89,2.35,1.62,1.9],[0,1.99,.91,4.51]],
  '2990_2':[[0,3.96,1.04,1.5],[2.04,3.94,.97,3.47,10.91,13.16],[2.04,3.94,1.79,7.14]],
  '3003_2':[[1.92,3.44,1.78,2.94]],
  '3017_1':[[1.95,3.93,1.09,1.67,5.05,7.14,10.61],[.43,.83,.68,7.14,10.61]],
  '3046_6':[[1.21,2.64,.52,3.09,4.21]],
  '4321_1':[[1.29,2.79,1.2,3.02,4.98,10.14],[0,2.49,1.7,7.58]],
  '4375_3':[[2.52,4.47,1.5,7.98]],
  '4833_9':[[2.09,5.45,1.35,2.56,4.91,8.16,10.48,14.4,16.76],[.63,1.15,.62,2.91,6.53]],
  '5426_3':[[1.51,2.84,.94,1.85,3.97]],

  // Paired gates, garages and service doors clearly visible on the
  // camera frames. These faces previously received residential windows.
  '1618_2':[[null,2.19,2.44,3.78,6.91]],
  '2152_0':[[null,3.45,3.41,3.31]],
  '3018_2':[[null,2.14,2.52,3.27]],
  '3044_1':[[0,2.58,1.94,5.55],[2.78,3.24,1.38,.87]],
  '3044_3':[[0,2.61,1.84,2.24],[0,2.17,.92,6.39],[2.79,3.22,1.39,6.48]],
  '3099_1':[[null,2.36,2.31,2.41,5.31,8.26,11.23]],
  '3099_2':[],
  '3099_3':[[null,2.25,2.42,1.73,4.71,7.92,10.97]],
  '3126_0':[[null,2.14,2.38,1.21,4.18,7.33,10.5]],
  '3912_0':[[null,2.12,2.68,4.32]],
  '4760_10':[[null,2.08,2.37,2.66]],
  '4920_0':[[null,2.88,3.38,2.1],[null,2.02,2.69,6.17]],
  '5275_1':[[null,2.16,2.24,2.24,5.78]],
  '5275_2':[],
  '5404_5':[[null,2.55,2.96,1.89,5.95,9.43]],
  '5568_2':[[0,2.81,1.54,2.24]],
};

// Slab courses from the SRF1 colour/depth steps and the near-ground
// panorama crops. Range along original edge, approximate depth and
// walking levels. Split loggias have the wall pier between the rails.
const ledges={
  '2623_6':[[.88,3.84,.85,2.03,5.10,8.18],[14.7,17.66,.85,2.03,5.10,8.18]],
  '5075_4':[[.07,8.63,.98,2.4]],
  '5078_3':[[.2,9.92,.94,2.61]],
  '5079_0':[[4.16,11.43,.88,2.14,5.14]],
  '5080_2':[[.06,8.72,1.02,2.36]],
  '5081_2':[[3.28,10.48,.67,2.54]],
  '5082_1':[[.09,8.47,1.01,2.47]],
  '5083_0':[[3.97,10.52,.88,2.74]],
  '5085_1':[[.08,8.36,.98,2.47]],
  '5086_6':[[4.05,11.34,.9,2.11,5.11]],
  '5088_0':[[.08,4.14,.91,2.53],[4.54,8.67,.91,2.53]],
  '5093_1':[[4.29,11.22,.96,2.18,5.2]],
  '5094_0':[[.06,3.83,.77,2.3,5.32],[4.04,7.75,.77,2.3,5.32]],
  '5300_2':[[.18,4.21,.68,2.47,5.49],[4.61,8.24,.68,2.47,5.49]],
};

const darkFrames=new Set([2471,2772,2990,3017,4833,4966,5018,5054,5074,5096]);
const gates={
  1618:'#814934',2152:'#2a4779',3018:'#8c5645',3099:'#514d4d',3126:'#3e4047',
  3912:'#6c3942',4760:'#595b69',4920:'#674c48',5275:'#794d4f',5404:'#494854',
};
const linear=hex=>new Color(hex).toArray();
const chalk=linear('#edece2'),oak=linear('#664439'),grey=linear('#45494a');
const glass=linear('#536772'),shade=linear('#303030');

// The colour sample on 5098_0 includes the shadow of a tree and the
// blue-grey glazing. The return 5098_1 is continuous plaster. Among its
// 1,725 red SRF1 returns at 2.5–7 m, median sRGB is (199,87,104). Both
// the small side windows and the opposite return confirm the same finish.
const plaster={5018:linear('#a19a76'),2623:linear('#e6c6b7'),5098:linear('#c75768')};

// Porches are independent from balcony slabs. Each location is measured
// along the wall, followed by depth, spring line, rise and segment count.
// Full-height SRF sections resolve the ledges. The street crops distinguish
// the shallow curved hood on 550/25 from its neighbour's two-pitch cover.
const porches={
  '2623_4':[7.76,10.64,1.02,3.04,0,1],
  '3044_1':[4.27,7.36,.94,3.26,0,1],
  '3044_3':[.32,3.39,.97,3.26,0,1],
  '5096_3':[1.52,4.59,1.52,2.61,.62,2],
  '5097_3':[.32,3.04,1.15,2.84,0,1],
  '5098_0':[.46,2.81,1.19,2.21,.34,10],
  '5101_0':[.77,2.86,1.04,2.55,.14,8],
  '5104_2':[.06,2.03,.96,2.55,0,1],
};

function entryRoof([l,r,d,y,rise,count],at,quad,n,left,right){
  const half=(r-l)/2;
  const point=(j,depth,offset=0)=>{
    const t=j/count*2-1;
    return at(l+half*(1+t),y+rise*(1-t*t)+offset,depth);
  };
  const thickness=.067;
  for(let j=0;j<count;j++){
    const a=point(j,0),b=point(j+1,0),c=point(j+1,d),e=point(j,d);
    const f=point(j,0,-thickness),g=point(j+1,0,-thickness);
    const h=point(j+1,d,-thickness),k=point(j,d,-thickness);
    const slope=(b[1]-a[1])*count/(r-l);
    const top=[-right[0]*slope,1,-right[2]*slope].map(v=>v/Math.hypot(slope,1));
    quad(grey,top,a,e,c,b);
    quad(shade,top.map(v=>-v),f,g,h,k);
    quad(grey,n,k,h,c,e);
    if(!j)quad(grey,left,f,k,e,a);
    if(j===count-1)quad(grey,right,h,g,b,c);
  }
}


export const streetHouseKeys=Object.keys(rows);
const ids=new Set(streetHouseKeys.map(k=>+k.split('_')[0]));

export function streetHouseOpenings(b,i,len,groundAt) {
  if(b.c!=='house'||!ids.has(b.i)||b.f?.[i]&1||b.sectionWindows?.[i]||b.homeDoors?.[i])return null;
  const profile=returns116[b.i+'_'+i];
  if(profile&&!fits116(b,i,profile))return null;
  const face=rows63(b,i,rows[b.i+'_'+i]);
  if(!face)return null;
  const result=[];
  // Preserve metric sill/head levels when the editor changes the roof.
  // Never squeeze another floor into an insufficiently tall facade.
  for(const [sill,head,w,...centres] of face)for(const x of centres){
    const l=Math.max(.07,x-w/2),r=Math.min(len-.07,x+w/2);
    const kind=sill===null?'gate':sill===0?'door':'window';
    const ground=groundAt(x), t=Math.min(head,b.h-.18);
    const low=kind==='window'?Math.max(ground+.14,sill):ground-.03;
    if(r-l<.2 || t-low<(kind==='window'?Math.max(.24,(head-sill)*.65):1.56))continue;
    result.push({l,r,b:low,t,kind});
  }
  return result;
}

export function renderStreetHouse(b,i,builder,base,dem){
  if(!ids.has(b.i))return false;
  const [x,z]=b.p[i],[a,c]=b.p[(i+1)%b.p.length];
  const len=Math.hypot(a-x,c-z),dx=(a-x)/len,dz=(c-z)/len;
  const ground=u=>dem.surfaceAt(x+dx*u,z+dz*u)-base;
  const bays=streetHouseOpenings(b,i,len,ground);
  if(!bays)return false;
  const n=[-dz,0,dx],left=[-dx,0,-dz],right=[dx,0,dz],up=[0,1,0],down=[0,-1,0];
  const at=(u,y,d)=>[x+dx*u-dz*d,base+y,z+dz*u+dx*d];
  const profile=returns116[b.i+'_'+i];
  const paint=profile?.paint??plaster[b.i]??linear(measuredPaint(b.i,i)||b.x||'#e3ded2');
  const jamb=paint.map(v=>v*.59),foundation=paint.map(v=>v*.38);
  const bottom=Math.min(-3,...bays.map(q=>q.b-.3));
  perforatedWall(builder,[x,z],[dx,dz],n,len,base,bottom,b.h,bays,paint);
  function quad(tint,N,A,B,C,D,key='plasterClean',u=0){
    builder.addQuad(key,A,B,C,D,[u,0],[u+1,0],[u+1,1],[u,1],N,tint);
  }
  const face=(rgb,l,r,y,t,d,key)=>quad(rgb,n,at(l,y,d),at(r,y,d),at(r,t,d),at(l,t,d),key);
  const strip=(rgb,l,r,y,t,d)=> {
    face(rgb,l,r,y,t,d);
    quad(rgb,up,at(l,t,d),at(r,t,d),at(r,t,0),at(l,t,0));
    quad(shade,down,at(l,y,d),at(r,y,d),at(r,y,0),at(l,y,0));
    for(const j of [l,r])quad(rgb,j===l?left:right,at(j,y,d),at(j,t,d),at(j,t,0),at(j,y,0));
  };
  let start=0;
  for(const q of bays.filter(q=>q.b<.28).sort((a,b)=>a.l-b.l)){
    if(q.l>start)face(foundation,start,q.l,bottom,.28,.009);
    start=q.r;
  }
  if(len>start)face(foundation,start,len,bottom,.28,.009);
  // The change from a pink-grey plinth to yellow is at 1.3 m.
  // Use the nearby sunlit panel on 5018_7 for both shaded surfaces.
  if(b.i===5018&&(i===4||i===5))face(linear('#c7a89c'),0,len,bottom,1.30,.013);
  if(profile)finish116(b.i,len,bays,face,strip);
  trim73(i,()=>strip(grey,0,len,b.h-.088,b.h,.084));
  if(b.i===4656&&i===3)strip(grey,0,6.88,3.88,4.19,1.14);
  for(const [j,{l,r,b:y,t,kind}] of bays.entries()){
    const gate=kind==='gate',door=kind==='door',w=r-l;
    // A. Markuša 20 and 22. SRF1 depth from the lintel plane to the door.
    const porchDepth=b.i===5094&&i===0?1.50:b.i===5300&&i===2?1.47:.21;
    const d=gate?-.27:door?-porchDepth:-(profile?.reveal??.16);
    const frame=gate?grey:darkFrames.has(b.i)||door&&(b.i===5097||b.i===5101)?oak:chalk;
    for(const u of [l,r])quad(jamb,u===l?right:left,at(u,y,0),at(u,t,0),at(u,t,d),at(u,y,d));
    for(const h of [y,t])quad(jamb,h===y?up:down,at(l,h,0),at(r,h,0),at(r,h,d),at(l,h,d));
    const leaf=leaf63(b,i,(l+r)/2);
    if(leaf&&door){plainDoor63(face,leaf,l,r,y,t,d);continue;}
    if(gate){
      face(leaf??linear(gates[b.i]||'#7b7874'),l,r,y,t,d);
      face(shade,(l+r)/2-.015,(l+r)/2+.015,y,t,d+.014);
    }else{
      quad(glass,n,at(l,y,d),at(r,y,d),at(r,t,d),at(l,t,d),glass63(b,i),(b.i*7+j*3)%191+.001);
    }
    const bar=Math.min(.057,w*.094,(t-y)*.09);
    for(const u of [l,r-bar])face(frame,u,u+bar,y,t,d+.044);
    for(const h of [y,t-bar])face(frame,l,r,h,h+bar,d+.049);
    if(gate)continue;
    const transom=t-y>1.82 ? t-(t-y)*.265 : t;
    if(transom<t)face(frame,l,r,transom-.031,transom+.031,d+.052);
    const count=b.i===5018&&i===5 ? 2 : w<.88?1:w<2.11?2:3;
    for(let k=1;k<count;k++){
      const u=l+w*k/count;
      face(frame,u-.03,u+.03,y,transom,d+.038);
    }
    if(door){
      face(frame,l,r,y,y+.46,d+.035);
      face(grey,(l+r)/2+.061,(l+r)/2+.096,y+.78,y+1.12,d+.068);
    }else strip(frame,l-.057,r+.057,y-.062,y,.104);
  }
  if(b.i===2623)renderTrzna58(b,i,builder,base,bays,ground);
  if((b.i===2042 && i===0) || (b.i===2990 && i===2))renderStreetPhoto55(b,i,builder,base,bays);
  for(const [l,r,y,depth] of canopies63(b,i))strip(grey,l,r,y,y+.08,depth);
  const porch=porches[b.i+'_'+i];
  if(porch && porch[1]<=len && porch[3]+porch[4]<b.h && bays.some(q=>q.kind==='door')){
    entryRoof(porch,at,quad,n,left,right);
  }
  for(const [l,r,d,...levels] of ledges[b.i+'_'+i]??[]){
    for(const y of levels){
      if(y+1.12>b.h||r>len)continue;
      strip(paint,l,r,y-.145,y,d);
      const a=d-.067,h=y+.97;
      face(grey,l,r,h-.047,h,a+.016);
      face(grey,l,r,y+.061,y+.1,a+.01);
      const count=Math.ceil((r-l)/.147);
      for(let j=0;j<=count;j++){
        const u=l+.02+(r-l-.04)*j/count;
        face(grey,u-.014,u+.014,y,h,a);
      }
      for(const u of [l,r]){
        const side=(y1,y2,d1,d2)=>quad(grey,u===l?left:right,
          at(u,y1,d1),at(u,y2,d1),at(u,y2,d2),at(u,y1,d2));
        side(h-.047,h,0,a);
        side(y+.061,y+.1,0,a);
        for(let v=.05;v<a-.015;v+=.137)side(y,h,v-.014,v+.014);
      }
    }
  }
  return true;
}

// A. Markuša. Tops in street metres, rounded to the nearest 10 cm.
// Dominant SRF1 height over consecutive 1 m bins on opposing or
// perpendicular faces. Ignore chimney peaks and lower balcony fronts.
// Mixed-level plans (e.g. 5099, 5103, 5116) retain the existing roof.
export const measuredParapets={
  2634:4.45, // Školská. Long SRF1 parapet run at 4.4 m, also visible on the return.
  5075:5.9,5078:6.7,5079:9.1,5080:6.2,5081:6.6,5082:6.1,5083:6.6,
  5085:6.3,5086:8.8,5087:8.6,5088:6.2,5093:9.2,5094:8.8,5096:7.1,
  5097:7.7,5098:7.9,5101:7.9,5104:7.9,5105:7.1,5111:8.2,5114:7.4,5300:9.1,
};
export function applyStreetHouseHeights(b){
  const top=measuredParapets[b.i];
  if(!top||b.c!=='house'||b.zbgis||b.airborneRoof||b.sectionEave)return;
  b.h=+(top-.42).toFixed(2);
  b.rf={m:'flat'};
  b.r='roofBitumen';
  delete b.surveyRidge;
  delete b.rise;
  b.calibrated=false;
  b.estimate={h:b.h,source:'scan'};
}
