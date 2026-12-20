// Measured gables 2202_1, 2381_22, 4711_1 and 4605_16. Centres are 16 cm forward of
// the registered wall to hold AdStudio's 15 cm deep wall housing.
// Heights over the local DEM. The archived signs are replaceable in AdStudio.
// Separate IDs keep the upper and lower Jánošíkova proofs independent.
const sites=[
  ['rs_2202_1_upper','Jánošíkova 1531 · horný štítový panel',-559.12262,-.25690,-.885731,5.78,5.33,7.543,'#e1e3e7'],
  ['rs_2202_1_lower','Jánošíkova 1531 · dolný štítový panel',-559.12262,-.25690,-.885731,5.78,1.66,3.573,'#344861'],
  ['rs_2381_22','Malohontská 1546 · zvislý štítový panel',-272.07204,148.06462,.691921,5.93,11.06,7.101,'#e2dfd9'],
  // 4711_1 shows a TOPAS panel over a lighter painted rectangle.
  // The archival lettering is not a current paid campaign.
  ['rs_4711_1','Gorkého 307 · horný štítový panel',98.82494,-365.92156,-2.258468,7.57,1.90,7.817,'#e6e5e3'],
  // 4605_16, pale field at u 2.98–8.37, y 4.40–10.41, blue lettering at the top.
  ['rs_4605_16','K. Mikszátha 294 · štítový panel',-315.786807,-478.447552,1.018578,5.39,6.01,7.361466,'#ebe6eb']
];
export const estateBoards67=sites.map(([id,label,x,z,rotY,w,h,yOff,bg])=>({
  id,label,x,z,rotY,w,h,yOff,bg,fg:'#192632',viewX:x+21*Math.sin(rotY),viewZ:z+21*Math.cos(rotY),
  builtin:true,enabled:true,gable:true,mode:'text',title:'',subtitle:'',imageData:'',url:'',glow:false
}));
