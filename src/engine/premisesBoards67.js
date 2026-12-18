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
