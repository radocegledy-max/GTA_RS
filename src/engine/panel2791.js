// SFOS panel on the street face, 1778490998.542449 / 1778490999.641766.
// Only the legible fields and direction are repeated. The other end has
// a blank white frame in 1778490826.149708, facing the car park.
const title='ELEKTROINŠTALAČNÝ MATERIÁL';
const subtitle='VEĽKOOBCHOD · VÝROBA ROZVÁDZAČOV · SFOS';
export const panels2791=[
  {id:'rs_2791_0',label:'SFOS · smerovka',x:147.894232,z:392.543313,
    yOff:1.508107,rotY:-2.06721908,w:4.29,h:1.39,viewX:139.98,viewZ:388.26,
    bg:'#f5ad18',fg:'#161218',title,subtitle},
  {id:'rs_2791_1',label:'SFOS · bočný rám',x:148.432136,z:396.097591,
    yOff:1.628681,rotY:-.5404195,w:3.12,h:1.32,viewX:143.8,viewZ:403.81,
    bg:'#ece9e2',fg:'#161218',title:'',subtitle:''}
];
export function sfosPanel(s){
  if(s.id!=='rs_2791_0'||s.title!==title||s.subtitle!==subtitle)return;
  const canvas=document.createElement('canvas');
  canvas.width=900;canvas.height=292;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle=s.bg;
  ctx.fillRect(0,0,900,292);
  ctx.fillStyle=s.fg;
  function text(words,x,y,size){
    ctx.font='900 '+size+'px Arial, sans-serif';
    ctx.fillText(words,x,y);
  }
  text('ELEKTROINŠTALAČNÝ',36,70,42);
  text('MATERIÁL',36,118,42);
  text('VEĽKOOBCHOD',36,153,25);
  text('VÝROBA ROZVÁDZAČOV',36,187,25);
  text('SFOS',42,249,41);
  ctx.lineWidth=4;
  ctx.strokeStyle=s.fg;
  ctx.strokeRect(35,207,132,54);
  text('↑',512,131,144);
  text('30 m',526,175,29);
  ctx.fillStyle='#cccac2';
  ctx.fillRect(681,34,114,186);
  ctx.fillStyle=s.fg;
  ctx.fillRect(722,118,12,17);
  text('www.sfos.sk',683,264,28);
  return canvas;
}
