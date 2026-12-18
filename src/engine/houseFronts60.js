import {Color} from 'three';
import sections from '../data/house-sections60.json' with {type:'json'};
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// Registered SRF1 longitudinal slices. All dimensions below are metres along
// the indicated cadastral edge. The camera colours are approximate. No shop
// name or tenant has been inferred from the unreadable sign on Železničná.
const paint=x=>new Color('#'+x).toArray();
const limestone=paint('dbd0c0'),metal=paint('514b4c'),shadow=paint('63595b');
const garagePlan=[[-378.1,751.1],[-355.4,750.7],[-351.3,741.6],[-378.2,742]];
const matchGarage=b=>b.i===3207 && b.c==='house' && !b.west && !b.square && !b.zbgis &&
  Math.abs(b.h-4.84)<.001 && b.p.length===4 && !b.ho?.length &&
  b.p.every(([x,z],i)=>Math.hypot(x-garagePlan[i][0],z-garagePlan[i][1])<.002);

// The 4.84 m parapet is level along both street walls. The returns behind it
// (up to 14 m) form a tree crown. Do not fit a hip through the foliage.
export function prepareGarage60(b){
  if(!matchGarage(b)||b.sectionEave||b.roof46||b.airborneRoof||b.ringHeights||b.sectionWindows)return;
  b.rf={m:'flat',e:b.p};
  b.rise=0;
  b.surveyRidge=b.h;
}

const bays=[
  [1.01,3.83,.56],[5.49,8.29,.49],[9.98,12.76,.46],
  [14.37,17.22,.49],[18.88,21.7,.45]
];
function garage(f,base,i){
  const {box,L}=f,plaster=paint('c8b9b8');
  const cuts=i===0?bays.map(([l,r,d])=>({l,r,d,b:-.14,t:3.34})):[];
  perforatedWall(f.builder,f.at(0,0),[f.a,f.c],f.n,L,base,-3,4.84,cuts,plaster);
  for(const {l,r,b,t,d} of cuts){
    f.side(l,b,t,-d,0,1,shadow);
    f.side(r,b,t,-d,0,-1,shadow);
    f.slab(l,r,t,-d,0,[0,-1,0],shadow);
    f.slab(l,r,b,-d,0,[0,1,0],shadow);
    const grey=paint('827a7b'),mid=(l+r)/2;
    box(l,r,b,t,-d-.06,-d,grey);
    for(const x of [l,mid-.018,r-.038])box(x,x+.038,b,t,-d,-d+.031,metal);
    box(l,r,t-.067,t,-d,-d+.048,metal);
    box(mid+.066,mid+.172,1.19,1.24,-d,-d+.064,metal);
  }
  box(0,L,4.77,4.84,.001,.076,shadow);
  if(!i)for(const x of [.69,11.43,22.29])box(x-.022,x+.022,4.84,6.16,-.072,-.028,metal);
}

// The two ground entrances, three lower lights, five middle lights and
// four smaller attic lights have different axes. Keep the recessed gate on
// the opposite street (edge 3, streetShops47) independent of this elevation.
function stationFront(f,base,walls){
  const {box,L}=f;
  const wall=paint('e1c79f'),red=paint('934f4a'),oak=paint('65504a');
  const windows=(xs,b,t,d)=>xs.map(([l,r])=>({l,b,r,t,d}));
  const doors=[
    {l:.09,r:1.55,b:.06,t:4.15,d:.36,gate:true},
    {l:8.88,r:9.96,b:.06,t:4.14,d:.74}
  ];
  const main=[
    ...windows([[3.09,4.13],[5.98,7.12],[11.79,12.98]],2.04,4.11,.22),
    ...windows([[.17,1.25],[3.1,4.2],[5.97,7.09],[8.9,10],[11.78,12.98]],6.12,8.36,.19)
  ];
  const upper=windows([[.15,1.23],[4.12,5.33],[8.29,9.43],[12.08,13.21]],10.73,11.97,.29);
  for(const [b,t,cells,col] of [[-3,10.32,[...main,...doors],wall],[10.32,12.25,upper,red]]){
    perforatedWall(f.builder,f.at(0,0),[f.a,f.c],f.n,L,base,b,t,cells,col);
  }
  // The actual eaves are above the former 11.50 m wall datum on this side.
  // Stop the roof closure at the new attic face, keeping its openings clear.
  walls[5]={tint:red,street:true,exposed:true,cutStrip(l,r,_,a,b){
    f.builder.addQuad('plasterClean',f.p(l,12.25,0),f.p(r,12.25,0),f.p(r,b-base,0),
      f.p(l,a-base,0),[0,0],[1,0],[1,1],[0,1],f.n,red);
    return true;
  }};
  for(const q of [...doors,...main,...upper]){
    const {l,r,b,t,d}=q,m=(l+r)*.5;
    f.side(l,b,t,-d,0,1,limestone);
    f.side(r,b,t,-d,0,-1,limestone);
    f.slab(l,r,t,-d,0,[0,-1,0],limestone);
    f.slab(l,r,b,-d,0,[0,1,0],limestone);
    box(l,r,b,t,-d-.04,-d,oak);
    if(!q.gate){
      const bottom=b<1?b+.81:b+.061;
      f.face(l+.059,r-.059,bottom,t-.062,-d+.008,undefined,'winGlassModern');
      box(m-.024,m+.024,bottom,t,-d+.008,-d+.047,oak);
      if(t-b>1.8)box(l,r,t-.62,t-.565,-d+.012,-d+.054,oak);
    }
    if(b<1){
      box(m-.081,m-.045,1.33,1.58,-d+.04,-d+.12,metal);
      if(q.gate)box(l,r,3.41,3.48,-d,.011,metal);
    }else{
      box(l-.089,r+.089,b-.087,b,-.05,.118,limestone);
      if(b<10){
        for(const x of [l-.09,r])box(x,x+.09,b,t,.004,.053,limestone);
        box(l-.12,r+.12,t,t+.105,.001,.128,limestone);
      }
    }
  }
  for(const [b,t,d] of [[4.85,4.95,.093],[5.43,5.55,.14],[9.91,10.01,.108],[10.24,10.33,.146]])
    box(0,L,b,t,0,d,limestone);
  box(5.89,10.06,4.48,5.19,.15,.22,paint('4d5273'));
  for(const x of [6.05,9.81])box(x,x+.075,4.61,5.05,0,.151,metal);
}

export function renderHouseFront60(b,i,builder,base,walls){
  if((b.f?.[i]&1)||b.sectionWindows?.[i]||b.westGates?.[i])return false;
  if((i===0||i===1)&&matchGarage(b)&&b.rf?.m==='flat'){
    garage(localFacade47(b,i,builder,base),base,i);
    return true;
  }
  if(i===5&&b.i===4933&&b.c==='house'&&walls&&b.sectionEave===11.5&&b.h===11.5&&
     b.roof46?.crest===sections[4933].crest&&b.p.length===6&&
     b.p.every(([x,z])=>sections[4933].v.some(([u,v])=>Math.hypot(u-x,v-z)<.00002))){
    stationFront(localFacade47(b,i,builder,base),base,walls);
    return true;
  }
  return false;
}
