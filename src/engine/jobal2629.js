// 1776946579.624542, 1776946582.822551 and 1776946584.221680.
// This is paint on the wall over #2634, not a light box. The two
// lowest rows and the contacts disappear behind the roof in all views.
const title='JOBAL-STAV',subtitle='stavebné práce · komplexná obnova bytových domov · úpravy interiérov';
export const jobal2629={id:'rs_2629_16',label:'Školská 10 · JOBAL-STAV',
  x:317.8099204,z:410.5825069,rotY:Math.atan2(-6.2,-4.6),w:3.7,h:4.6,
  yOff:8.919893,viewX:308.91,viewZ:395.4,bg:'#d8d8ba',fg:'#182e64',title,subtitle};

// Keep the original stucco visible between the letters. An edited
// campaign or an uploaded image replaces this lettering as a whole.
export function jobalPaint(s){
  if(s.id!==jobal2629.id||s.title!==title||s.subtitle!==subtitle||s.bg!==jobal2629.bg)return;
  const canvas=document.createElement('canvas');
  canvas.width=740;canvas.height=920;
  const ctx=canvas.getContext('2d');
  const salmon='#e69b89';
  function path(points,color,width=0){
    ctx.beginPath();
    for(const [x,y] of points)ctx.lineTo(x,y);
    if(width){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();}
    else{ctx.fillStyle=color;ctx.fill();}
  }
  function words(text,x,y,w,font,color){
    ctx.font=font;
    ctx.fillStyle=color;
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(w/ctx.measureText(text).width,1);
    ctx.fillText(text,0,0);
    ctx.restore();
  }
  path([[16,143],[280,10],[552,143]],salmon,10);
  path([[56,150],[56,401],[492,401],[492,267]],s.fg,17);
  path([[77,285],[472,285],[472,381]],salmon);
  path([[77,285],[77,381],[472,381]],s.fg);
  const logo='900 96px Georgia, serif';
  words('JOBAL',88,238,325,logo,s.fg);
  path([[413,228],[449,206]],s.fg,13);
  words('STAV',455,238,260,logo,s.fg);
  for(const [i,line] of ['stavebné práce','komplexná obnova','bytových domov','úpravy interiérov'].entries()){
    const y=476+67*i;
    if(i!==2){ctx.fillStyle=salmon;ctx.beginPath();ctx.arc(23,y-17,9,0,Math.PI*2);ctx.fill();}
    words(line,49,y,[460,585,510,550][i],'bold 55px Georgia, serif','#221f1c');
  }
  return canvas;
}
