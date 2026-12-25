import {okruznaStair} from './okruznaStair.js';
import {okruzna5,okruznaEnd,daxnerovaRows,daxnerovaSides,mikszath13,mikszathWings,ribbons1287,south3111} from './civicSurvey.js';
import {topBrick53} from './facades53.js';
import {galleries1724,end1724} from './galleries1724.js';
import {renderCivicDetail55} from './civicDetails55.js';
import {schoolGables68} from './schoolGables68.js';
import {Color} from 'three';
import {courtyard4501,gardenAxes45} from './publicRoofs45.js';
import {perforatedWall} from './facadePlan.js';
import {buildElevation} from './squareMasonry.js';
import {roofBox} from './rimava.js';
import gym60 from '../data/gymnasium60.json' with {type:'json'};

// U goes from p[edge] to p[edge+1], Y from the building street datum.
// Each entry matches the SRF1 cross-section of that wall, plus the same
// key in rs-scan-facades where available. Positions are fitted to the
// visible piers. Glazing divisions, finishes and hidden parts of a regular
// run are estimates. All dimensions in metres. No whole-site height edits.
const plans=new Map();
const seq=(x,d,n)=>Array.from({length:n},(_,i)=>x+d*i);
const tone=hex=>new Color('#'+hex).toArray();
const pane=(x,w,type,b,t)=>({x,w,type,b,t});
const windows=(xs,w,type)=>xs.map(x=>pane(x,w,type));
const floor=(bottom,top,...openings)=>({bottom,top,openings:openings.flat()});
const period=(key,eave,colors,...floors)=>{
  const [color,ground,trim]=colors;
  plans.set(key,{classic:{eave,color,ground,trim,style:'classic',floors}});
};

// Bottova 4077/13. Atlas 08 and 10. Lower lights, rectangular first
// floor and rounded second floor. The corner wings have one tripartite
// opening, not three identical classroom windows.
const butter=['#f1e8d4','#c9c4b8','#e5c992'];
// Median offsets of the two classroom rows from the adjoining
// masonry in t_3_1. Atlas 08 and 10 show ochre bands and quoins
// instead of vertical pilasters between the tall lights.
for(const [i,xs,w,lower,upper] of [
  [1,[3.78,8.68],1.6,.25,.19],[3,[2.34,5.06,7.8],1.31,.21,.22],
  [7,[1.36,4.15,6.91],1.23,.33,.28],[9,[2.26],1.19,.28,.27],
  [13,[1.22],1.19,.23,.27],[15,[1.32,4.07,6.82],1.23,.29,.23],
  [25,[2.13,4.87,7.61],1.3,.20,.20],[27,[1.65,6.56],1.63,.22,.25]
]){
  const key='2910_'+i;
  period(key,12.01,butter,
    floor(.69,1.96,windows(xs,w*.79,'arch')),
    floor(3.46,5.95,windows(xs,w).map(q=>({...q,recess:lower}))),
    floor(7.84,10.28,windows(xs,w,'arch').map(q=>({...q,recess:upper}))));
  plans.get(key).classic.pilasters=false;
}
for(const [i,u] of [[5,2.77],[17,2.79]]){
  period('2910_'+i,12.01,butter,
    floor(.71,2.02,windows([u-.7,u+.7],.97,'arch')),
    floor(3.47,5.94,pane(u,1.87)),
    floor(7.85,10.34,pane(u-1.11,.58,'arch',7.85,9.49),pane(u,1.35,'arch'),
      pane(u+1.11,.58,'arch',7.85,9.49)));
}
period('2910_11',12.01,butter,
  floor(0,4.41,pane(3.12,2.07,'door')),
  floor(7.53,10.4,pane(2.24,.64,'arch'),pane(3.12,.68,'arch',7.53,10.94),pane(4,.64,'arch')));
// Same precinct, distinct one-storey wing. Wall 11 has a blind panel.
period('2909_0',6.18,butter,floor(2.04,4.42,windows([1.7,4.05,6.44,8.74],1.19)));
// The opposite end has four clear gaps in the SRF1 scan, bounded
// by masonry from Y 2.19 to 4.43. Copy the sash style from view 0.
period('2909_2',6.18,butter,floor(2.04,4.34,windows([2.31,4.67,7.03,9.42],1.17)));
period('2909_1',6.18,butter,floor(2.12,4.44,windows([8.03,10.28,12.52,14.69],1.18)));

// Daxnerova 10/42. The deep central arched entrance carries a bank of
// three lights. Narrow pairs alternate with broad bays at the street ends.
const limestone=['#ebe2cf','#c2b69f','#f6efe0'];
const triple=(u,w=1.03)=>windows([u-1.29,u,u+1.29],w);
period('4801_91',17.07,limestone,
  // Photo 4801_91: round heads at street level, square lintels above.
  floor(2.17,4.74,pane(7.32,3.98,'portal',0,5.92),
    windows([2.62,12.48],1.11,'arch').map(q=>({...q,recess:.27}))),
  floor(7.07,9.78,windows([2.62,12.48],1.36).map(q=>({...q,recess:.24})),triple(7.3)),
  floor(11.62,14.13,windows([2.65,11.98],1.47),triple(7.3)));
// Photos 4801_89 and 4801_96 show fanlights on the middle row.
// The ground-floor arch profile and the concealed sash divisions
// are approximations. Recesses are relative to nearby solid piers.
for(const [key,groups] of Object.entries(daxnerovaSides)){
  const depths={
    '4801_86':[.30,.23,.21], '4801_89':[.32,.26,.29],
    '4801_93':[.31,.20,.18], '4801_96':[.30,.29,.22]
  }[key];
  period(key,17.07,limestone,...daxnerovaRows.map(([b,t],j)=>floor(b,t,
    groups.flatMap(([width,xs])=>windows(xs,width,j<2?'arch':undefined))
      .map(o=>({...o,recess:depths[j]})))));
}
const east4801=[1.81,4.93,7.86,11.43,14.41,17.72];
period('4801_98',17.07,limestone,
  floor(2.29,4.49,windows(east4801,1.48)),floor(7.26,9.68,windows(east4801,1.62,'arch')),
  floor(11.58,13.94,windows(east4801,1.62)));

// Šrobárova 11/12. The two sides of the entrance have different bay widths.
const clay=['#f5e1c4','#bd7954','#e7b384'];
for(const [i,xs] of [[1,[2.25,4.62,6.51,8.92,11.42,13.88,16.02,18.28]],
    [36,[1.53,3.94,5.56,8.27,11.04,13.71,15.28,17.56]]]){
  period('3111_'+i,12.15,clay,floor(.74,2.3,windows(xs,.91)),
    floor(3.66,5.9,windows(xs,1.29)),floor(7.76,10.05,windows(xs,1.29)));
  plans.get('3111_'+i).classic.cladding={height:2.55,joints:[]};
}
// The top sills on the return are 50 cm higher than on the street.
period('3111_31',12.15,clay,...south3111.flatMap(([w,xs,rows])=>rows.map(([lo,hi])=>
  floor(lo,hi,windows(xs,w).map(q=>({...q,recess:lo>8?.32:lo>3?.25:.166}))))));
plans.get('3111_31').classic.cladding={height:2.55,joints:[]};
period('3111_38',12.15,clay,
  floor(.75,2.26,windows([3.2,11.62],.91),{...pane(7.46,2.45,'door',0,5.24),landing:.605,recess:.45}),
  floor(3.72,5.92,windows([3.2,11.62],1.43)),
  floor(7.74,10.19,windows([3.2,6.72,8.22,11.62],1.29)));

// The school blocks below need different materials on the piers, spandrels,
// stairwell strips and canopy soffits. Paint is clipped to the actual holes.
const bank=(xs,w,...levels)=>levels.flatMap(([b,t])=>xs.map(x=>pane(x,w,'light',b,t)));
const door=(x,w,t)=>pane(x,w,'door',0,t);
const gate=(x,w,t)=>pane(x,w,'gate',0,t);
const band=(color,...rects)=>rects.map(([l,r,b,t])=>({l,r,b,t,color:tone(color)}));
function wall(key,color,cells=[],bands=[],canopy){
  plans.set(key,{color:tone(color),cells:cells.flat(),bands:bands.flat(),canopy});
}
wall('2909_11','f1e8d4',[],band('dfc684',[.12,5.9,1.6,1.78],[.12,5.9,5.1,5.31]));
for(const i of [24,26])wall('2910_'+i,'ede3c9',[],
  band('dac69d',[.05,5.14,2.57,2.78],[.05,5.14,6.76,6.94],[.05,5.14,11.25,11.48]));
for(const i of [88,94])wall('4801_'+i,'dfd1bb',[],
  band('b6aa98',[0,8.03,.01,5.98],[0,8.03,10.48,10.78]));
// v60: the south-east side (94, 96, 98) is white render in the street crops
// (gymnasium60.json, east); openings and courses stay as surveyed.
for(const i of gym60.east.edges){
  const q=plans.get('4801_'+i),{color,ground,trim}=gym60.east;
  if(q.classic){
    Object.assign(q.classic,{color,ground,trim});
    // Square heads on the middle row in the same crops.
    if(gym60.east.squareMiddle.includes(i))for(const o of q.classic.floors[1].openings)delete o.type;
  }
  else{
    q.color=tone(color.slice(1));
    q.bands[0].color=tone(ground.slice(1));
    q.bands[1].color=tone(trim.slice(1));
  }
}

