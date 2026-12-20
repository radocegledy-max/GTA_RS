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
// from the window films on 2802_11. No wording is resolved.
export const millBoards=[
  {id:'rs_2802_3_1',label:'Mlynská · zvislý pútač',x:111.596322,z:358.350699,
    yOff:1.992106,w:1,h:1.92,bg:'#bd9e37',viewX:117.03,viewZ:348.79},
  {id:'rs_2802_3_2',label:'Mlynská · zapustená tabuľa',x:108.850716,z:357.049478,
    yOff:1.671609,w:2.43,h:1.45,bg:'#d3d5d9',viewX:114.28,viewZ:347.49}
].map(s=>({...s,rotY:2.624898,fg:'#34373c',builtin:true,enabled:true,gable:true,
  mode:'text',title:'',subtitle:'',imageData:'',url:'',glow:false}));

// 1778490768.885340 and 1778490765.787268. Use only the legible
// fragments. Do not infer the opening words or invent a company name.
export const utilityBanner={
  id:'rs_2801_0',label:'Mlynská · súp. č. 2425',x:103.565871,z:423.918805,
  yOff:2.342216,rotY:2.670952,w:5.86,h:1.47,viewX:100.6,viewZ:414.8,
  bg:'#e5e4e6',fg:'#403341',builtin:true,enabled:true,gable:true,mode:'text',
  title:'ELEKTRICKÉ ROZVÁDZAČE',subtitle:'ZA NAJNIŽŠIE CENY',imageData:'',url:'',glow:false
};
