import fitted from '../data/fitted-openings.json' with {type:'json'};
// Plan openings in the wall's local metre coordinates. The scan atlas is a
// reference for measurements, never a bitmap stretched across this surface.
import earcut from 'earcut';
import observations from '../data/opening-survey.json' with {type:'json'};
import hues from '../data/wall-survey.json' with {type:'json'};

const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const distance=(a,b)=>Math.max(a.l-b.r,b.l-a.r,a.b-b.t,b.b-a.t);

export function measuredPaint(id,i) {
  return hues[id+'_'+i];
}

// Two perpendicular views of the registered SRF1 returns. Y is relative
// to the street, U starts at the model edge's first vertex. These six
// buildings have taller storeys than the generic window spacing assumes.
// [survey eave, [centre Y, window height, width, edge -> centre U list]...]
// Omitted edges inherit the observed row heights, with inferred spacing.
const surveyedRows = {
  1490: [5.12, [2.16, 1.52, 1.72, {2:[1.82,6.57]}]],
  2812: [5.08, [2.69, 1.68, 1.76, {9:[2.59,7.06]}]],
  4048: [7.23, [3.27, 2.12, .91, {9:[2.48,4.83,11.18]}]],
  4641: [6.66, [3.49, 2.23, 1.03, {1:[1.53,3.83,7.39]}]],
  4642: [6.66, [3.49, 2.23, 1.03, {7:[2.31,5.63,7.59]}]],
  // Both long office elevations have two courses of windows. Leave
  // the entrance at 11.2 m on edge 0 clear beneath the stair glazing.
  5138: [7.72,
    [2.21, 1.37, 2.24, {0:[4.33,7.66,14.99,18.43], 2:[3.49,7.04,10.72,14.35,17.92]}],
    [5.15, 1.48, 2.24, {0:[4.33,7.66,11.2,14.99,18.43], 2:[3.49,7.04,10.72,14.35,17.92]}]],
};

export function isShop(b,street){
  if (b.i===5138) return false;
  if (b.use==='publicServices'||b.use==='residential'||b.use==='individualResidence')return false;
  return b.h>3.1 && (b.c==='retail'||(street&&(b.c==='historic'||(b.c==='commercial'&&b.h<=8.4))));
}