// K. Mikszátha 269/1. This long front has two omitted axes, not a row
// of equal spacing across the whole site. The gym has no middle storey
// of windows. Rosy strips follow the actual window centres on 4503_0.
const yellow='d9ba78',rose='cf7e6a';
const coral=(...xs)=>band(rose,...xs.map(([l,r])=>[l,r,.63,14]));
// SRF1 on the 82.67 m classroom facade drifts by about 1.2 cm/m
// relative to the cadastral line. Subtract the local wall plane first.
// Glass is ~34 cm back, with jambs at U ±1.2, not ±0.94. The second
// wing starts on its own axis. Photo 4503_17 confirms the two leaves.
const mikszath=(xs,w)=>bank(xs,w,[2.28,4.59],[6.24,8.52],[10.19,12.48])
  .map(q=>({...q,depth:.34,mullions:[q.x],rail:.29}));
wall('4503_0',yellow,[mikszath([1.94,...seq(7.8,3,10),...seq(41.13,3,13)],2.4),
  bank([80.09],1.32,[3.76,4.45])],
  coral([3.12,6.08],[15.27,20.87],[36.32,39.6],[63.61,68.85],[78.44,82.5]));
wall('4503_1','f2bfb0');
wall('4503_2','c54c3d');
wall('4503_3','edb4a1',[
  // Photo 4503_3: the courtyard tree hides the first lower jamb.
  // U=2.5–2.85 still has dark returns 30 cm behind the wall.
  bank([2.59,6.37,9.78],1.04,[6.35,8.39]).map(q=>({...q,depth:.32,mullions:[]})),
  bank([2.54,4.87],1,[2.51,4.48]).map(q=>({...q,depth:.32,rail:.32})),
  pane(7.01,1.81,'door',1.31,3.53),pane(10.03,1.39,'door',1.31,3.53)],
  band('bc453c',[5.83,10.8,.45,4.96],[.09,1.63,.32,9.88]),[5.62,10.79,5.02,2.02]);
wall('4503_13',yellow,[
  mikszath13.flatMap(([w,axes,levels])=>bank(axes,w,...levels)).map(q=>({
    ...q,depth:q.b>10 ? .45 : .35,mullions:q.w>2?[q.x]:[],rail:.26
  })),
  {...door(14.15,2.4,5.02),depth:4.77}],
  [...band(rose,[4.62,9.49,.4,5.11]),...band('777180',[.03,18.25,.04,1.09])]);
wall('4503_17',rose,[mikszath([3.23],2.26)]);
// Refer depths to each wall's local plane. The registered SRF1
// strips drift along the cadastral lines by .9, 1.1 and 1.2 cm/m.
// Both horizontal rails on the gym are visible in atlas 4504_2.
const wingLights=key=>mikszathWings[key].flatMap(([w,xs,y])=>bank(xs,w,...y));
wall('4504_2',yellow,wingLights('4504_2').map(q=>({
  ...q,depth:q.b<5 ? .45 : .48,mullions:[q.x],rail:[.21,.78]
})),[...coral([7.91,10.95],[22.98,28.48]),...band('665b6b',[.05,34.67,.04,1.11])]);
wall('4505_3','f2d794',[
  wingLights('4505_3').map(q=>({...q,depth:q.x>22 ? .43 : q.b<5 ? .48 : .54,
    mullions:q.w>1?[q.x]:[],rail:.26})),
  {...door(24.45,2.99,4.32),depth:.43}
],[...coral([4.83,9.93],[19.25,22.38]),...band('f3e8d0',[22.39,27.75,.41,4.32]),
  ...band('726670',[.04,22.39,.05,1.03])]);
wall('4505_4','f2d794',[
  bank([3.4,7.2,11.6,15.4],2.30,[2.32,4.51],[6.46,8.62],[9.20,10.95]).map(q=>({
    ...q,depth:.46,mullions:[q.x],rail:.26
  }))
],[...coral([5.9,8.5],[10.3,12.9]),...band('726670',[.04,18.8,.05,1.03])]);
wall('4506_1',yellow,wingLights('4506_1').map(q=>({
  ...q,depth:.14,mullions:[q.x],rail:q.b<5 ? .26 : .72
})),[...band(rose,[11.7,17.29,1.64,9.22]),...band('676174',[.04,28.57,.05,1.64])]);

// I. Hatvaniho. The colour blocks on the short wall are superimposed.
// No image planes, and no classroom windows behind the painted rectangles.
wall('4501_4','9db3cb',[],[
  // 4501_4 cuts off the upper edge. SRF1 returns extend purple and
  // red to 7.2 m before the same 0.3 m shift as the classroom roof.
  // The yellow square is superimposed on red, green on orange.
  band('8070aa',[2.01,6.10,4.06,6.89]),band('286ab5',[3.03,6.13,1.57,4.06]),
  band('c83230',[6.10,9.54,3.52,6.89]),band('f8d633',[6.10,8.02,3.52,5.51]),
  band('e87539',[5.34,6.89,3.16,4.68]),band('449344',[6.10,8.56,1.04,3.52])]);
// I. Hatvaniho. The near window returns on 3, 21 and 38 are about
// 0.4 m behind their piers. The deeper bays have a second face roughly
// 2 m behind the outline and a short front panel at each floor. The
// coloured piers are visible in SRF1. Hidden sash divisions are estimates.
const classroom=(left,right)=>[[.81,2.77],[4.12,6.08]].map(([b,t])=>
  pane((left+right)/2,right-left,'classroom',b,t));
const gallery=(left,right,levels=[[.17,2.73],[3.43,6.03]])=>levels.map(([b,t])=>
  pane((left+right)/2,right-left,'gallery',b,t));
wall('4501_3','abbdd0',[classroom(2.12,7.34),classroom(8.13,12.32)],
  [band('b23f44',[1.51,2.11,4.08,6.23]),band('eb985a',[1.56,2.11,.74,2.64])]);
// The garden side in coloured SRF1 run 36. The regular five-light
// bays have a shorter lower light next to the full-height glazed doors.
// Coordinates use the same local U as the roof. Behind the trees the
// number of lights follows the visible bays on the same row.
for(const [i,upper,lower,entries=[],bands=[]] of [
  [5,[[1.10,5.04]],[[3.90,5.04]],[[1.10,3.83]],
    [['b52834',0,1.08,4.12,6.08],['e78254',0,1.08,.18,2.77]]],
  [6,[[5.87,11.09]],[[5.87,11.09]]],
  [7,[[11.79,17.05],[17.86,23.08],[24.39,29.66]],[[11.79,17.05]],
    [[17.82,20.56],[21.84,22.65],[24.62,25.33],[26.83,29.66]],
    [['ed9754',20.56,21.84,.12,3.96],['86b756',25.33,26.83,.12,3.96]]],
  [8,[[30.35,35.58],[36.44,41.61]],[[30.35,35.58],[36.44,41.61]]],
  [9,[[42.58,46.47]],[[42.58,43.65]],[[43.72,46.47]]],
  [13,[[61.42,66.33]],[],[[61.65,62.43],[63.85,66.33]],
    [['e9ce48',62.43,63.85,.13,2.76]]],
  [14,[[67.23,72.58],[73.43,78.58]],[[67.23,72.58],[73.43,78.58]]],
  [15,[[79.43,83.45]],[[79.43,80.52]],[[80.59,83.45]],
    [['e9ce48',83.45,84.36,.18,2.74]]]
]){
  const u=gardenAxes45[i];
  const bay=(ranges,type,b,t)=>ranges.map(([l,r])=>({
    ...pane((l+r)/2-u,r-l,type,b,t),depth:.40,
    ...(type==='door'&&r-l<1?{mullions:[]}:{}),
  }));
  wall('4501_'+i,'abbdd0',[bay(upper,'classroom',4.12,6.08),
    bay(lower,'classroom',.81,2.77),bay(entries,'door',.17,2.77)],
    bands.map(([col,l,r,b,t])=>band(col,[l-u,r-u,b,t])));
}
// The east end has three small windows immediately below the gallery.
wall('4501_16','abbdd0',[gallery(7.43,12.12,[[3.64,6.18]]),
  bank([7.88,9.66,11.44],1.09,[1.55,2.74]).map(q=>({...q,depth:.39,mullions:[]}))]);
wall('4501_21','a6baca',classroom(2.03,6.96),[
  band('d6d15e',[7.04,7.58,.2,2.74]),band('6285af',[5.09,7.55,3.04,3.94])]);
wall('4501_26','9eb4cd',gallery(2.34,7.27),[
  band('dfd643',[1.61,2.32,.22,2.74],[7.29,8.13,.22,2.74]),
  band('677fc1',[1.61,2.32,3.13,6.11],[7.29,8.13,3.13,6.11])]);
wall('4501_38','afc6db',[classroom(.74,4.69),classroom(5.57,10.77)],
  band('78ae66',[10.8,11.46,.2,2.77]));
wall('4501_42','aec3d8',[gallery(2.08,7.49),gallery(8.59,13.97)],[
  band('7097bb',[1.5,2.05,3.48,6.05]),band('bb5057',[14,14.52,3.46,6.05]),
  band('89ad66',[1.5,2.05,.15,2.67]),band('eb985a',[14,14.62,.15,2.67])]);
wall('4501_28','adc4d6',[bank([2.45,4.21],1.05,[1.6,3]),bank([6.46,7.53,8.57],.66,[1.94,3.12])],
  band('7b9fb3',[9.92,12.92,.38,4.75]));

