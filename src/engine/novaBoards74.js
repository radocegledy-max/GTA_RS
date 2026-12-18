// Nová · súp. č. 5159, wall 2. Rectified 1776946217.050203 and run 15.
// Three distinct physical fields share a narrow edge. Preserve legible
// names as editable text. The orange panel has no reliable transcription.
const fields=[
  ['rs_3158_2_1','ľavá',429.308634,548.028466,2.664143,4.94,1.30,'#f1f0eb','#277337','KORUNA MARKET','PREDAJ A SERVIS ZÁHRADNEJ TECHNIKY'],
  ['rs_3158_2_2','pravá horná',431.634984,544.786831,2.869151,2.93,.625,'#b96037','#fff0e2',''],
  ['rs_3158_2_3','pravá dolná',431.634984,544.786831,2.199151,2.93,.625,'#f2f1e8','#693239','ROSMONT']
];
export const novaBoards74=fields.map(([id,name,x,z,yOff,w,h,bg,fg,title,subtitle=''])=>({
  id,label:'Nová · súp. č. 5159 · '+name,x,z,yOff,w,h,bg,fg,title,
  viewX:x+8.124,viewZ:z+5.830,rotY:.948324622,builtin:true,enabled:true,gable:true,
  mode:'text',subtitle,imageData:'',url:'',glow:false
}));
export const novaMounted74=id=>novaBoards74.some(q=>q.id===id);