export function layout(b, edge, length, groundAt, street, entry) {
  const cat=b.c, h=b.h, L=length;
  const house=cat==='house', apartment=cat==='cinziak'||cat==='tower';
  const workshop=cat==='industrial'||cat==='hall';
  const old=cat==='historic';
  const store=isShop(b,street);
  const cap=house?.36:old?.42:.36;
  const cells=[];
  const samples=observations[b.i+'_'+edge] || [];
  const insert=(kind,center,y,w,height,source,space=.14)=>{
    const l=center-w/2,r=center+w/2,t=y+height/2, bottom=y-height/2;
    if(l<.14||r>L-.14||t>h-.26||bottom<cap+.036||bottom<groundAt(center)+.12||height<.35||w<.33)return;
    const rect={kind,l,r,b:bottom,t,source};
    if(cells.every(v=>distance(v,rect)>space)) cells.push(rect);
  };
  if(L<1.26 || h<2.1)return cells;
  const profile=surveyedRows[b.i];
  if (profile) {
    // Scale vertical positions only when the editor changes the wall.
    const scale=h/profile[0];
    for (let row=1;row<profile.length;row++) {
      const [y,wh,w,edges]=profile[row];
      const centers=edges[edge];
      if (centers) {
        for (const x of centers) insert('window',x,y*scale,w,wh*scale,'survey');
      } else if (L>=2.45) {
        const count=Math.max(1,Math.round(L/3.65));
        const spacing=L/count;
        for (let j=0;j<count;j++) {
          if (entry && row===1 && j===0) continue;
          insert('window',(j+.5)*spacing,y*scale,Math.min(w,spacing-.76),wh*scale,'model');
        }
      }
    }
    return cells;
  }
  // A registered run of glazing takes precedence over an inferred grid.
  // Reference V is normalized to the original (sometimes oversized) height.
  const H=Math.min(b.referenceHeight||h,h*1.065);
  const upper=store?Math.min(3.55,h*.94):0;
  for (const [u0,v0,u1,v1] of samples) {
    const w=(u1-u0)*L, wh=(v1-v0)*H;
    const y=(v0+v1)*H/2;
    if(w<.41||w>3.3||wh<.48||wh>2.65||y-wh/2<Math.max(.5,upper))continue;
    insert('window',(u0+u1)*L/2,y,w,wh,'survey',.095);
  }
  const inferred=(kind,c,y,w,ht)=>insert(kind,c,y,w,ht,'model');
  if (workshop) {
    // Tall clerestory bays and one accessible loading bay, never a tiled door.
    if(!cells.length && h>3.9 && L>=5.2){
      const count=Math.floor(L/4);
      for(let j=0;j<count;j++)inferred('window',(j+.5)*L/count,h-.96,2.4,.75);
    }
    return cells;
  }
  if(store){
    const count=Math.max(1,Math.floor(L/2.75)), step=L/count;
    for(let i=0;i<count;i++){
      if (i===Math.floor(count/2) && entry)continue;
      inferred('shop',(i+.5)*step,upper/2+.1,Math.min(2.5,step-.51),upper-1.08);
    }
  }
  const span=h-upper;
  const rows=span<2.15 ? 0 : Math.max(1,Math.min(25,Math.round(span/(house?3.18:old?3.57:3.02))));
  const period=span/rows;
  const spacing=house ? 3.04+(b.i%7)*.18 : apartment ? 3.18 : old ? 2.8 : 3.4;
  // Propagate an observed row up a block only if it spans most of the elevation.
  const runs=[];
  for(const s of cells.filter(s=>s.source==='survey')) {
    const y=(s.t+s.b)/2;
    const run=runs.find(r=>Math.abs(r.y-y)<.32);
    if(run)run.bays.push(s);
    else runs.push({y,bays:[s]});
  }
  const master=runs.sort((a,b)=>b.bays.length-a.bays.length)[0]?.bays;
  const measured=apartment && master?.length>=3 &&
    Math.max(...master.map(q=>q.r))-Math.min(...master.map(q=>q.l))>L*.68;
  const count=clamp(Math.round((L-.52)/spacing),1,38);
  const bay=L/count;
  for(let row=0; row<rows; row++){
    const y=upper+period*row+Math.min(period*.558,2.02);
    // Avoid adding a second competing rhythm to a measured row.
    if (cells.some(s=>s.source==='survey'&&Math.abs((s.b+s.t)/2-y)<period*.5))continue;
    if (measured) {
      for (const s of master) inferred('window',(s.l+s.r)/2,y,s.r-s.l,Math.min(period*.55,s.t-s.b));
      continue;
    }
    if (house && (L<2.45 || (L<3.2&&!street)))continue;
    for(let col=0; col<count; col++){
      if (!row && !store && entry && col===0)continue;
      const x=bay*(col+.5);
      const w=Math.min(bay-.76,old?1.13:house?[1.17,1.42,1.65,1.31][b.i%4]:apartment?1.62:1.75);
      const ht=Math.min(period*.52,old?1.92:house?1.36:1.47,2*(h-y-.33));
      if(w>.6 && ht>.62)inferred('window',x,y,w,ht);
    }
  }
  return cells;
}

// Cut actual apertures. The four returns meet the inset glazing. Shared wall
// vertices keep the memory cost independent of the number of earcut triangles.
export function perforatedWall(builder, origin, tangent, n, L, base, bottom, top, cells, rgb, material='plasterClean',map=(x,y)=>[x/4.2,y/4.2]) {
  const xy=[0,bottom,L,bottom,L,top,0,top],holes=[];
  for(const s of cells){
    holes.push(xy.length/2);
    xy.push(s.l,s.b,s.l,s.t,s.r,s.t,s.r,s.b);
  }
  const index=earcut(xy,holes,2);
  const pos=[],uv=[];
  for(let i=0;i<xy.length;i+=2){
    const x=xy[i],y=xy[i+1];
    pos.push([origin[0]+x*tangent[0],base+y,origin[1]+x*tangent[1]]);
    uv.push(map(x,y));
  }
  if (builder.addPanel) builder.addPanel(material,pos,uv,index,n,rgb);
  else for(let j=0;j<index.length;j+=3){
    const a=index[j],b=index[j+1],c=index[j+2];
    builder.addTri(material,pos[a],pos[b],pos[c],uv[a],uv[b],uv[c],n,rgb);
  }
}