// Družstevná. Rectangular side lights and two tall glass-block staircases.
// The translucent strips start immediately above both doors. Do not copy
// the larger classroom windows onto the side walls of the stair towers.
const pistachio='abc184',lemon='cdca7d';
const stair=[1.65,3.37],middle=[5.33,7.04],upper=[9.04,10.78];
for(const [i,xs,u] of [[5,[.92,2.18,3.48,4.83,6.02],9.17],[9,[5.24,6.51,7.82,9.01],1.79]]){
  wall('2529_'+i,pistachio,[bank(xs,.74,[2.19,3.25],[5.87,6.94],[9.56,10.64]),
    // The top of each projecting hood is at Y=2.37 m in SRF1,
    // with an extension of .83 m on edge 9 and .94 on edge 5.
    {...pane(u,2.72,'screen',2.51,11.38),depth:i===5?.77:.82},
    {...door(u,2.12,2.17),depth:i===5?.92:.98}],
    band('905752',[u-1.63,u+1.63,2.06,2.49]),[u-1.78,u+1.78,2.37,i===5?.94:.83]);
}
// Pass 47. Three sashes per wide classroom bay on both adjoining
// elevations. The measured jambs stay in place.
const triple2529=q=>({...q,mullions:[q.x-q.w/6,q.x+q.w/6]});
// The depth steps on each storey are relative to the nearest strip
// of plaster. Runs 45 and 47 each have a different horizontal drift.
const classroomRows=(axes,width,...rows)=>rows.flatMap(([level,depth])=>
  bank(axes,width,level).map(q=>({...triple2529(q),depth})));
wall('2529_7',pistachio,classroomRows([2.66,5.66,8.7,11.71,14.69],2.27,
  [stair,.33],[middle,.33],[upper,.30]));
// The long classroom elevation at 19 has 11 axes. SRF1 returns at
// all three levels give a 3.00 m pitch. Interpolate through the trees
// at U=20–24, following the three levels visible on 7 and 12.
wall('2529_19',lemon,classroomRows(seq(2.11,2.99,11),2.21,
  [stair,.35],[middle,.25],[upper,.27]));
wall('2529_12',lemon,classroomRows([1.62,4.56,7.64],2.37,
  [stair,.32],[middle,.28],[upper,.30]));
for(const i of [6,8,10])wall('2529_'+i,pistachio);
// The smaller Družstevná wing is two storeys. The 2528_9 atlas ends
// just above the entrance. The upper openings and bays in the courtyard
// follow the recesses in the cloud. The far end of 2528_15 is obscured.
// The opposite end has its own stairwell on the right, recessed about
// 0.8 m from the wall on both sides. 2528_9 shows the door and narrow
// lights. The upper course of 5 is inferred from 9 above scan coverage.
wall('2528_5',lemon,[bank([1.94,3.21,4.49,5.77],.79,[2.16,3.21],[5.85,6.91]),
  {...pane(9.08,2.52,'screen',2.91,7.77),depth:.79},{...door(9.08,2.21,2.68),depth:.84}],
  band('bf9652',[7.68,10.48,2.65,2.9]));
wall('2528_9',lemon,[bank([5.25,6.52,7.79,9.06],.79,[1.93,3.04],[5.61,6.73]),
  {...pane(1.92,2.42,'screen',2.67,7.53),depth:.78},{...door(1.92,2.1,2.43),depth:.84}],
  band('bf9652',[.62,3.25,2.4,2.66]));
// Passes 46 and 47 resolve three classroom bays behind the trees
// on 2. Repeat those axes one floor up where foliage masks the wall.
// On 7 and 12 the glass sits about .30 m behind the pier face on both
// levels. The sills of 15 were measured in the lower pass 46.
const rooms2528=(axes,width,...levels)=>bank(axes,width,...levels).map(q=>({
  ...triple2529(q),depth:.30
}));
const lower2528=[1.57,3.29],upper2528=[5.27,6.96];
wall('2528_2',lemon,[rooms2528([2.03,5.04,8.05],2.26,[1.45,3.20],[5.15,6.87])]);
wall('2528_7',lemon,[rooms2528([2.57,5.63,8.65,11.67,14.7],2.22,lower2528,upper2528)]);
// The hood crosses the centre opening. Outer lip at V=1.15 m,
// measured underside at Y=3.12. The obscured back stays opaque.
wall('2528_12',lemon,[rooms2528([1.66,7.68],2.19,lower2528,upper2528),
  rooms2528([4.69],2.19,upper2528),pane(4.55,2.18,'recess',0,3.12)],
  [],[2.88,6.13,3.27,1.15]);
wall('2528_15',lemon,[rooms2528([7.76,10.79,13.85,16.91,19.92,22.94,25.9,28.93,31.98,35.04,38.02],
  2.26,[1.17,3.01],[4.91,6.85])]);

// 2087_7, green bands and eighteen axes. The dark entrance interrupts
// only the first tier. The slab extends 5.96 m; posts lie 3.4 m out.
const police=seq(.74,2.099,18);
// SRF1 pass 16. Recesses in the plinth come in triples, omitting
// the group under the stair. The first light beside it is partly hidden.
const plinth2087=[.54,1.66,2.77,4.71,5.86,7.05,9.01,10.15,11.22,17.45,18.64,19.74,
  21.72,22.86,24.01,25.89,27.04,28.19,30.01,31.16,32.33,34.26,35.42,36.57];
wall('2087_0','e6e3da',[
  bank([5.15,8.52],1.34,[2.52,4.11],[5.76,7.34],[9.02,10.62],[12.35,13.96])
    .map(q=>({...q,depth:.28}))],
  [band('706f71',[0,10.64,12.31,15.18],[4.32,6.01,0,12.31],[7.69,9.39,0,12.31]),
   band('138b55',[0,4.32,10.66,12.31])]);
wall('2087_7','e6e3da',[bank(plinth2087,.79,[.38,.88]).map(q=>({...q,depth:.35})),bank(police,1.31,[5.76,7.34],[9.02,10.62],[12.35,13.96]),
  bank(police.filter((_,j)=>j!==6&&j!==7),1.31,[2.52,4.11]),pane(14.43,3.44,'door',1.38,3.96)],
  [band('706f71',[0,37.66,12.31,15.18],[9.99,19.05,0,12.31],[35.12,37.66,0,12.31]),
   band('138b55',[0,9.99,10.66,12.31],[19.05,35.12,10.66,12.31],
    [12,16.92,4.26,10.66],[12,12.58,0,4.26],[16.29,16.92,0,4.26])],
  [12.42,16.55,4.24,5.96]);
// Pass 46 resolves three leaves. Bright uprights recur about 37 cm
// either side of the centre. The two sills sit at .7 and 4.1 m.
wall('2526_2',pistachio,classroomRows([4.87,7.75,10.8,13.91,16.99,19.93,22.94],2.26,
  [[.73,2.39],.26],[[4.10,5.72],.26]));

// The classroom bands on P. Dobšinského break at the solid gables.
// The three sister wings share spacing. End offsets follow the observed
// reveals, rather than stretching one facade over the whole block.
const oat='d7ccae';
// The three sill and lintel transitions, including the top row at
// 7.94–9.72, recur on both long runs. Match the divided return panels.
export const dobsinskeho1280=[[1.24,3.16],[4.58,6.52],[7.94,9.72]];
export const dobsinskeho1281=[[1.38,3.35],[4.74,6.68],[8.02,10.01]];
const [first,second,third]=dobsinskeho1280;
for(const i of [0,13,21])wall('1280_'+i,'d5d2c8');
// SRF1: at each of the three heights the deep returns on edge 5
// cluster around U=6.93,14.20,21.35. Inside each 7.2 m classroom
// module the five mullions are ~0.90 m apart, with wider end lights.
// The first two piers on 14 and 22 fall 0.9 and 1.1 m further along.
// Keep one cut per bay. First/last obscured jambs are interpolated.
const ribbon=(l,r,mullions,levels)=>levels.map(([b,t])=>({
  ...pane((l+r)/2,r-l,'light',b,t),mullions
}));
// The ends are not mirrored. On 1 the last six metres are solid
// below the middle row. On 3 all three ribbons end at the same pier.
// Ground level on 2 has just two visible lights in a masonry wall.
for(const [i,rows] of ribbons1287.entries()){
  const cells=rows.map(([u,n,b,t,depth])=>({
    ...pane(u+.75*n,1.5*n,'light',b,t),depth,mullions:seq(u+1.5,1.5,n-1)
  }));
  wall('1287_'+i,'d8d6ca',cells,band('b3ac9d',[0,31,-.42,1.28]));
}
// Runs 8 and 48 continue both classroom ribbons over the narrow
// entrance. Their far reveals on chord 1–5 are at U=7.6. At street
// level the deep post moves to U=4.04 and the vestibule starts at 5.41.
wall('1280_1',oat,[
  ...ribbon(1.13,3.93,[1.96,2.50,3.38],[first]),
  ...ribbon(4.18,5.31,[4.74],[first]),
  ...ribbon(1.13,7.53,[2.45,3.35,4.25,5.15,6.05],[second,third])
].map(q=>({...q,depth:.20})));
for(const [i,start,end] of [[5,3.50,43.04],[14,4.35,39.86],[22,4.58,39.88]]){
  const blocks=seq(start,7.2,5).map(u=>ribbon(u-3.23,u+3.23,seq(u-1.8,.90,5),dobsinskeho1280));
  const tail=i===5?[37.70,39.00,40.15,41.33]:i===14?[38.58,39.50]:[38.68,39.61];
  blocks.push(ribbon(start+32.77,end,tail,dobsinskeho1280));
  wall('1280_'+i,oat,blocks);
}
// Pass 48 resolves the opposite classroom elevations. Deep returns
// on 1280_20 occur at U 20.73/27.93, on 1280_28 at 13.83/28.27,
// and on 1282_2 at 14.28/21.48/28.68. Keep the 7.2 m module, with
// a different offset on each elevation. On 1282_4 only the first
// 26 m resolve individual mullions, the remaining bays are inferred.
const laterRows=[[1.36,3.36],[4.62,6.69],[7.98,9.94]]; // 1282 pavement +.23
for(const [key,start,end,count] of [
  ['1280_12',3.36,35.65,5],['1280_20',2.65,35.03,5],['1280_28',2.89,35.30,5],
  ['1282_2',3.42,35.67,5],['1282_4',4.11,50.84,7]
]){
  const early=key.startsWith('1280_');
  wall(key,early?'ede2cb':'ded6c6',seq(start,7.2,count).map((u,n)=>
    ribbon(Math.max(.23,u-3.23),n===count-1?end:u+3.23,seq(u-1.8,.90,5),
      early?dobsinskeho1280:laterRows).map(q=>({...q,depth:.21}))));
}
wall('1281_9','d8d5ca');
wall('1282_3','d8d5ca');
// The fourth pavilion is not a copy of the E-shaped school.
// In run 48 the five mullions repeat at 0.9 m on the long classroom
// front, with partition returns at 7.73, 14.88 and 22.18. Keep the
// last partial light by the covered link, its far jamb is estimated.
const plaster1281='e1d8c8';
const room1281=u=>ribbon(u-3.23,u+3.23,seq(u-1.80,.90,5),dobsinskeho1281);
wall('1281_0',plaster1281,[...seq(4.2,7.2,5).map(room1281),
  ribbon(37.08,39.46,[38.46],dobsinskeho1281)]);
