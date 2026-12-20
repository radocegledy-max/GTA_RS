// Passes 41 and 42, 2357_9. Three adjacent fields remain individually
// editable. Colour only, no legible campaign text in the source.
const sites=[
  [-387.10815,468.54919,1.44878,'#acb8b4'],
  [-384.97576,469.77578,1.47752,'#492e32'],
  [-382.81737,471.01733,1.50812,'#e1dbcd']
];
export const premisesBoards67=sites.map(([x,z,yOff,bg],n)=>({
  id:'rs_2357_9_'+(n+1),label:'Prevádzka súp. č. 1943 · plagát '+(n+1),x,z,yOff,bg,
  rotY:-.522001,w:2.20,h:1.75,fg:'#ffffff',viewX:x-5.48,viewZ:z+9.54,
  builtin:true,enabled:true,gable:true,mode:'text',title:'',subtitle:'',imageData:'',url:'',glow:false
}));

// 2362_0. Only the outline and colour bands are resolved by SRF1.
export const board1949={
  id:'rs_2362_0',label:'P. Dobšinského · súp. č. 1949',x:-408.58470,z:454.36359,
  yOff:5.86776,rotY:1.028217,w:4.26,h:1.75,viewX:-397,viewZ:461,bg:'#a3a6bc',fg:'#ffffff',
  builtin:true,enabled:true,gable:true,mode:'text',title:'',subtitle:'',imageData:'',url:'',glow:false
};

// The dark field with yellow lettering in 2570_3 is separate from the
// utility cabinet. The wording is too small to transcribe. Leave it empty.
export const bartokBoard={
  id:'rs_2570_3',label:'B. Bartóka 1056/40 · štít',x:9.824282,z:198.249982,
  yOff:3.121439,rotY:1.531601,w:1.44,h:.84,viewX:21.22,viewZ:203.96,bg:'#514135',fg:'#e2cc50',
  builtin:true,enabled:true,gable:true,mode:'text',title:'',subtitle:'',imageData:'',url:'',glow:false
};

// Mlynská, service wing. The measured fields on edge 3 are distinct
// from the window films on 2802_11. Photo 1778490669.047472 confirms
// CAFE. Omit the uncertain word before it and the fine print.
export const millBoards=[
  {id:'rs_2802_3_1',label:'Mlynská · zvislý pútač',x:111.596322,z:358.350699,
    yOff:1.992106,w:1,h:1.92,bg:'#bd9e37',viewX:117.03,viewZ:348.79},
  {id:'rs_2802_3_2',label:'Mlynská · zapustená tabuľa',x:108.850716,z:357.049478,
    yOff:1.671609,w:2.43,h:1.45,bg:'#d3d5d9',viewX:114.28,viewZ:347.49}
].map(s=>({...s,rotY:2.624898,fg:'#34373c',builtin:true,enabled:true,gable:true,
  mode:'text',title:s.id==='rs_2802_3_2'?'CAFE':'',subtitle:'',imageData:'',url:'',glow:false}));

// 1778490768.885340 and 1778490765.787268. Use only the legible
// fragments. Do not infer the opening words or invent a company name.
export const utilityBanner={
  id:'rs_2801_0',label:'Mlynská · súp. č. 2425',x:103.565871,z:423.918805,
  yOff:2.342216,rotY:2.670952,w:5.86,h:1.47,viewX:100.6,viewZ:414.8,
  bg:'#e5e4e6',fg:'#403341',builtin:true,enabled:true,gable:true,mode:'text',
  title:'ELEKTRICKÉ ROZVÁDZAČE',subtitle:'ZA NAJNIŽŠIE CENY',imageData:'',url:'',glow:false
};

// Panoramas 1778490738.504241, 1778490741.702258 and 1778490745.300016.
// Three identical pharmacy films flank a clear narrow window and a list
// of services. The fine print is unresolved. The canopy has a separate
// yellow nameplate. Only CENTRUM can be read with confidence there.
export const millFilms=[
  [1.38,110.324802,390.711054,1.45603],
  [6.79,112.982784,385.998999,1.43525],
  [9.94,114.520610,383.249819,1.427564],
  [13.07,116.078999,380.535312,1.422951]
].map(([u,x,z,yOff],j)=>({
  id:'rs_2802_11_'+(j+1),label:'Mlynská · výklad '+(j+1),x,z,yOff,
  title:u===9.94?'Výdajňa zdravotníckych pomôcok TAJAMED':'TAJAMED.SK',subtitle:'',
  viewX:x+8.6962,viewZ:z+4.9372,rotY:1.054434,w:2.156,h:1.24,
  bg:'#d9d9db',fg:'#1b1c2a',builtin:true,enabled:true,gable:true,
  mode:'text',imageData:'',url:'',glow:false
}));
export const millFascia={
  id:'rs_2802_3_3',label:'Mlynská · strieška',x:113.869852,z:356.818875,
  yOff:3.271988,rotY:2.624898,w:2.08,h:.6,viewX:118.81,viewZ:348.12,
  bg:'#efbb25',fg:'#2b241d',builtin:true,enabled:true,gable:true,
  mode:'text',title:'CENTRUM',subtitle:'',imageData:'',url:'',glow:false
};

// Ink over frosted glass. Only draw the original layout when the
// default text remains intact. Dropped graphics take precedence.
export function millFilmCanvas(slot){
  const film=millFilms.find(q=>q.id===slot.id);
  if(!film||slot.title!==film.title||slot.subtitle)return null;
  const cv=document.createElement('canvas');cv.width=700;cv.height=400;
  const ctx=cv.getContext('2d');
  if(!ctx?.bezierCurveTo)return null;
  ctx.fillStyle=slot.bg;ctx.fillRect(0,0,700,400);
  ctx.fillStyle=slot.fg;
  if(slot.id==='rs_2802_11_3'){
    ctx.font='bold 31px sans-serif';ctx.fillText(slot.title,24,66,652);
  }else{
    ctx.font='bold 76px sans-serif';ctx.fillText(slot.title,224,208,452);
    ctx.strokeStyle='#8c2436';ctx.lineWidth=7;ctx.lineJoin='round';
    ctx.beginPath();ctx.moveTo(20,176);ctx.lineTo(50,176);ctx.lineTo(60,139);
    ctx.lineTo(65,207);ctx.lineTo(76,176);ctx.lineTo(96,176);
    ctx.bezierCurveTo(89,136,127,116,151,151);
    ctx.bezierCurveTo(187,112,248,172,151,220);
    ctx.bezierCurveTo(129,206,102,187,96,176);ctx.stroke();
  }
  return cv;
}

// 2794_0. Both passes show the same panel over axes 2 and 3. The second
// pass also repeats the road 4.8 m higher. Keep one editable surface.
export const millBanner2171={
  id:'rs_2794_0',label:'Mlynská · súp. č. 2171',x:-.189412,z:386.997325,
  yOff:8.103255,rotY:-2.084623,w:8,h:2.56,viewX:-15.86507,viewZ:378.15008,
  bg:'#68768b',fg:'#ffffff',builtin:true,enabled:true,gable:true,mode:'text',
  title:'',subtitle:'',imageData:'',url:'',glow:false
};