// Individually rectified panoramas with identified openings. UVs follow
// both the punctured masonry and the inset panels, never the roof.
export function registeredBays(key,L,height) {
  const ranges = fitted[key] ?? observations[key] ?? [];
  const bounds = [];
  for (const [a,b,c,d] of ranges) {
    const s={l:a*L,b:b*height,r:c*L,t:d*height};
    if(s.l>.04&&s.r<L-.04&&s.b>.035&&s.t<height-.055&&s.r-s.l>.27&&s.t-s.b>.28&&
       bounds.every(other=>distance(s,other)>.016))bounds.push(s);
  }
  return bounds;
}

export function fittedFront(builder,origin,tangent,n,L,base,h,cells,atlas) {
  const [id,u0,v0,u1,v1]=atlas;
  const material='scanAtlas_'+id;
  const uv=(x,y)=>[u0+x/L*(u1-u0),v0+y/h*(v1-v0)];
  const at=(x,y,d=0)=>[origin[0]+x*tangent[0]+n[0]*d,base+y,origin[1]+x*tangent[1]+n[2]*d];
  perforatedWall(builder,origin,tangent,n,L,base,0,h,cells,null,material,uv);
  const depth=-.14;
  for (const {l,b,r,t} of cells) {
    const corners=[[l,b],[r,b],[r,t],[l,t]];
    const interior=corners.map(([x,y])=>at(x,y,depth));
    builder.addQuad(material,...interior,...corners.map(([x,y])=>uv(x,y)),n);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      const dir=i===0?[0,1,0]:i===2?[0,-1,0]:i===3?[tangent[0],0,tangent[1]]:[-tangent[0],0,-tangent[1]];
      builder.addQuad('plasterClean',at(...corners[i]),at(...corners[j]),interior[j],interior[i],
        [0,0],[1,0],[1,.12],[0,.12],dir,[.61,.60,.56]);
    }
    builder.addQuad('trimWhite',at(l-.035,b+.012,depth),at(r+.035,b+.012,depth),
      at(r+.035,b-.006,.07),at(l-.035,b-.006,.07),[0,0],[1,0],[1,.1],[0,.1],[0,1,0]);
  }
}

// A balcony needs a floor-level opening, a clear landing and the same
// mounting points across storeys. Keep observed casements intact.
export function planBalconies(cells,L,idx,edge) {
  if(L<7.8)return;
  for(const s of cells) {
    const u=(s.l+s.r)/2, w=s.r-s.l;
    if(s.source!=='model'||s.b<3.35||w<1.17||w>2.2||u<1.45||u>L-1.45)continue;
    const column=Math.floor(u/3.2);
    if((column+idx+edge)%3!==1)continue;
    const lower={...s,b:s.b-.87};
    if(cells.some(v=>v!==s && distance(v,lower)<.23))continue;
    s.b=lower.b;
    s.balcony=true;
  }
}

// Partition only in clear vertical strips. No cut may cross a window.
export function blockElevation(builder,origin,tangent,n,L,base,bottom,top,cells,rgb,id) {
  const edges=[0];
  const width=L/Math.max(1,Math.round(L/7.6));
  for(let u=width;u<L-.1;u+=width){
    for(const delta of [0,.38,-.38,.8,-.8,1.25,-1.25]){
      const x=u+delta;
      if(cells.every(c=>x<=c.l-.14 || x>=c.r+.14)){
        edges.push(x);
        break;
      }
    }
  }
  edges.push(L);
  for(let i=1;i<edges.length;i++){
    const a=edges[i-1],z=edges[i];
    const openings=cells.filter(s=>s.l>=a && s.r<=z).map(s=>({...s,l:s.l-a,r:s.r-a}));
    const offset=[origin[0]+a*tangent[0],origin[1]+a*tangent[1]];
    const paint=(i+id)%3===0 ? rgb.map(c=>.45*c+.47) :
      (i+id)%3===1 ? rgb : rgb.map(c=>.78*c);
    perforatedWall(builder,offset,tangent,n,z-a,base,bottom,top,openings,paint);
  }
}