// The shallow upper lights wrap around the end of the building.
// Wall 3 has two deep joints at 4.68 and 6.33, wall 4 at 1.98 and
// 5.58. Obscured divisions at the lower ends are interpolated.
const end1281=[[5.16,6.67],[8.43,10.01]];
wall('1281_3',plaster1281,[ribbon(.24,4.51,[.66,1.94,3.10,4.20],end1281),
  ribbon(4.86,6.17,[],end1281),ribbon(6.51,10.62,[7.45,8.65,9.85],end1281)]);
const side1281=[dobsinskeho1281[0],...end1281];
wall('1281_4',plaster1281,[ribbon(.22,1.82,[.66],side1281),
  ribbon(2.16,5.40,[3.12,4.32],side1281),ribbon(5.76,7.15,[6.87],side1281),
  // Tall stair lights start above the continuous plinth at Y 2.45
  // in the scan, and continue through the usual spandrel.
  ribbon(8.13,11.07,[8.36,9.24,10.14],[[2.15,6.68]]),
  ribbon(11.98,14.31,[12.86,13.50],[dobsinskeho1281[1]]),
  ribbon(7.88,14.31,[9.33,10.17,11.04,11.91,12.84],[dobsinskeho1281[2]]),
  room1281(18.27),ribbon(22.26,24.14,[23.68],dobsinskeho1281)]);
// Edge 6 in the cadastral ring describes paving. The wall continues
// on the chord from 5 to 8. The 3.6 m bays are offset by 1.27 m.
wall('1281_6',plaster1281,[ribbon(.05,1.06,[.44],dobsinskeho1281),
  ribbon(1.47,4.65,[2.12,2.93,3.93],dobsinskeho1281),
  ribbon(5.04,8.24,[5.29,6.83,7.58],dobsinskeho1281),
  ribbon(8.66,10.09,[9.37],dobsinskeho1281)]);
// Above the links at 1282 the deep partitions run at 2.08/5.62
// on one return and 4.80/6.48 on the other. The last two openings
// on edge 0 have limited coverage, so retain their previous estimate.
const shortRows=[[5.26,6.68],[8.51,10.04]];
wall('1282_0','e1d8c8',[ribbon(.24,1.94,[.68],shortRows),
  ribbon(2.19,5.51,[3.2,4.33],shortRows),bank([6.76,9.46],2.15,...shortRows)]);
wall('1282_5','e1d8c8',[ribbon(.19,4.68,[.65,1.93,3.12],shortRows),
  ribbon(4.99,6.29,[],shortRows),ribbon(6.56,10.76,[7.7,8.83,10.38],shortRows)]);
// The low covered walk around the courtyard has a continuous sill
// and 1 m uprights that are visible all the way to Y=3.22 on wall 16.
// The visible run of 0 ends near 18.3 m. Continue the same cadence
// over the obscured end and through gaps behind the trees on 16.
for(const [i,count,end] of [[0,4,27.08],[16,2,14.96]]){
  const lights=[[1.09,3.2]];
  const spans=seq(.29,6,count).map(u=>ribbon(u+.076,u+5.924,seq(u+1,1,5),lights));
  const tail=.29+6*count;
  spans.push(ribbon(tail+.076,end,[tail+1,tail+2],lights));
  wall('1286_'+i,'d8cfb9',spans,band('afa895',[0,end,-.26,1.04]));
}
wall('1281_8',plaster1281,[ribbon(.05,1.88,[1.09],dobsinskeho1281),
  room1281(5.54),room1281(12.74)]);
// Rožňavská 29, frame 2596_21 and pass 46. The return at U 0.45–2.1
// is recessed by .31 from the wall plane right down to grade. The
// window sill continues beyond the second entrance, at Y .88–.97.
// Keep the nine middle lights; tree shadows obscure some divisions.
wall('2596_21','cbb7a4',[
  {...door(1.28,1.71,2.65),depth:.31},
  bank(seq(4.27,1.78,9),1.62,[.91,2.64]),
  {...door(20.37,1.36,2.61),depth:.13},
  bank([22.06,23.48,24.90],1.28,[.91,2.64])
]);

// Školská 31/15. Pass 26 separates the low basement glazing
// from two classroom levels, each having four vertical lights.
// The wall datum is ~.18 m above the surveyed pavement datum.
// Carry the 3.8 m centres across the trees on 18 and 26.
const chalk2577='ddd5ca',basecoat='e9e9e6';
for(const [i,xs,low] of [
  [18,[2.32,6.11,9.91,13.71],[2.25,6.05,9.85,13.65]],
  [20,[1.82,5.75],[1.84,5.72]],
  [24,[2.28,6.08],[]],
  [26,[4.62,8.48,12.31],[.96,4.59,8.43,12.28]],
  [27,[8.64,12.16,15.92,19.65,23.28],[8.49,15.9,19.69,23.29]]
]){
  const frame=xs.flatMap(u=>ribbon(u-1.36,u+1.36,[u-.68,u,u+.68],
    [[3.14,5.18],[7.18,8.97]]).map(q=>({...q,depth:.29,rail:.52})));
  wall('2577_'+i,chalk2577,[frame,bank(low,1.81,[.24,1.49]).map(q=>({...q,depth:.2}))],
    band(basecoat,[0,26,-.38,2.1]));
}
// The two short returns around 17 are blind in pass 45. Two
// substantially narrower pairs of upper windows remain visible on 13.
wall('2577_17',chalk2577,[],band(basecoat,[0,7,-.38,2.1]));
wall('2577_13',chalk2577,[bank([1.86,4.95],1.29,[4.43,5.56],[7.39,8.53]),
  bank([1.86,4.95],.98,[.48,1.21])],band(basecoat,[0,7,-.38,2.1]));
wall('2577_22',chalk2577,[
  {...pane(2.08,3.54,'door',.87,2.98),depth:.49},
  ...ribbon(.38,3.78,[1.08,1.75,2.42,3.09],[[3.41,5.18],[7.17,8.91]])
    .map(q=>({...q,depth:.69,rail:.52}))
]);

// The far stair tower faces a low lean-to on 28. In pass 45
// both returns behind its roof are solid, with two broad recessed
// lights on the outer face. The four divisions are estimated.
for(const i of [28,29])wall('2577_'+i,chalk2577);
wall('2577_30',chalk2577,[
  {...pane(1.58,2.77,'light',.92,2.83),depth:.16,mullions:[.89,1.58,2.27],rail:[]},
  {...pane(1.58,2.77,'light',5.51,7.53),depth:.20,mullions:[.89,1.58,2.27],rail:[]}
]);

// Okružná: solid return with an external flight, red double doors
// flanked by side lights, then a different pair of service gates.
const mint='bcc8ad';
wall('5_0',mint,okruzna5.flatMap(([w,xs,levels])=>bank(xs,w,...levels)
  .map((q,i)=>({...q,depth:[.31,.31,.29][i]}))));
wall('5_1',mint,[
  bank([9.78],2.42,...okruznaEnd).map(q=>({...q,depth:.38,mullions:[9.78]})),
  [3.24,6.83].map(y=>({...pane(13.13,1.05,'door',y,y+2.10),depth:.45,mullions:[]}))
]);
// Photo 6_1. Four lights per opening, with no masonry at the
// centre. U from the frame, Y from SRF1 relative to its pavement.
const okruzna6=[[.53,5.79],[6.53,11.76],[12.68,17.78]];
const fourLights=([l,r],lower)=>ribbon(l,r,[1,2,3].map(k=>l+k*(r-l)/4),
  [lower?[1.02,4.03]:[5.92,8.14]]).map(q=>({
    ...q,depth:lower ? .73 : .34,rail:lower?[.18,.79]:.25
  }))[0];
wall('6_1',mint,[
  {...gate(3.47,3.25,3.36),depth:.65},
  {...pane(3.47,3.25,'light',3.42,4.03),depth:.65,mullions:[3.18,3.67]},
  {...pane(1.13,1.22,'light',1.02,4.03),depth:.67,rail:[.18,.79],mullions:[]},
  {...pane(5.43,.5,'light',1.86,4.03),depth:.67,rail:.71},
  okruzna6.slice(1).map(pair=>fourLights(pair,true)),
  okruzna6.map(pair=>fourLights(pair,false))
]);
// The garage doors are .55 m behind the strip separating them.
wall('6_3',mint,[{...gate(3.51,3.42,3.45),depth:.55},{...gate(9.29,3.48,3.45),depth:.55}]);
wall('6_4',mint);
// The four lights to their right form a single opening per level.
// SRF1 places the middle frame at V=-.61 and -.20, the wall at +.15.
wall('6_5',mint,ribbon(.39,5.54,[1.68,3.04,4.38],[[.84,3.58],[5.57,7.89]])
  .map((q,i)=>({...q,depth:i ? .35 : .76,rail:i ? .25:[.18,.79]})));
