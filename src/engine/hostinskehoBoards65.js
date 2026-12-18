// Lidl, P. Hostinského 6098/1. The two 5.2 × 2.46 m frames on side 2
// were visible on both runs. Their campaigns changed. Use the background
// colours of pass 20 until an administrator assigns artwork to each.
const sites=[
  ['rs_3208_2_1','Lidl · P. Hostinského 1 · pri vchode',4.29413,360.21444,2.475,'#943946'],
  ['rs_3208_2_2','Lidl · P. Hostinského 1 · pri okne',10.36306,363.66240,2.482,'#263f75']
];
export const hostinskehoBoards65=sites.map(([id,label,x,z,yOff,bg])=>({
  id,label,x,z,yOff,bg,rotY:-.516659,w:4.96,h:2.22,fg:'#ffffff',
  viewX:x-8.89,viewZ:z+15.65,builtin:true,enabled:true,gable:true,
  mode:'text',title:'',subtitle:'',imageData:'',url:'',glow:false
}));
