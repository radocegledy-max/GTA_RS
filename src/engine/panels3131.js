// XGRIDS 1776946919.013311 and 1778490877.517749. The second SFOS
// panel is a grid of tiny logos. Leave the insert empty unless the
// operator provides legible artwork for it.
const yellow='#e5a528',fg='#171418';
export const panels3131=[
  {id:'rs_3131_2',label:'ATHENA',title:'ATHENA',subtitle:'FITNESS & GYM',
    bg:'#222331',fg:'#e9e9ee',w:3.06,h:.9,
    x:160.64603,z:389.41076,yOff:5.55270,rotY:-2.09125,viewX:153.70530,viewZ:385.43254},
  {id:'rs_3131_4_0',label:'SFOS · ľavý panel',title:'SFOS',subtitle:'',bg:yellow,fg,
    x:176.66320,z:406.18370,yOff:5.13190,rotY:-2.09299,viewX:169.72936,viewZ:402.19347},
  {id:'rs_3131_4_1',label:'SFOS · značky',title:'',subtitle:'',bg:'#d9d9db',fg,
    x:175.17185,z:408.77522,yOff:5.24141,rotY:-2.09299,viewX:168.23801,viewZ:404.78499},
  {id:'rs_3131_4_2',label:'SFOS · vstup',title:'ELEKTROINŠTALAČNÝ',subtitle:'MATERIÁL',bg:yellow,fg,
    x:173.71542,z:411.30607,yOff:5.27075,rotY:-2.09299,viewX:166.78158,viewZ:407.31585},
  {id:'rs_3131_4_3',label:'SFOS · pravý panel',title:'SFOS',subtitle:'ELEKTRO',bg:yellow,fg,
    x:172.25898,z:413.83692,yOff:5.26845,rotY:-2.09299,viewX:165.32515,viewZ:409.84670},
].map(s=>({w:2.13,h:.60,...s}));
export function panel3131(s){
  const original=panels3131.find(q=>q.id===s.id);
  if(!original||s.title!==original.title||s.subtitle!==original.subtitle||!s.title)return;
  const canvas=document.createElement('canvas');
  canvas.width=852;canvas.height=240;
  const c=canvas.getContext('2d');
  c.fillStyle=s.bg;c.fillRect(0,0,852,240);c.fillStyle=s.fg;c.textAlign='center';
  function text(words,size,y,x=426){
    c.font='900 '+size+'px Arial, sans-serif';
    c.fillText(words,x,y);
  }
  if(s.title==='ATHENA'){
    text('A',177,182,147);text(s.title,114,129,527);text(s.subtitle,52,198,527);
  }else if(s.title==='SFOS'){
    text(s.title,130,s.subtitle?146:164);
    if(s.subtitle)text(s.subtitle,42,193,538);
    c.strokeStyle=s.fg;c.lineWidth=7;c.strokeRect(206,22,440,188);
  }else{
    text(s.title,68,106);text(s.subtitle,68,183);
  }
  return canvas;
}