// Okružná 1916/61, rear workshops. In SRF1 the middle solid strip
// has V=-.021, the two frame populations -.787 / -.319. The second
// and fourth bays resolve the four-light layout also visible in photo
// 6_1 on the opposite wall. Interpolate the obscured lower transoms.
wall('6_15',mint,[
  [.28,5.55,1.54,2.93,4.09], [6.22,11.27,7.33,8.69,10.02],
  [12.26,17.26,13.27,14.67,16.01], [18.29,23.57,19.26,20.64,22.01]
].map(([l,r,...bars])=>ribbon(l,r,bars,[[.96,3.57],[5.41,7.73]])
  .map((q,i)=>({...q,depth:i?.30:.77,rail:i?.25:[.18,.79]}))));
wall('6_16',mint);
// Pass 9. On side 2 just four high openings have through returns.
// The five lower openings reach the ground. Their joinery is estimated.
wall('1725_2','c6d0b9',[
  bank([5.64,7.56,11.67,13.43],1.08,[5.51,6.69]).map(q=>({...q,depth:.39})),
  [door(2.72,1.57,2.62),door(4.79,1.04,2.62),door(8.43,1.22,2.68),
    door(14.20,1.67,2.59),door(16.76,1.36,2.59)].map(q=>({...q,depth:.50}))
],band('929594',[.32,17.92,3.27,3.45]));
wall('1725_3','c6d0b9',[
  bank([3.76,5.76,7.89,10.91,13.79],.99,[5.53,6.77]).map(q=>({...q,depth:.40})),
  bank([3.70,5.73],.94,[1.98,3.18]).map(q=>({...q,depth:.32})),
  pane(7.85,.99,'door',.62,2.43),pane(13.75,1.10,'door',.62,2.37)
],band('90958f',[0,15,.61,.86]));

// School wings on Západ. Turquoise spandrels between the upper and lower
// strips in photo 1795_5. The six full-height gym apertures have horizontal
// transoms and a central opaque infill, not a row of domestic double lights.
const chalk='e9e3de';
const west=[10.34,13.21,16.3,19.27,22.26,25.15,27.55];
wall('1795_5',chalk,[bank(west.slice(0,-1),2.39,[2,3.84],[5.74,7.69]),
  bank([27.55],2.05,[2,3.84],[5.74,7.69])],
  band('668887',...west.map((u,j)=>[u-1.17,u+(j===6?.99:1.17),3.89,5.7])));
wall('1795_19',chalk,[[5.4,8.5,11.4,14.37,17.38,20.46].map(u=>pane(u,2.52,'gym',2.35,8.39))]);
wall('909_17','e2d7cd',[bank(seq(1.63,2.96,10),2.42,[5.87,7.8],[9.1,11])],
  band('b1a294',[.03,29.8,4.45,5.11],[.03,29.8,8.24,8.51]));
// Gymnázium Ivana Kraska, sports hall. Two SRF1 swaths overlap on
// wall 0. The near swath ends at 15.10 and the far one at 13.60 m.
// In the far swath, pavement is at 4.65 and the spandrel between the
// two recessed ribbons is at 8.03–8.49. Jambs spaced at 3.0 m recur
// on both levels. Widths at the end returns and frame details are
// estimates. The end walls have continuous returns in both passes.
const hall2827=[1.57,4.49,7.49,10.52,13.50,16.49,19.46,22.43,25.39,28.27];
wall('2827_0','dfc28c',[
  bank(hall2827,2.52,[2.42,3.37],[3.88,6.91]).map(q=>({...q,depth:.34,mullions:[q.x]}))],
  [band('aa9072',[0,30.34,.01,.46]),band('c19b66',[0,30.34,3.37,3.88]),
    band('dfd5bb',[0,30.34,7.08,8.0]),band('77746d',[0,30.34,8.01,8.22])]);
for(const i of [1,34])wall('2827_'+i,'dac89d',[],[
  band('aa9072',[0,18.1,.01,.46]),
  band('c19b66',[0,18.1,3.37,3.88]),
  band('dfd5bb',[0,18.1,7.08,8.0]),
  band('77746d',[0,18.1,8.01,8.22])
]);
// Pass 24 from the courtyard. Subtract the 4.72 m pavement bias
// of this swath before fitting the transoms. The hall return has
// a 3 m cadence and an intermediate upright on its lower bank only.
// The first edge and the lower sill behind the trees are estimates.
const hallReturn2827=[1.74,4.74,7.77,10.72,13.61,16.42];
wall('2827_2','d6bd90',hallReturn2827.slice(1).flatMap((u,j)=>{
  const left=hallReturn2827[j]+.105,right=u-.105;
  return [
    ...ribbon(left,right,[(left+right)/2],[[3.88,5.08],[5.41,6.99]]),
    ...ribbon(left,right,[],[[7.58,8.52]])
  ].map(q=>({...q,depth:.24,rail:[]}));
}),[band('aa9072',[0,16.64,.01,.46]),band('c19b66',[0,16.64,5.08,5.41],[0,16.64,6.99,7.58])]);
// The perpendicular link has a 1.8 m grid on either side of a
// solid break at U=13.7. Glass sits about 30 cm behind the spandrel.
// The last two obscured lights continue the upper row's rhythm.
const link2827=[[2.81,4.66],[5.94,7.67]];
wall('2827_11','e3d8ba',[
  ...ribbon(.24,13.33,[1.13,2.82,4.53,6.46,8.29,10.05,11.76],link2827),
  ...ribbon(14.17,27.39,[15.77,17.55,19.37,21.21,23,24.76,26.83],link2827)
].map(q=>({...q,depth:.30,rail:[]})),[band('aa9072',[0,27.64,.01,.46]),
  band('e2dfd1',[0,27.64,4.66,5.94]),band('d2c19e',[0,27.64,7.67,8.22])]);
// Pass 15. The low ribbon on the return is entirely below the
// three upper windows. Its vertical bars are estimates.
wall('2827_18','ddbd82',[
  bank([4.93,8.03,11.14],1.89,[6.44,8.16]).map(q=>({...q,depth:.29})),
  {...pane(7.43,3.14,'light',3.43,4.17),depth:.36,mullions:[6.91,7.95]}],
  [band('d59c48',[.06,12.23,1.17,5.42]),band('8a7b71',[2.89,12.23,5.91,6.17])]);
// The narrow and broad openings alternate. Below the deep fascia,
// the piers stand 0.32 m ahead of the spandrels. The upper right
// bay is visible in both passes 15 and 20, its sill is occluded.
// Panorama 1776945887.955116, wall 23. The second wide upper
// window resolves three panes with dark frames and a
// transom 0.62 m below its head. Continue the same frame pattern
// in the partly hidden bays. The sills are light.
const levels2827=[[1.45,3.34],[5.42,7.78]];
wall('2827_23','dfc490',[
  bank([.96,6.96,12.96,18.96,24.96],1.09,...levels2827).map(q=>({...q,depth:.33})),
  bank([3.87,9.87,15.87,21.87,27.87],2.82,...levels2827).map(q=>({...q,depth:.33})),
  {...pane(33.88,2.82,'light',5.42,7.78),depth:.33}],
  band('d6ae6e',[0,36.16,.63,1.44]));

// Additional civic and commercial premises. Coordinates use the same
// registered street scan, including the unequal spacings along Daxnerova.
const cream='dfd2b9';
wall('4844_15','d1a996',[bank([5.96,7.62,8.85],.66,[4.62,5.25])]);
// 4844_0, _8 and _12 with cellar grilles are in centreFaces58.
period('4928_0',5.15,['#eee7d9','#c9b9ad','#ede4d6'],
  floor(2.26,4.92,windows([3.15,6.46,13.55],1.41,'arch'),
    pane(1.05,1.31,'portal'),pane(10.31,1.28,'portal'),pane(16,1.19,'portal')));
wall('2907_4','e7dec1',[bank([1.72,4.19,6.61,8.94],1.05,[1.5,3.8])]);
wall('4113_3','b5978a',[bank([2.94,6.31,9.62,13.27],2.06,[1.6,2.94])]);
// 3322_0 and 3322_4 use commercialSurvey45. On side 5 the first
// 6 m are solid. Pillars at 12.4, 18.6 and 24.9 stand in front of two
// deep returns. SRF1 wall offset +.49 m, rear surfaces -2 and -.94 m.
// Use a closed back for the shadowed recesses, with no presumed doors.
wall('3322_5','c3c6cd',[
  pane(9.24,5.81,'deepRibbon',4.38,7.56),
  bank([15.49,21.74],5.87,[4.38,7.56]),
  pane(15.49,5.83,'recess',0,3.66),pane(21.74,5.84,'recess',0,3.66)
],band('85736d',[6.23,12.25,.01,3.66],[6.23,24.93,3.68,4.09]));
wall('2774_14','dcbfa9',[bank(seq(18.46,1.67,9),1.09,[2.52,3.85],[6.02,6.99])]);
wall('3034_2','cecbc6',[bank(seq(1.26,2.5,12),1.34,[3.08,3.89])]);
wall('4890_14','a8a9b0',[bank(seq(1.41,2.02,8),1.59,[2.95,4.67])]);
wall('4890_15','a8a9b0',[bank(seq(1.33,1.89,6),1.55,[2.95,4.67])]);
wall('4911_8','d3cbc3',[bank([2.86,5.13,7.47,9.81],1.84,[4.78,6.44]),bank([2.86,5.13],1.84,[1.58,2.77])]);

