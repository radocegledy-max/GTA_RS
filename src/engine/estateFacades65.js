// Malohontská 1532/11–31. Reuse the 3.60 m axes, entry positions and
// sloping red canopies from estateEntrances. In 2230_2 the landing lights
// are half a storey below ordinary windows. Three separate narrow cellar
// lights per dwelling bay can be counted on 2232_7, _11 and _15.
// The higher duplicate SRF1 pass must not generate extra storeys.
const grey=[.527,.547,.603],blue=[.302,.355,.417],mid=[.415,.439,.505];
const pale=[.641,.634,.63],rose=[.552,.137,.216],plinth=[.209,.226,.275];

function endWall(id,L,H,stripe){
  // Separate end designs. The camera crop only includes part of the top.
  const band=(l,r,b,t,c)=>stripe(l*L,r*L,b,t,c);
  if(id===2230){
    // Registered photo 2230_3. The vertical rose bar is on the right.
    band(0,1,0,3.55,blue);
    band(.12,.33,5,H,grey);
    band(0,.22,5,6.45,blue);
    band(.42,.62,6.45,H,blue);
    band(.62,.72,6.45,12.33,rose);
    return mid;
  }
  // Opposite end, 2229_9. L-shaped marking in the coloured point section.
  band(0,1,0,3.14,mid);
  band(.30,.40,4.14,10.96,rose);
  band(.40,.50,4.14,5.69,rose);
  band(.40,.60,5.69,10.96,grey);
  band(.80,1,4.14,5.69,mid);
  return pale;
}

export function malohontska65(b,i,source,L,H,stripe){
  if(b.c!=='cinziak'||b.i<2229||b.i>2233||H<18.4)return;
  if(!source.length){
    if((b.i===2230&&i===3)||(b.i===2229&&i===9)){
      return {paint:endWall(b.i,L,H,stripe),bays:source};
    }
    // Preserve the two blind returns on 2233. No reliable view behind them.
    return;
  }
  const ref=b.series?.edges?.[i];
  if(!ref?.entryAxes||!ref.windows||source.some(c=>c.row<0||c.row>5||c.balcony))return;
  const n=ref.windows.length;
  const paired=n===10?[0,4,8]:n===4?[1]:n===2?[0]:[];
  const x=j=>ref.windows[j][0];
  const sill=2.03,pitch=2.8,head=1.49;
  // Upper rows repeat at the same pitch where hidden by trees/cropping.
  const bays=source.map(c=>{
    const landing=ref.entryAxes.includes(c.axis);
    const y=sill+pitch*c.row-(landing?1.14:0);
    return {...c,b:y,t:y+(landing?.97:head),panes:landing?2:3,skol60:true};
  });
  stripe(0,L,0,1.10,plinth);
  stripe(0,L,1.10,3.67,blue);
  stripe(0,L,3.67,6.43,mid);
  // Between each paired third and fourth row the two short accents flank
  // a darker vertical band. Their placement on 2233_19 is inferred from
  // the other three four-axis panels and the displaced pass only.
  const low=sill+pitch*2+head,top=sill+pitch*3;
  for(const a of paired){
    const u=(x(a)+x(a+1))*.5;
    stripe(u-1.11,u+1.11,3.67,H,blue);
    for(const j of [a,a+1])stripe(x(j)-.58,x(j)+.58,low,top,rose);
  }
  for(const j of ref.entryAxes)stripe(x(j)-1.36,x(j)+1.36,0,H,mid);
  for(const c of source){
    if(c.row!==0||ref.entryAxes.includes(c.axis))continue;
    for(const dx of [-.89,0,.89]){
      const u=(c.l+c.r)*.5+dx;
      bays.push({l:u-.255,r:u+.255,b:.48,t:.91,row:-1,axis:-bays.length-1,
        source:'survey',kind:'window',cellar:true,balcony:false,deck:0,skol60:true,panes:1});
    }
  }
  return {paint:grey,bays};
}
