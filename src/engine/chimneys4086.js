// Two chimneys through the lower eastern wing. Positions and 35 m tips
// from © OpenStreetMap contributors, nodes 12460435334 and 12460448624.
// GKÚ Bratislava and NLC, all three aerial cycles. 50 m square at
// (-1104,-532), 570 px HRES. Rim diameter about 46 px. The visible shaft
// taper and tones are approximate. No ground or wall openings added.
const axes=[[-1103.4116,-537.27485],[-1104.09918,-524.96286]];
const corners={0:[-1113.7,-541.2],1:[-1113.8,-539.5],24:[-1093.3,-513.7],25:[-1092.3,-540.4]};
export function chimneys4086(b,builder,base){
  if(b.i!==4086||b.c!=='industrial'||!b.shop52||b.p.length!==26||
    Object.entries(corners).some(([i,[x,z]])=>b.p[i][0]!==x||b.p[i][1]!==z))return;
  const roof=base+17.42,tip=base+35;
  const shell=[.58,.41,.30],rim=[.85,.82,.77],flue=[.042,.033,.028];
  builder.antennaPass?.(true);
  for(const [x,z] of axes){
    const point=(a,y,r)=>[x+r*Math.cos(a),y,z+r*Math.sin(a)];
    for(let i=0;i<32;i++){
      const a=i*Math.PI/16,c=(i+1)*Math.PI/16;
      const xz=[Math.cos((a+c)/2),0,Math.sin((a+c)/2)];
      const side=(y0,y1,r0,r1,colour,normal=xz)=>{
        const u=.125*i,v=(y1-y0||r1-r0)/3.2;
        builder.addQuad('plasterClean',point(a,y0,r0),point(c,y0,r0),
          point(c,y1,r1),point(a,y1,r1),[u,0],[u+.125,0],[u+.125,v],[u,v],normal,colour,true);
      };
      side(roof,tip-.22,2.38,2.03,shell);
      side(tip-.22,tip,2.03,2.03,rim);
      side(tip,tip,2.03,1.71,rim,[0,1,0]);
      side(roof,tip,1.71,1.71,flue,xz.map(v=>-v));
    }
  }
  builder.antennaPass?.(false);
}