// Subtract each opening from a coloured patch. This also handles stair
// windows straddling a change of finish. Nothing is drawn over the glazing.
function subtract(rect,opening){
  const [l,r,b,t]=rect;
  const x=Math.max(l,opening.l),z=Math.min(r,opening.r);
  const y=Math.max(b,opening.b),h=Math.min(t,opening.t);
  if(z<=x||h<=y)return [rect];
  return [[l,x,b,t],[z,r,b,t],[x,z,b,y],[x,z,h,t]].filter(([a,c,d,e])=>c-a>.004&&e-d>.004);
}
export const schoolFrontKeys=Object.freeze([...plans.keys()]);
const schools=new Set(schoolFrontKeys.map(key=>parseInt(key,10)));
const burgundy=tone('973b3c'),sage=tone('6c8c89'),sand=tone('cdb083');
export function renderSchoolFront(b,i,builder,base,dem,collision){
  // 13.71 m was the BU top less an assumed roof; the airborne scan puts
  // the eave at 17.05 m (hand-models56.json). The galleries are measured
  // down from the cornice, so they follow it; the wall below stays blank.
  if(b.i===1724&&(i===2||i===3)&&b.p.length===4&&(b.h>13.45&&b.h<14.25||b.h===17.05)&&!(b.f?.[i]&1)){
    if(i===3)return end1724(b,builder,base,dem,schoolFace);
    galleries1724(b,builder,base,dem,schoolFace);
    return true;
  }
  if(!schools.has(b.i) || (b.f?.[i]&1))return false;
  if(b.i===1725&&i>=2&&i<=4&&b.p.length===10){
    // U = 18.96 on side 2 is the corner of the recessed front.
    // The survey ring follows the projecting step and roof eave.
    if(i===4)return true;
    const [a,c,r,t]=b.p.slice(2,6);
    const corner=c.map((x,j)=>x+(a[j]-x)*1.08/Math.hypot(a[0]-c[0],a[1]-c[1]));
    if(i===2)return schoolFace(b,'1725_2',builder,base,dem,collision,a,corner,plans.get('1725_2'));
    const at=([x,z],h)=>[x,base+h,z];
    const strip=(key,lo,hi,up,rgb)=>{
      for(const [s,e] of [[corner,c],[c,r],[r,t]]){
        const dx=e[0]-s[0],dz=e[1]-s[1],L=Math.hypot(dx,dz);
        builder.addQuad(key,at(s,lo),at(e,lo),at(e,hi),at(s,hi),
          [0,0],[L/3,0],[L/3,(hi-lo)/3],[0,(hi-lo)/3],[-dz/L,0,dx/L],rgb);
      }
      const y=up?hi:lo;
      builder.addQuad(key,at(corner,y),at(c,y),at(r,y),at(t,y),
        [0,0],[0,1],[5,1],[5,0],[0,up?1:-1,0],rgb);
    };
    strip('plasterClean',-3,.62,true,tone('a3a39c'));
    strip('anthraciteMetal',b.h-.14,b.h,false);
    return schoolFace(b,'1725_3',builder,base,dem,collision,corner,t,plans.get('1725_3'));
  }
  if(b.i===1280&&i===1&&b.campus47)
    return schoolFace(b,'1280_1',builder,base,dem,collision,b.p[1],b.p[5],plans.get('1280_1'));
  if(b.i===1281&&i===6){
    if(!b.campus47)return false;
    return schoolFace(b,'1281_6',builder,base,dem,collision,b.p[5],b.p[8],plans.get('1281_6'));
  }
  if(b.i===2577){
    if(!b.publicEquipment46)return false;
    if(i===21||i===23)return true; // these returns belong to the steps
    if(i===22)return schoolFace(b,'2577_22',builder,base,dem,collision,b.p[21],b.p[24],plans.get('2577_22'));
  }
  const key=b.i+'_'+i,plan=plans.get(key);
  if(!plan)return false;
  const wall=b.i===1795&&i===5&&b.p.length===20?{...b,h:b.h*8.36/9.87}:
    b.i===6&&(i===3||i===4)&&b.civicRoof53?{...b,h:4.31}:
    b.i===4501&&b.publicRoof45&&courtyard4501.has(i)?{...b,h:b.surveyRidge}:b;
  return schoolFace(wall,key,builder,base,dem,collision,b.p[i],b.p[(i+1)%b.p.length],plan);
}

