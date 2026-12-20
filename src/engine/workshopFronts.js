import {Color} from 'three';
import measured from '../data/house-openings.json' with {type:'json'};

// Local wall coordinates in metres. Only sharp, unoccluded boundaries
// from the source atlas are modelled. No image of a parked car is used.
// Recess depths and frame thickness are estimates.
const paint=hex=>new Color('#'+hex).toArray();
const black=paint('282935'),sash=paint('e1e2e3'),lip=paint('942f38');
const glass=(l,r,b,t,cut=null,bar=null)=>({l,r,b,t,cut,bar});

// Subdivide at every jamb. Adjacent columns share the boundary, and
// vertical bands stop at every opening. Leave no rear plaster face.
function elevation(f,start,end,bands,cells,finish=black){
  const stations=[...new Set([0,f.L,...cells.flatMap(q=>[q.l,q.r])])].sort((a,b)=>a-b);
  for(let i=1;i<stations.length;i++){
    const l=stations[i-1],r=stations[i];
    const holes=cells.filter(q=>q.l<=l&&q.r>=r).sort((a,c)=>a.b-c.b);
    let at=start;
    for(const [top,tint]of bands){
      const high=Math.min(top,end);
      let bottom=at;
      for(const q of holes){
        if(q.t<=at||q.b>=high)continue;
        if(q.b>bottom)f.face(l,r,bottom,q.b,0,tint);
        bottom=Math.max(bottom,q.t);
      }
      if(high>bottom)f.face(l,r,bottom,high,0,tint);
      at=high;
    }
  }
  for(const {l,r,b,t,cut,bar,leaf,depth=.145}of cells){
    const d=-depth;
    f.side(l,b,t,d,0,1,finish);
    f.side(r,b,t,d,0,-1,finish);
    f.slab(l,r,b,d,.035,[0,1,0],finish);
    f.slab(l,r,t,d,0,[0,-1,0],finish);
    f.face(l,r,b,t,d,finish);
    if(leaf){
      f.face(l+.05,r-.05,b+.045,t-.05,d+.012,leaf);
    }else{
      const across=cut?[l+.055,cut-.034,cut+.034,r-.055]:[l+.055,r-.055];
      const levels=bar?[b+.055,bar-.03,bar+.03,t-.055]:[b+.055,t-.055];
      for(let j=0;j<across.length;j+=2)for(let k=0;k<levels.length;k+=2){
        f.face(across[j],across[j+1],levels[k],levels[k+1],d+.012,undefined,'winGlassModern');
      }
    }
  }
}

export function workshopFront(b,i,f,base){
  const floor=b.y0-base-.5;
  if(b.i===5013&&(i===4||i===3)){
    // Atlas 22, 5013_4. Door and ground-floor jambs survive unchanged.
    // The scan fixes the lower transoms at 2.30 m and the panel break
    // at 4.95 m. Upper glass is visible in SRF1 beyond the photo crop.
    const delta=7.58-base;
    const [,record,door]=measured['5013_4'];
    const bays=i===4?[
      {...glass(door-1.23,door+1.23,.29,2.63),leaf:paint('303047'),depth:.41},
      ...record.map(([l,,r],j)=>glass(l,r,.99,2.85,j===0?10.01:13.05,2.30)),
      glass(7.65,10.06,5.32,7.56,8.88,6.21),
      glass(11.57,14.61,6.41,7.56),
    ]:[
      // Atlas 25, 5013_3. The lower surface is partly occluded.
      glass(1.57,3.34,2.41,2.99),glass(4.32,6.03,2.41,2.99),
    ];
    for(const q of bays){q.b+=delta;q.t+=delta;if(q.bar!=null)q.bar+=delta;}
    const lower=i===4?paint(b.outerHall.lowTint.slice(1)):paint('38435d');
    const upper=i===4?paint(b.outerHall.wall.slice(1)):paint('819ec7');
    elevation(f,floor,b.h,[[4.95+delta,lower],[b.h,upper]],bays);
    if(i===4){
      const s=.29+delta,t=2.63+delta,l=door-1.23,r=door+1.23;
      f.face(l-.07,l,s,t,.012,sash);
      f.face(r,r+.07,s,t,.012,sash);
      f.face(l-.07,r+.07,t,t+.07,.012,sash);
      for(const station of [door-.55,door+.55])f.face(station-.023,station+.023,s,t-.29,-.375,sash);
      f.face(door-.573,door+.573,t-.29,t-.25,-.375,sash);
    }
    return true;
  }
  if(b.i===5131&&i===4){
    // Atlas 22, old edge 1. Its new station axis is identical.
    // The higher narrow opening and the 1.55 m bay have separate sills.
    const delta=11.50-base;
    const light=paint(b.outerHall.wall.slice(1)),low=paint('173146');
    const bays=[glass(19.39,20.04,1.8+delta,3.03+delta),
      glass(22.71,24.26,1.21+delta,2.81+delta)];
    elevation(f,floor,b.h,[[.86+delta,low],[b.h,light]],bays,sash);
    f.face(0,12.72,.86+delta,1.26+delta,.008,low);
    return true;
  }
  if(b.i===4046){
    // Atlas 24 and 25. Preserve the red fascia around all four walls.
    // The two vents on old edge 1 start 17 cm earlier on BU edge 3.
    const delta=-2.49-base;
    const bays=i===1?[{...glass(6.76,7.78,.26+delta,2.41+delta),leaf:paint('234648')}]:
      i===3?[glass(1.96,2.86,1.65+delta,2.26+delta),
             glass(4.11,4.98,1.65+delta,2.26+delta)]:[];
    const tone=i===1?paint(b.outerHall.wall.slice(1)):paint(['b4b1af','','b1b0b3','b3b1b4'][i]);
    elevation(f,floor,b.h,[[b.h-.35,tone],[b.h,lip]],bays);
    return true;
  }
  return false;
}
