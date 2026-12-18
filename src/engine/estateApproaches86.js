// P. Dobšinského 1544 and 1093. SRF1 cuts at 2356_0 and 2363_0.
// A door is on the right of each broad canopy. The loggias are inside
// the plaster line. The unobserved bays at the back repeat the grid of
// the clear part of 2356_6. No evidence for a second pair of entrances.
const mint=[.541,.734,.645],blush=[.79,.511,.465],steel=[.233,.294,.404];
const ivory=[.825,.814,.755],warm=[.821,.736,.589];
const rear=b=>b.i===2356?6:2;

export function prepareDobsinskeho86(b,series){
  if(!(b.i===2356&&b.p?.length===8||b.i===2363&&b.p?.length===7))return;
  const first=b.i===2356,edges=series.edges;
  for(const i of [0,rear(b)]){
    const ref=edges[i];
    const cellar=ref.windows.flatMap(([x],j)=>j%5===2?[]:[x-.72,x+.72]);
    edges[i]={...ref,cellar};
  }
  if(first&&edges[7])edges[7]={...edges[7],cellar:[]};
  const x=first?10.64:10.61;
  series.entrances=[x,x+18].map(x=>({edge:0,x,confirmed:true}));
  series.serviceBand=first?[2.91,3.38]:[2.72,3.19];
  series.dobs86=true;
}
export function openings86(b,i,source){
  if(i!==0&&i!==rear(b))return source.filter(c=>!c.cellar);
  const first=b.i===2356,bays=[];
  for(const c of source){
    const x=(c.l+c.r)/2;
    if(c.cellar){
      const inferred=i===0?(first?x>22&&x<26:x<4||x>29&&x<33):!first||x<32;
      bays.push({...c,l:x-.309,r:x+.309,skol60:true,panes:1,
        source:inferred?'repeat':'survey',inferred});
    }else if(i!==0&&c.axis%5===2){
      if(!c.row)continue;
      const y=b.series.sill+1.47+(c.row-1)*b.series.pitch;
      const inferred=!first||x<18||c.row>2;
      bays.push({...c,l:x-.55,r:x+.55,b:y,t:y+1.04,landing86:true,
        skol60:true,panes:1,source:inferred?'repeat':'survey',inferred});
    }else if(c.balcony){
      const enclosed=first?c.row===0&&c.axis===9:c.row===1&&c.axis===0;
      const pale=first||c.axis===0||enclosed;
      const back=first?(c.row?mint:blush):warm;
      bays.push({...c,enclosed86:enclosed,paint86:back,panel86:pale?ivory:steel});
    }else bays.push({...c,skol60:true,panes:3});
  }
  return bays;
}

// The SRF1 toe-to-platform sections measure 16 and 32 cm. Tie those
// differences to the local DEM instead of using absolute scan heights.
export function step86(b,u,ground,box,trim,frame,iron,grid){
  const first=b.i===2356;
  const [a,t]=b.p[0],[r,s]=b.p[1],L=Math.hypot(r-a,s-t);
  const tx=(r-a)/L,tz=(s-t)/L,mid=u-(first?1.01:.98);
  const at=(x,d)=>[a+tx*(mid+x)-tz*d,t+tz*(mid+x)+tx*d];
  const count=first?1:2,depth=first?1.79:1.55,half=1.84;
  const base=ground(...at(0,depth))+.16*count;
  const bottom=Math.min(base-.16*count,ground(...at(0,0)),
    ground(...at(-half,depth)),ground(...at(half,depth)))-.15;
  for(let k=0;k<count;k++){
    const end=depth-(count-k-1)*.52,start=k?end-.52:-.031;
    const top=base-.16*k;
    box(trim,mid,(bottom+top)/2,(start+end)/2,half*2,top-bottom,end-start);
    box(frame,mid,top-.026,end+.006,half*2,.03,.013);
  }
  grid.addPolygon([at(-half,-.01),at(-half,depth+.013),at(half,depth+.013),at(half,-.01)]);
  box(trim,mid,base+2.495,.612,4.16,.144,1.31);
  box(frame,mid,base+2.588,.62,4.22,.056,1.35);
  box(iron,mid,base+2.495,1.27,4.16,.071,.036);
  for(const x of [u-.494,u+.494])box(trim,x,base+1.09,.127,.056,2.18,.027);
  for(const y of [.041,.843,2.14])box(trim,u,base+y,.126,1.04,.068,.025);
  box(trim,u,base+.443,.109,.956,.747,.019);
  return base;
}