// Also used on split and recessed walls with measured endpoints that
// do not extend along an entire cadastral edge.
export function schoolFace(b,key,builder,base,dem,collision,[x,z],[a,c],plan){
  const len=Math.hypot(a-x,c-z),dx=(a-x)/len,dz=(c-z)/len;
  const frame={x,z,dx,dz}, n=[-dz,0,dx];
  const ground=u=>dem.surfaceAt(x+dx*u,z+dz*u)-base;
  const point=(u,y,d)=>[x+dx*u-dz*d,base+y,z+dz*u+dx*d];
  const quad=(k,P,Q,R,S,N=n,tint)=>builder.addQuad(k,P,Q,R,S,[0,0],[1,0],[1,1],[0,1],N,tint);
  const face=(k,l,r,s,t,d,col)=>quad(k,point(l,s,d),point(r,s,d),point(r,t,d),point(l,t,d),n,col);
  const bar=(k,l,r,s,t,d,depth,col)=>roofBox(builder,frame,(l+r)/2,d,base+s,base+t,r-l,depth,k,col);
  if(key==='5_1')okruznaStair(builder,base,dem,collision,frame);
  // SSOŠ mark on the left of the first window pair. Registered
  // image 1795_5 and SRF1 both locate it on this particular wing.
  if(key==='1795_5'&&b.h>7.93)face('ssosSign1795',2.93,7.99,3.8,7.90,.036);
  // Photo 4501_4 and run 36: the stone apron ends under the green
  // rectangle and the small white plate is centred at U=12.52.
  if(key==='4501_4'){
    bar('plinthArch',0,len,-.95,1.03,-.01,.066);
    bar('trimWhite',12.43,12.6,1.57,1.87,.021,.051);
  }
  // The yellow cabinet stands below the gap after the two wide lights.
  if(key==='4501_28')bar('plasterClean',5.31,5.85,.56,1.18,.084,.188,tone('d4ac38'));
  if(plan.classic){
    buildElevation(builder,plan.classic,b.i,[x,z],[dx,dz],n,len,base,b.h,ground);
    if(['2910_11','2910_5','2910_17','2909_1','4801_91'].includes(key)){
      schoolGables68(key,builder,base,[x,z],[a,c]);
    }
    if(b.i===2910&&plan.classic.pilasters===false){
      // A yellow course at the transom level is interrupted at each
      // reveal. Farther up, only the spandrels between the arches
      // carry the horizontal strips. Their relief is estimated.
      const ochre=tone('e8cd90'),stone=tone('e7dbbe');
      const openings=plan.classic.floors[1].openings;
      const span=(l,r,s,t,d,col)=>bar('plasterClean',l,r,s,t,(d-.01)/2,d+.01,col);
      const courses=(l,r)=>{
        if(r<=l)return;
        span(l,r,5.13,5.39,.024,ochre);
        span(l,r,10.16,10.32,.021,ochre);
        span(l,r,10.58,10.74,.021,ochre);
      };
      let start=.02;
      for(const {x,w} of openings){
        courses(start,x-w/2-.115);
        start=x+w/2+.115;
      }
      courses(start,len-.02);
      span(.02,len-.02,7.56,7.68,.083,stone);
      span(.02,len-.02,7.68,7.74,.111,ochre);
      // The short returns on either side of the main entrance
      // have a single rusticated corner pointing away from it.
      const left=Math.min(1.11,openings[0].x-openings[0].w/2-.115);
      const right=Math.max(len-1.11,start);
      const ends={'2910_3':[true,true],'2910_25':[true,true],
        '2910_9':[true,false],'2910_13':[false,true]}[key];
      if(ends)for(let j=0;j<14;j++){
        const s=3.12+j*.58;
        if(s<7.74&&s+.31>7.56)continue;
        if(ends[0])span(.02,left,s,s+.31,.055,ochre);
        if(ends[1])span(right,len-.02,s,s+.31,.055,ochre);
      }
    }
    if(key==='2910_11'){
      bar('plasterClean',1.72,4.52,5.08,5.22,.14,.36,sand);
      for(const u of [1.87,4.37])bar('plasterClean',u-.09,u+.09,4.18,5.13,.09,.24,sand);
      face('plasterClean',2.24,4,.32,1.79,-.105,burgundy);
    }
    if(key==='4801_91'||['3111_1','3111_31','3111_36','3111_38'].includes(key)){
      renderCivicDetail55(key,builder,base,dem,collision,[x,z],[a,c],plan.classic);
    }
    if(key==='3111_38')bar('plasterClean',5.49,9.43,5.61,5.81,.16,.4,sand);
    if(b.i===4801){
      bar('plasterClean',0,len,10.38,10.54,.07,.19,sand);
      bar('plasterClean',0,len,14.74,14.88,.085,.23,sand);
      // v53: brick fields of the top storey (facades53.json, topBrick).
      for(const [l,r,s,t] of topBrick53(key,plan.classic,len)?.rects??[])
        builder.addQuad('brick53',point(l,s,.014),point(r,s,.014),point(r,t,.014),point(l,t,.014),
          [l/2,s/1.2],[r/2,s/1.2],[r/2,t/1.2],[l/2,t/1.2],n,topBrick53(key,plan.classic,len).rgb);
    }
    return true;
  }
  const openings=plan.cells.map(q=>({
    l:q.x-q.w/2,r:q.x+q.w/2,type:q.type,depth:q.depth,mullions:q.mullions,rail:q.rail,
    b:q.b===0?ground(q.x)-.047:Math.max(q.b,ground(q.x)+.1),t:Math.min(b.h-.09,q.t)
  }));
  if(openings.some(q=>q.l<.02||q.r>len-.02||q.t<q.b+.23))return false;
  const shade=plan.color.map(v=>v*.59);
  perforatedWall(builder,[x,z],[dx,dz],n,len,base,plan.bottom??-3,b.h,openings,plan.color);
  // The gym's taller wing continues above the low central link.
  const finishTop=key==='4501_4'&&b.publicRoof45?b.surveyRidge:b.h;
  if(finishTop>b.h)face('plasterClean',0,len,b.h,finishTop,.008,plan.color);
  for(const [j,patch] of plan.bands.entries()){
    let parts=[[Math.max(0,patch.l),Math.min(len,patch.r),patch.b,Math.min(patch.t,finishTop-.08)]];
    for(const q of openings)parts=parts.flatMap(rect=>subtract(rect,q));
    for(const [l,r,s,t] of parts)if(r>l&&t>s)face('plasterClean',l,r,s,t,.012+j*.006,patch.color);
  }
  for(const {l,r,b:s,t,type,depth,mullions,rail} of openings){
    const w=r-l,h=t-s,isDoor=type==='door',isGate=type==='gate',gym=type==='gym',screen=type==='screen';
    const gallery=type==='gallery';
    const d=depth!==undefined?-depth:gallery?-2.04:type==='classroom'?-.43:type==='recess'?-2.45:
      type==='deepRibbon'?-1.42:isDoor||isGate?-.24:-.15;
    const p=[[l,s],[r,s],[r,t],[l,t]];
    for(let j=0;j<4;j++){
      const A=p[j],B=p[(j+1)%4];
      quad('plasterClean',point(...A,0),point(...B,0),point(...B,d),point(...A,d),
        [[0,1,0],[-dx,0,-dz],[0,-1,0],[dx,0,dz]][j],shade);
    }
    if(key==='4505_3'&&isDoor){
      // Red double doors below a dark transom. The edge of the
      // adjacent single light is visible in the colour/depth slice.
      const mid=(l+r)/2;
      face('plasterClean',l,r,s,3.54,d,tone('b85d62'));
      face('shopGlass',l,r,3.54,t,d);
      for(const u of [l+.035,mid,r-.035])bar('anthraciteMetal',u-.032,u+.032,s,t,d+.027,.082);
      for(const y of [s,3.54,t-.064])bar('anthraciteMetal',l,r,y,y+.062,d+.027,.082);
      continue;
    }
    if(key==='4503_13'&&isDoor){
      // SRF1: U=12.95 / 15.35 are continuous side walls, not a shallow
      // door frame. Rise from +.21 to +1.75 behind the street line,
      // with the back plane at V=-4.77. Nine equal risers and the
      // divisions of the rear door are estimates. The first step at
      // the outer edge remains a solid vehicle obstacle.
      const rise=1.75,stone=tone('8a7578');
      const step=(a,b,h)=>bar('plasterClean',l,r,s-.02,h,-(a+b)/2,b-a,stone);
      step(0,1.07,.21);
      for(let j=0;j<9;j++)
        step(1.07+j*.30,1.07+(j+1)*.30,.21+(rise-.21)*(j+1)/9);
      step(3.77,-d,rise);
      face('shopGlass',l,r,rise,t,d);
      for(const u of [l+.04,(l+r)/2,r-.04])face('trimWhite',u-.04,u+.04,rise,t,d+.032);
      for(const y of [rise,4.06,t-.07])face('trimWhite',l,r,y,y+.07,d+.05);
      continue;
    }
    if(type==='recess'){
      face('plasterClean',l,r,s,t,d,shade);
      continue;
    }
    if(gallery){
      const curb=Math.min(t-.38,s+1.02);
      bar('plasterClean',l,r,s,curb,-.47,.12,plan.color);
      bar('anthraciteMetal',l,r,curb-.03,curb+.04,-.47,.16);
    }
    const red=key==='6_1'&&isGate;
    if(red)face('plasterClean',l,r,s,t,d,burgundy);
    else face(isGate?'garageWall':isDoor?'shopGlass':'winGlassModern',l,r,s,t,d);
    const trim=key==='2827_23'?'winFrameDark':isGate||screen?'anthraciteMetal':'trimWhite';
    const divisions=red||gym?2:isGate?1:screen?7:isDoor?Math.max(2,Math.round(w/.9)):Math.max(1,Math.round(w/1.03));
    const posts=mullions?[l+.03,...mullions,r-.03]:seq(l+.03,(w-.06)/divisions,divisions+1);
    for(const u of posts){
      face(trim,u-.03,u+.03,s,t,d+.032);
    }
    const rails=[s,t-.06];
    if(screen&&(b.i===2528||b.i===2529)){
      // The stair windows lie almost 80 cm behind the outer faces
      // of the horizontal members. Pass 47 resolves peaks in front of
      // the glass at 2.96, 3.70, 4.45, 5.19, 5.96, 6.67, ... metres.
      // Continue the final two courses obscured on 2528_5 as on 2528_9.
      const fronts=b.i===2528?-.08:-.035;
      const tint=b.i===2528?tone('c6c6ae'):tone('c0c6c6');
      for(const mid of seq(2.98,.74,b.i===2528?6:11))
        bar('plasterClean',l,r,mid-.08,mid+.08,(fronts+d)/2,fronts-d,tint);
    }else if(screen)for(let y=s+.46;y<t-.2;y+=.46)rails.push(y);
    else if(gym){
      face('plasterClean',l,r,s+h*.49,s+h*.59,d+.02,sage);
      for(const f of [.18,.31,.49,.59,.79])rails.push(s+h*f);
    }else if(key==='2827_23')rails.push(t-.65);
    else if(Array.isArray(rail)){
      for(const fraction of rail)rails.push(s+h*fraction);
    }else if(!isGate&&h>1.3)rails.push(isDoor?t-.55:s+h*(rail??.28));
    for(const y of rails)face(trim,l,r,y,y+.06,d+.053);
    if(!isGate&&!isDoor&&!gallery){
      quad('trimWhite',point(l,s,d),point(r,s,d),point(r,s,.12),point(l,s,.12),[0,1,0]);
      face('trimWhite',l-.047,r+.047,s-.048,s,.12);
    }
  }
  if(key==='2827_23'){
    // The light outdoor unit is to the left of the pilaster.
    // The survey resolves the stand-off, grille details are estimated.
    const frost=tone('dddfdc');
    for(const u of [18.72,19.34])bar('anthraciteMetal',u-.03,u+.03,4.42,4.49,.18,.39);
    bar('plasterClean',18.58,19.47,4.49,5.08,.22,.35,frost);
    face('anthraciteMetal',18.64,19.12,4.55,5.02,.397);
    for(let i=0;i<8;i++){
      const lo=4.57+i*.058;
      face('plasterClean',18.64,19.12,lo,lo+.018,.401,frost);
    }
    const ochre=tone('d2b37f');
    for(const u of [1.56,5.34,7.56,11.34,13.56,17.34,19.56,23.34,25.56,29.34,31.85]){
      bar('plasterClean',u,u+.47,.59,7.78,.141,.35,ochre);
    }
    bar('plasterClean',0,len,7.78,b.h-.08,.14,.35,tone('d8c190'));
  }
  if(key==='2910_24'||key==='2910_26'){
    // Bottova. Both returns are blind masonry, with a round-headed
    // recess above a rectangular one. Preserve the solid wall behind.
    const u=len/2,trim=tone('dfc796'),soft=tone('d5c6ae'),ivory=tone('f4e8ce');
    for(let j=0;j<20;j++){
      const s=.45+j*.54;
      for(const l of [.06,len-1.06])
        bar('plasterClean',l,l+1,s,s+.37,.03,.067,trim);
    }
    for(const [h,t,w] of [[3.46,5.95,1.21],[7.84,9.49,.89]]){
      face('plasterClean',u-w,u+w,h,t,.028,soft);
      for(const x of [u-w,u+w])bar('plasterClean',x-.065,x+.065,h,t,.048,.12,ivory);
      bar('plasterClean',u-w-.18,u+w+.18,h-.112,h,.065,.17,ivory);
    }
    bar('plasterClean',u-1.28,u+1.28,5.94,6.08,.05,.12,ivory);
    const arc=(j,r,d)=>point(u+r*Math.cos(j*Math.PI/12),9.49+r*Math.sin(j*Math.PI/12),d);
    for(let j=0;j<12;j++){
      quad('plasterClean',arc(j,.84,.105),arc(j,.96,.105),arc(j+1,.96,.105),arc(j+1,.84,.105),n,ivory);
      builder.addTri('plasterClean',point(u,9.49,.028),arc(j,.89,.028),arc(j+1,.89,.028),
        [0,0],[1,0],[1,1],n,soft);
    }
  }
  if(key==='4503_3')renderCivicDetail55(key,builder,base,dem,collision,[x,z],[a,c]);
  if(key==='2087_7'){
    // The section along U=14.5 drops from 1.38 at V=2.1 to .07 at
    // V=5.0. The number of treads is estimated from the measured flight.
    const granite=tone('b5b2ab'), foot=dem.surfaceAt(x+14.46*dx-5*dz,z+14.46*dz+5*dx)-base;
    const rise=(1.38-foot)/8, depth=2.94/8;
    bar('plasterClean',12.46,16.49,Math.min(foot-.5,-.4),1.38,1.05,2.1,granite);
    for(let j=0;j<8;j++){
      const level=1.38-j*rise;
      bar('plasterClean',12.46,16.49,Math.min(foot-.5,-.4),level,2.1+(j+.5)*depth,depth,granite);
    }
    const bounds=[[12.46,0],[12.46,5.04],[16.49,5.04],[16.49,0]];
    collision?.addPolygon(bounds.map(([u,d])=>[x+u*dx-d*dz,z+u*dz+d*dx]));
    for(const u of [12.48,16.45]){
      bar('anthraciteMetal',u-.074,u+.074,ground(u)-.06,4.13,3.41,.15);
      for(const d of [2.12,5.02]){
        const sill=d<3?1.38:foot+.1;
        bar('anthraciteMetal',u-.025,u+.025,sill-.08,sill+.98,d,.05);
      }
      const top=[[2.1,2.34],[5.04,foot+1]];
      for(const side of [-1,1]){
        const r=u+side*.025;
        const [[d0,y0],[d1,y1]]=top;
        quad('anthraciteMetal',point(r,y0,d0),point(r,y1,d1),point(r,y1+.065,d1),point(r,y0+.065,d0),[dx*side,0,dz*side]);
      }
    }
  }
  if(key==='2087_7'){
    // Frame 2087_7 shows the handrails. The two flights run in
    // opposite directions at distances 0.4–1.95 and 2.1–3.56.
    // Measured rail tops fall from 2.38 to 1.71 on the upper
    // flight, rising from 1.05 to 1.71 on the lower. Thicknesses
    // and spacing of individual supports are estimated.
    const steel=tone('9ca0a0'),deck=tone('b5b2ab'),neg=n.map(c=>-c);
    const slope=(l,r,s,t,d,w,h,color)=>{
      const lo=d-w/2,hi=d+w/2;
      const A=point(l,s,lo),B=point(r,t,lo),C=point(r,t,hi),D=point(l,s,hi);
      const E=point(l,s-h,lo),F=point(r,t-h,lo),G=point(r,t-h,hi),H=point(l,s-h,hi);
      const k=(s-t)/(r-l),a=1/Math.hypot(k,1),up=[k*dx*a,a,k*dz*a];
      const surface=(A,B,C,D,N)=>quad('plasterClean',A,B,C,D,N,color);
      surface(A,D,C,B,up);surface(E,F,G,H,up.map(v=>-v));
      surface(H,G,C,D,n);surface(F,E,A,B,neg);
      surface(E,H,D,A,[-dx,0,-dz]);surface(G,F,B,C,[dx,0,dz]);
    };
    const flight=(l,r,s,t,front,back)=>{
      slope(l,r,s,t,(front+back)/2,back-front,.125,deck);
      for(const d of [front,back]){
        for(const y of [.72,.97])slope(l,r,s+y,t+y,d,.048,.048,steel);
        const count=Math.ceil((r-l)/1.44);
        for(let i=0;i<=count;i++){
          const u=l+(r-l)*i/count,level=s+(t-s)*i/count;
          bar('plasterClean',u-.027,u+.027,i%2?level-.1:-.12,level+.95,d,.055,steel);
        }
      }
    };
    flight(16.49,18.24,1.38,1.38,.39,1.94);
    flight(18.24,25.69,1.38,.74,.39,1.94);
    flight(18.18,25.69,.09,.74,2.12,3.55);
    bar('plasterClean',25.69,27.19,.615,.74,1.97,3.16,deck);
    for(const d of [.39,3.55])for(const y of [1.46,1.71])
      bar('plasterClean',25.69,27.19,y-.048,y,d,.048,steel);
    for(const y of [1.46,1.71])bar('plasterClean',27.16,27.22,y-.048,y,1.97,3.16,steel);
    for(const d of [.39,1.97,3.55])bar('plasterClean',27.16,27.22,-.12,1.7,d,.055,steel);
    const block=(l,r,front,back)=>collision?.addPolygon([[l,front],[l,back],[r,back],[r,front]]
      .map(([u,d])=>[x+u*dx-d*dz,z+u*dz+d*dx]));
    block(16.49,27.22,.36,1.97);
    block(18.15,27.22,1.97,3.58);
    // Masts on either side of the entrance, sampled to 7.5 and 7.9 m.
    for(const [u,h] of [[8.09,7.54],[20.79,7.91]]){
      bar('plasterClean',u-.057,u+.057,-.22,h,3.54,.114,steel);
      block(u-.065,u+.065,3.475,3.605);
    }
  }
  if(key==='2577_28'){
    // U follows the cadastral edge. The additional low volume ends
    // at V=3.31 m, not at the drip edge (3.66). The surface is dark
    // and continuous above the lighter plinth. Its use is unknown.
    // Fitted tops in pass 45 are 2.36 near the wall and 2.04 at
    // the outer edge. The fascia thickness and finish are estimates.
    const d=3.31,e=3.66,r=len-.008,top=v=>2.39-.35*v/e;
    const dark=tone('474346'),plinth=tone('9b948b'),cap=tone('936a63');
    const left=[-dx,0,-dz],right=[dx,0,dz],slope=.35/e;
    const up=[-dz*slope,1,dx*slope].map(a=>a/Math.hypot(1,slope));
    for(const [lo,hi,tint] of [[-1.6,.96,plinth],[.96,top(d)-.08,dark]]){
      const rear=lo>0?top(0)-.08:hi;
      face('plasterClean',0,r,lo,hi,d,tint);
      quad('plasterClean',point(0,lo,0),point(0,lo,d),point(0,hi,d),point(0,rear,0),left,tint);
      quad('plasterClean',point(r,lo,d),point(r,lo,0),point(r,rear,0),point(r,hi,d),right,tint);
    }
    const l=-.15;
    for(const h of [0,.08]){
      const corners=[point(l,top(0)-h,0),point(l,top(e)-h,e),point(r,top(e)-h,e),point(r,top(0)-h,0)];
      if(h)quad('roofSoffit',...corners.reverse(),up.map(x=>-x));
      else quad('plasterClean',...corners,up,cap);
    }
    face('plasterClean',l,r,top(e)-.08,top(e),e,cap);
    for(const u of [l,r]){
      const corners=[point(u,top(0)-.08,0),point(u,top(e)-.08,e),point(u,top(e),e),point(u,top(0),0)];
      if(u===l)quad('plasterClean',...corners,left,cap);
      else quad('plasterClean',...corners.reverse(),right,cap);
    }
    collision?.addPolygon([[0,0],[0,d],[r,d],[r,0]].map(([u,v])=>[x+dx*u-dz*v,z+dz*u+dx*v]));
  }
  if(key==='2577_22'){
    // U measured along p21->p24. At V 2.85 the pavement gives way
    // to six rising returns and a landing. The roof of the porch
    // extends only to V 1.53. The board above is visible, lettering
    // illegible. Leave the field plain. The step count is estimated.
    const stone=tone('a9a09a'),pale=tone('edece7'),paint=tone('837066');
    const toe=ground(2.08),rise=(.87-toe)/6;
    for(let i=0;i<6;i++)bar('plasterClean',.04,4.12,-.94,toe+rise*(i+1),2.74-i*.34,.34,stone);
    bar('plasterClean',.04,4.12,-.94,.87,.19,1.36,stone);
    bar('plasterClean',-.08,4.24,3.01,3.2,.72,1.63,pale);
    bar('anthraciteMetal',-.1,4.26,3.19,3.24,.72,1.66);
    bar('plasterClean',.68,3.48,3.24,4.35,1.04,.105,paint);
    bar('plasterClean',.74,3.42,3.29,4.29,1.11,.04,pale);
    // Red shield in the recessed panel between the two stair windows.
    bar('plasterClean',.31,3.85,5.18,7.17,.012,.046,tone('d2c1b6'));
    const red=tone('ae3342');
    face('plasterClean',1.73,2.43,5.97,6.49,.051,red);
    builder.addTri('plasterClean',point(1.73,5.97,.051),point(2.08,5.73,.051),
      point(2.43,5.97,.051),[0,0],[.5,1],[1,0],n,red);
  }
  if(key==='2596_21'){
    // Projected lintel at Y 2.57–2.89, carried by a post at each end.
    // The street points put the front edge 1.08 m beyond the plaster.
    const warm=tone('d8caba');
    for(const mid of [19.55,21.21]){
      bar('plasterClean',mid-.105,mid+.105,-.86,2.59,.91,.26,warm);
      collision?.addPolygon([[-.105,.78],[-.105,1.04],[.105,1.04],[.105,.78]].map(
        ([u,d])=>[x+(mid+u)*dx-d*dz,z+(mid+u)*dz+d*dx]));
    }
    bar('plasterClean',19.29,21.53,2.59,2.86,.52,1.12,warm);
    bar('anthraciteMetal',19.27,21.55,2.86,2.91,.54,1.11);
  }
  if(key==='1725_3'){
    // Two small individual hoods, with different measured depths.
    for(const [l,r,d] of [[7.35,8.35,.72],[12.98,14.42,1.06]]){
      bar('plasterClean',l,r,2.69,2.78,d/2,d,tone('c6c6ba'));
      bar('anthraciteMetal',l-.03,r+.03,2.78,2.84,d/2,d+.05);
    }
  }
  if(plan.canopy){
    const [l,r,t,d]=plan.canopy;
    bar('plasterClean',l,Math.min(len,r),t-.12,t,d/2,d,tone('ece6d4'));
    bar('anthraciteMetal',l,Math.min(len,r),t,t+.059,d/2,d+.02);
  }
  if(!plan.omitFascia)face('anthraciteMetal',0,len,finishTop-.087,finishTop,.02);
  return true;
}
