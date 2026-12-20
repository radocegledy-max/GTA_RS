// P. Dobšinského 1095. The coloured SRF1 returns at 4.7, 7.6, 10.6,
// 13.4, 16.3, 19.2, 22.0 and 24.9 m include a vertically displaced
// pass. The BU roof datum and lower pavement anchor the regular rows.
// The two gables use isolated lights at different levels.
const chalk=[.795,.794,.769],lead=[.368,.395,.436];
function dobGables(i,cells,L,stripe,info){
  stripe(0,L,0,.94,[.626,.623,.612]);
  const bays=[];
  if(i===4){
    // Isolated recesses on the gable, not five complete columns.
    // 2377_4 shows the lower three. The two higher openings are
    // supported by matching depth bands at x=10.4 m and x=5 m.
    for(const [axis,x,w,rows] of [[0,5,1.03,[1,7]],[1,7.53,1.86,[4]],[2,10.43,1.04,[2,6]]]){
      for(const row of rows){
        const y=info.sill+row*info.pitch;
        bays.push({axis,row,kind:'window',source:'survey',l:x-w/2,r:x+w/2,b:y,t:y+1.46,
          skol60:true,panes:axis===1?2:1,balcony:false,deck:0});
      }
    }
  }else{
    // Two squat plinth windows below the first full row on 2377_0.
    // The returns at u ~31.3 and 34.8 (opposite edge) are ~20 cm
    // behind the render. The photo does not cover the rest of the base.
    if(i===0&&info.sill>3)for(const x of [2.81,6.42]){
      bays.push({axis:-1,row:-1,kind:'window',source:'survey',l:x-1,r:x+1,b:1.10,t:1.78,
        cellar:true,skol60:true,panes:2,balcony:false,deck:0});
    }
    // On the other gable 2377_2, two small lights sit to the left
    // of two independent balcony doors. No repeat up the blank wall.
    for(const c of cells){
      if(i===2&&!c.balcony&&!(c.axis===0&&(c.row===2||c.row===6)))continue;
      if(c.balcony)bays.push({...c,skol60:true,panes:2,slabPaint:lead,reach:2.03});
      else bays.push({...c,skol60:true,panes:c.r-c.l<1.17?1:2});
    }
  }
  return {paint:chalk,bays};
}

export function gables67(b,i,bays,L,H,stripe,quad,info){
  if(b.c!=='cinziak')return;
  if(b.i===2377&&b.p.length===5&&info?.floors===8){
    return dobGables(i,bays,L,stripe,info);
  }
  if(b.i===4605&&(i===0||i===16)&&!bays.length){
    // K. Mikszátha 294. Photo 4605_0 has a pale strip up to the
    // coping. On 16 the centre changes again at 4.4 and 10.4 m.
    const near=i===0,left=near?3.03:2.98,right=near?8.37:8.83;
    stripe(0,L,0,near?1.48:.94,[.34,.34,.396]);
    stripe(left,right,near?2.16:2.35,H,[.783,.692,.522]);
    if(!near)stripe(left,right,4.40,10.41,chalk);
    return {paint:[.727,.483,.308],bays};
  }
  if(b.i===2202&&i===1){
    // The roller shutter on the second level and the low basement
    // light are on the window axis left of both wall panels.
    stripe(0,L,0,1.83,[.658,.494,.385]);
    const cells=bays.map(c=>({...c,skol60:true,panes:2}));
    for(const c of cells)if(c.row===1){
      quad(c.l-.04,c.r+.04,c.b-.03,c.t+.06,.164,[.665,.677,.708]);
      for(let y=c.b+.09;y<c.t;y+=.115)quad(c.l-.04,c.r+.04,y,y+.013,.169,[.454,.473,.489]);
    }
    cells.push({axis:-1,row:-1,kind:'window',source:'survey',l:2.25,r:3.43,b:.88,t:1.41,
      cellar:true,skol60:true,panes:1,balcony:false,deck:0});
    return {paint:[.77,.734,.655],bays:cells};
  }
}
