import {renderVansovejDoor70} from './estateFacades70.js';
import {renderSvoboduCanopy66} from './estateFacades66.js';
import {renderEstateCanopy58} from './estateFacades58.js';
import {renderEstateCanopy57} from './estateFacades57.js';
import {roofBox} from './rimava.js';

// Malohontská 1532, 1545 and 1546 and Sídlisko Rimava 1063. Check
// entrance counts and axes against the public MV SR Register adries
// (same snapshot as building_addresses.py). Some address points lie in
// the courtyard. Choose the visible approach from the scans/photos.
//
// Front walls in order from SE to NW. Counts follow the two full bays,
// one glazed landing and two more full bays visible on 2230_2. The
// three-cell section has the same 3.60 m module. Doors 11–31 line up
// under the roof plant rooms. These shallow returns are not loggias.
const row1532={
  2229:[[10,2],[12,1],[14,4],[16,1],[18,2]],
  2230:[[2,10]],
  2231:[[13,2],[15,1],[17,4],[19,1],[21,2]],
  2232:[[3,2],[5,1],[7,4],[9,1],[11,4],[13,1],[15,2]],
  2233:[[15,2],[17,1],[19,4],[21,1],[23,2]]
};
// The shorter walk-ups have four single stair windows and flat porch
// slabs each. Two landings are drawn on the same panel as a dwelling
// window. Use measured metres from p[edge] rather than the edge centre.
const walkups={
  2381:[[23,10.06],[27,1.76],[30,1.78],[32,16.35]],
  2384:[[33,1.81],[1,1.77],[5,1.91],[7,1.80]]
};
const grey=[.43,.46,.54], mid=[.29,.34,.39], berry=[.48,.034,.078], rose=[.61,.14,.21];
const length=(b,i)=>Math.hypot(...b.p[i].map((x,k)=>b.p[(i+1)%b.p.length][k]-x));
const entries=(edge,x)=>({edge,x,confirmed:true});

function stepped(b,series,panels){
  const tint={...series.tint};
  for(const [edge,count] of panels){
    const L=length(b,edge),windows=[],entryAxes=[];
    for(let j=0;j<count;j++){
      const landing=count===1||(count===10 && (j===2||j===7));
      const x=L/2+(j-(count-1)/2)*3.60;
      windows.push([x,landing?2.12:2.16]);
      if(landing){
        entryAxes.push(j);
        series.entrances.push(entries(edge,x));
      }
    }
    const before=series.edges[edge];
    series.edges[edge]={...before,windows,balconies:[],entryAxes};
    tint[edge]=count===1?mid:grey;
  }
  series.tint=tint;
}

function walkup(series,panels){
  for(const [edge,x] of panels){
    const before=series.edges[edge];
    const windows=before?.windows?.map(pair=>[...pair])??[];
    const j=windows.findIndex(([u])=>Math.abs(u-x)<.6);
    const k=j===-1?windows.length:j;
    windows[k]=[x,1.31];
    series.edges[edge]={...before,windows,balconies:[],entryAxes:[k]};
    series.entrances.push(entries(edge,x));
  }
}

export function prepareEstateEntrances(models){
  for(const b of models){
    const panels=row1532[b.i],low=walkups[b.i];
    if(b.c!=='cinziak'||(!panels&&!low&&b.i!==1276))continue;
    const series={...b.series,edges:{...b.series?.edges},entrances:[]};
    if(panels)stepped(b,series,panels);
    else if(low)walkup(series,low);
    else {
      // 1276 has redundant vertices through two stair axes. Keep the
      // cadastral ring intact. The roof projections and the three short
      // canopy returns occur at U ≈ 9.8, 24.3 and 42.4 m along the row.
      const joint=(i,offset)=>({
        ...entries(i,length(b,i)+offset),span:length(b,i)+length(b,i+1)
      });
      series.entrances=[entries(2,length(b,2)/2),joint(0,-.37),joint(21,0)];
    }
    b.series=series;
  }
}

// Called immediately after the standard door. Suppress its small generic
// sunshade only where a measured canopy is present. Bay coordinates are
// independent of street slope. All material keys also exist in Blender.
export function renderEstateCanopy(b,edge,u,ground,builder){
  if(renderVansovejDoor70(b,edge,u,ground,builder))return true;
  if(renderSvoboduCanopy66(b,edge,u,ground,builder))return true;
  if(renderEstateCanopy58(b,edge,u,ground,builder))return true;
  if(renderEstateCanopy57(b,edge,u,ground,builder))return true;
  const pitched=row1532[b.i],flat=walkups[b.i];
  if(!pitched&&!flat&&b.i!==1276)return false;
  if(!b.series?.entrances?.some(d=>d.edge===edge&&Math.abs(d.x-u)<.01))return false;
  const [x,z]=b.p[edge],[a,c]=b.p[(edge+1)%b.p.length],len=length(b,edge);
  const dx=(a-x)/len,dz=(c-z)/len;
  const origin={x:x+dx*u,z:z+dz*u,dx,dz};
  const box=(x,v,y,w,d,h,key,colour)=>
    roofBox(builder,origin,x,v,ground+y,ground+y+h,w,d,key,colour);
  const point=([x,v,y])=>[origin.x+x*dx-v*dz,ground+y,origin.z+x*dz+v*dx];
  if(flat){
    // Registered 2381_27/30, 2384_1/7/33 show the same short level slab.
    box(0,.52,2.38,3.36,1.12,.14,'plasterClean',[.66,.58,.47]);
    box(0,1.06,2.37,3.39,.07,.17,'anthraciteMetal');
    return true;
  }
  // 1276 slopes from approximately 3.25 m at the wall to 2.98 m at
  // the leading edge. The shorter red hoods are visibly gabled on
  // 2230_2, 2229_12/16 and 2231_15/19. Closing all four edges prevents
  // seeing through them from inside the doorway.
  const key=pitched?'burgundyRoof':'anthraciteMetal';
  const up=[0,1,0],out=[-dz,0,dx],right=[dx,0,dz];
  const flip=n=>n.map(x=>-x);
  function face(p,n){
    const uv=[[0,0],[1,0],[1,1],[0,1]];
    builder.addQuad(key,...p.map(point),...uv,n,null,true);
  }
  function sheet(l,r,h,k,fall,depth){
    const p=[[l,-.045,h],[r,-.045,k],[r,depth,k-fall],[l,depth,h-fall]];
    const q=p.map(([x,v,y])=>[x,v,y-.105]);
    face(p,up);face(q,flip(up));
    for(const [j,n] of [flip(out),right,out,flip(right)].entries()){
      if(pitched&&((l===0&&j===3)||(r===0&&j===1)))continue;
      const m=(j+1)%4;
      face([q[j],q[m],p[m],p[j]],n);
    }
  }
  if(pitched){
    sheet(-1.88,0,2.64,3.17,.08,1.39);
    sheet(0,1.88,3.17,2.64,.08,1.39);
    // Vertical red landing borders visible all the way up the wall.
    const top=b.yg+.14+b.h-ground;
    for(const sign of [-1,1]){
      box(sign*1.36,.043,.1,.16,.115,top-.12,'plasterClean',berry);
      box(sign*1.31,.10,.41,.068,.025,1.75,'plasterClean',rose);
    }
  }else sheet(-1.82,1.82,3.25,3.25,.27,1.25);
  box(.73,.09,1.10,.14,.12,.27,'anthraciteMetal');
  return true;
}
