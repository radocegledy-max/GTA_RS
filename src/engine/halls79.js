// v79: halls, shops and blocks of flats as the street views of 2026 show
// them. halls79.json holds one entry per wall ("building_edge") and, for walls
// nobody photographed, one entry per building in `rest`: they take the cladding
// of the wall that was seen (an estimate, `est`), never invented openings.
//   mat   plaster | sheet (upright ribs) | sheetH (ribs along the wall)
//         | cassette | panel (upright joints every 4 m) | worn (fallen plaster) | brick | stone
//   c     paint, `was` it is laid over nothing: the wall is drawn whole
//   keep 1  the wall of the game stays, only the listed parts are added
//   plinth [#,h]   smooth foot of the wall     rim [#,h]  strip under the roof edge
//   sign [[u,y,w,h,text,#ink,#board]]           plain lettering, middle at u,y
//   canopy [[l,r,y,depth,#]]   frame w|d|b      casement colour
// The other fields (win, shop, gate, door, field, balcony, loggia, trim …) are
// those of facades76.js, which draws them.
import data from '../data/halls79.json' with {type:'json'};
import {perforatedWall} from './facadePlan.js';
import {tint74} from './houses74.js';
import {also76,plan76,skins76} from './facades76.js';
import {Color} from 'three';

const store=()=>globalThis.__halls79??data;
const SKIN={plaster:'plaster79',sheet:'sheet79',sheetH:'sheet79',cassette:'cassette79',panel:'panel79',worn:'worn79',brick:'brick79',stone:'stone79'};
const SIZE={plaster:[4.2,4.2],sheet:[4.2,4.2],cassette:[4.8,2.4],panel:[4,4],worn:[7,7],brick:[2.2,1.28],stone:[2.4,1.2]};
const linear=(hex,k)=>new Color(hex).toArray().map(v=>Math.min(1.5,v*k));
const paint79=(mat,hex)=>mat==='plaster'?tint74(hex):linear(hex,mat==='brick'||mat==='stone'?1.25:mat==='worn'?1.12:1.08);
const map79=mat=>mat==='sheetH'?(x,y)=>[y/4.2,x/4.2]:(x,y)=>[x/SIZE[mat][0],y/SIZE[mat][1]];
// The gables and fields of facades76.js in these claddings.
for(const [mat,key] of Object.entries(SKIN))if(mat!=='sheetH')skins76.set(mat,{key,size:SIZE[mat],paint:hex=>paint79(mat,hex)});

// Switched on by the game once the measured data are on the models; a bare
// model keeps the walls of the earlier surveys.
export function useHalls79(models){
  for(const b of models){b.halls79=true;for(const w of b.surveyWings??[])w.halls79=true;}
}

let of=null,byHouse=null;
function walls(id){
  const all=store().walls;
  if(of!==all){
    of=all;byHouse=new Map();
    for(const [key,w] of Object.entries(all)){
      const h=+key.split('_')[0];
      byHouse.set(h,[...(byHouse.get(h)??[]),w]);
    }
  }
  return byHouse.get(id);
}
// A wall is found by its first corner and its length, as in facades76.js.
export function wall79(b,i){
  if(!b.halls79||!b.p)return null;
  const [x,z]=b.p[i],[a,c]=b.p[(i+1)%b.p.length],L=Math.hypot(a-x,c-z);
  return walls(b.partOf??b.i)?.find(w=>Math.hypot(w.a[0]-x,w.a[1]-z)<.25&&Math.abs(w.L-L)<.4)??null;
}
export const rest79=b=>!b.halls79?null:store().rest?.[b.partOf??b.i]??null;
// Openings that older layers put on a wall drawn whole here are left out.
export function owns79(b,x,z){
  const id=b.partOf??b.i,rest=rest79(b);
  if(!b.p||!rest&&!walls(id))return false;
  return b.p.some(([x0,z0],i)=>{
    const w=wall79(b,i)??rest;
    if(!w||w.keep)return false;
    const [x1,z1]=b.p[(i+1)%b.p.length],L=Math.hypot(x1-x0,z1-z0)||1,t=((x-x0)*(x1-x0)+(z-z0)*(z1-z0))/L;
    return t>-.1&&t<L+.1&&Math.abs((x-x0)*(z1-z0)-(z-z0)*(x1-x0))/L<.4;
  });
}
also76.push(owns79);

// Whole wall. `late` is the general path of buildings3d.js: only there the
// estimate for an unseen wall applies, so that surveyed walls stay.
export function face79(b,i,k,late=false){
  const w=wall79(b,i)??(late&&!k.party?rest79(b):null);
  if(!w||w.keep)return false;
  const {builder,yBase,yStreet,dem,sectionWalls,details}=k,mat=w.mat??'plaster',skin=SKIN[mat],rgb=paint79(mat,w.c);
  const [x0,z0]=b.p[i],[x1,z1]=b.p[(i+1)%b.p.length],L=Math.hypot(x1-x0,z1-z0),t=[(x1-x0)/L,(z1-z0)/L],n=[-t[1],0,t[0]];
  const groundAt=u=>dem.surfaceAt(x0+t[0]*u,z0+t[1]*u)-yStreet;
  const wall=tint74(w.c);
  if(sectionWalls)sectionWalls[i]={tint:wall,street:k.street,exposed:!k.party,clear:k.clear};
  if(b.outline71)(b.wallTint71??=[])[i]=[...wall];
  const bays=w.win||w.shop||w.loggia?plan76(b,i,w,null).out.map(q=>q.own76==='loggia'?q:{...q,own76:'wide'}):[];
  const foot=yBase-yStreet;
  perforatedWall(builder,[x0,z0],t,n,L,yStreet,foot,b.h,bays,rgb,skin,map79(mat));
  details({groundAt,bays,wall,over:sectionWalls&&!w.gable&&mat!=='plaster'&&mat!=='sheetH'?{...w,gable:[w.c,mat]}:w});
  extras79(b,i,w,k,bays);
  return true;
}
// Parts added to a wall the game already draws.
export const over79=(b,i,party)=>{const w=wall79(b,i)??(party?null:rest79(b));return w?.keep?w:null;};

export function extras79(b,i,w,k,bays=[]){
  const {builder,yStreet,yBase}=k,[x0,z0]=b.p[i],[x1,z1]=b.p[(i+1)%b.p.length],L=Math.hypot(x1-x0,z1-z0);
  const t=[(x1-x0)/L,(z1-z0)/L],n=[-t[1],t[0]],N=[n[0],0,n[1]],T=[t[0],0,t[1]],B=[-t[0],0,-t[1]];
  const P=(u,y,d)=>[x0+t[0]*u+n[0]*d,yStreet+y,z0+t[1]*u+n[1]*d],PL='plaster79';
  const quad=(l,r,y0,y1,d,rgb,mat=PL,uv=[[l/4.2,y0/4.2],[r/4.2,y0/4.2],[r/4.2,y1/4.2],[l/4.2,y1/4.2]])=>
    builder.addQuad(mat,P(l,y0,d),P(r,y0,d),P(r,y1,d),P(l,y1,d),...uv,N,rgb);
  const box=(l,r,y0,y1,d,rgb)=>{
    const e=[[0,0],[.3,0],[.3,.1],[0,.1]];
    quad(l,r,y0,y1,d,rgb);
    builder.addQuad(PL,P(l,y1,0),P(r,y1,0),P(r,y1,d),P(l,y1,d),...e,[0,1,0],rgb);
    builder.addQuad(PL,P(l,y0,0),P(r,y0,0),P(r,y0,d),P(l,y0,d),...e,[0,-1,0],rgb);
    builder.addQuad(PL,P(l,y0,0),P(l,y0,d),P(l,y1,d),P(l,y1,0),...e,B,rgb);
    builder.addQuad(PL,P(r,y0,0),P(r,y0,d),P(r,y1,d),P(r,y1,0),...e,T,rgb);
  };
  // The foot and the strip under the roof run round the openings.
  const strip=(y0,y1,hex)=>{
    const rgb=tint74(hex),cut=[0,L,...bays.flatMap(q=>[q.l,q.r]),...(w.gate??[]).flatMap(q=>[q[0]-.06,q[1]+.06]),...(w.door??[]).flatMap(q=>[q[0]-q[1]/2,q[0]+q[1]/2])]
      .filter(u=>u>=0&&u<=L).sort((p,q)=>p-q);
    for(let j=1;j<cut.length;j++){
      const l=cut[j-1],r=cut[j],m=(l+r)/2;
      if(r-l<.02)continue;
      if(y0<.1&&((w.gate??[]).some(q=>m>q[0]-.06&&m<q[1]+.06)||(w.door??[]).some(q=>Math.abs(m-q[0])<q[1]/2)))continue;
      let y=y0;
      for(const q of [...bays.filter(q=>q.l<m&&q.r>m).sort((p,s)=>p.b-s.b),{b:y1,t:y1}]){
        const to=Math.min(q.b,y1);
        if(to>y+.01)quad(l,r,y,to,.022,rgb);
        y=Math.max(y,q.t);
      }
    }
  };
  if(w.plinth)strip(yBase-yStreet,Math.min(w.plinth[1],b.h),w.plinth[0]);
  if(w.rim)strip(Math.max(.4,b.h-w.rim[1]),b.h,w.rim[0]);
  // Storeys above the wall of the game, which the roof module closes blank.
  if(w.up){
    const [l,r,top]=w.up,mat=w.mat??'plaster',foot=b.h-.02;
    const cells=(w.hole??[]).map(([a,c,d,e])=>({l:a-l,b:c,r:d-l,t:e}));
    perforatedWall(builder,[P(l,0,.05)[0],P(l,0,.05)[2]],[t[0],t[1]],[n[0],0,n[1]],r-l,yStreet,foot,top,cells,paint79(mat,w.c),SKIN[mat],map79(mat));
    for(const [a,c,d,e] of w.hole??[]){
      const [x,,z]=P((a+d)/2,0,.02),rot=Math.atan2(n[0],n[1]);
      k.glass?.pushBox(x,yStreet+(c+e)/2,z,d-a,e-c,.03,rot);
      for(let j=1,m=Math.max(1,Math.round((d-a)/.6));j<m;j++){const q=P(a+(d-a)*j/m,0,.045);k.dark?.pushBox(q[0],yStreet+(c+e)/2,q[2],.05,e-c,.03,rot);}
    }
    for(const [a,c,d,e,hex,m] of w.patch??[]){
      const g=map79(m);
      quad(a,d,c,e,.065,paint79(m,hex),SKIN[m],[g(a,c),g(d,c),g(d,e),g(a,e)]);
    }
  }
  for(const [l,r,y,d,hex] of w.canopy??[])if(y<b.h+.3)box(Math.max(0,l),Math.min(L,r),y-.16,y,d,tint74(hex));
  // Tiled awning: a slope from the front edge back up to the wall.
  for(const [l0,r0,y,d,up,hex] of w.awning??[]){
    const l=Math.max(0,l0),r=Math.min(L,r0),rgb=tint74(hex),q=Math.hypot(d,up),M=[n[0]*up/q,d/q,n[1]*up/q],v=q/1.6;
    builder.addQuad('roofTerra',P(l,y,d),P(r,y,d),P(r,y+up,0),P(l,y+up,0),[l/1.6,0],[r/1.6,0],[r/1.6,v],[l/1.6,v],M,rgb);
    builder.addQuad(PL,P(r,y,0),P(l,y,0),P(l,y+up,0),P(r,y+up,0),[0,0],[1,0],[1,1],[0,1],[-N[0],0,-N[2]],rgb);
    builder.addQuad(PL,P(l,y-.12,d),P(r,y-.12,d),P(r,y,d),P(l,y,d),[0,0],[1,0],[1,.1],[0,.1],N,rgb);
    builder.addQuad(PL,P(l,y-.12,0),P(r,y-.12,0),P(r,y-.12,d),P(l,y-.12,d),[0,0],[1,0],[1,.3],[0,.3],[0,-1,0],rgb);
    for(const [u,D] of [[l,B],[r,T]]){
      builder.addTri(PL,P(u,y,0),P(u,y,d),P(u,y+up,0),[0,0],[.3,0],[0,.3],D,rgb);
      builder.addQuad(PL,P(u,y-.12,0),P(u,y-.12,d),P(u,y,d),P(u,y,0),[0,0],[.3,0],[.3,.05],[0,.05],D,rgb);
    }
  }
  for(const s of w.sign??[]){
    const at=slots79().get(s.slice(4).join('|'));
    if(!at)continue;
    const [u,y,sw,sh]=s,[a,c,d,e]=at;
    quad(u-sw/2,u+sw/2,y-sh/2,y+sh/2,.07,[1,1,1],'signs79',[[a,c],[d,c],[d,e],[a,e]]);
  }
}

// Lettering: one atlas for the whole town, 4 columns by 24 rows.
const COLS=4,ROWS=24;
let slotOf=null,slots=null;
export function slots79(){
  const all=store();
  if(slotOf===all)return slots;
  slotOf=all;slots=new Map();
  for(const w of [...Object.values(all.walls),...Object.values(all.rest??{})])for(const s of w.sign??[]){
    const key=s.slice(4).join('|');
    if(slots.has(key)||slots.size>=COLS*ROWS)continue;
    const j=slots.size,x=j%COLS,y=Math.floor(j/COLS);
    slots.set(key,[(x+.004)/COLS,1-(y+.97)/ROWS,(x+.996)/COLS,1-(y+.03)/ROWS]);
  }
  return slots;
}
export function hallMaterials79(THREE,anisotropy,mats){
  const canvas=(w,h,draw)=>{
    const cv=document.createElement('canvas');
    cv.width=w;cv.height=h;draw(cv.getContext('2d'));
    const map=new THREE.CanvasTexture(cv);
    map.wrapS=map.wrapT=THREE.RepeatWrapping;map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=anisotropy;
    return map;
  };
  const skin=(map,o)=>new THREE.MeshStandardMaterial({map,vertexColors:true,side:THREE.DoubleSide,...o});
  const joints=(cols,rows)=>canvas(512,256,ctx=>{
    ctx.fillStyle='#f4f4f4';ctx.fillRect(0,0,512,256);
    for(let x=0;x<cols;x++)for(let y=0;y<rows;y++){
      ctx.fillStyle=['#f6f6f6','#f0f0f0','#f3f3f3'][(x*5+y*3)%3];
      ctx.fillRect(x*512/cols+2,y*256/rows+2,512/cols-3,256/rows-3);
    }
    ctx.fillStyle='#a2a2a2';
    for(let x=0;x<cols;x++)ctx.fillRect(x*512/cols,0,2,256);
    if(rows>1)for(let y=0;y<rows;y++)ctx.fillRect(0,y*256/rows,512,2);
  });
  // Fixed series, so that the walls look alike on every start.
  const series=seed=>()=>(seed=(seed*16807)%2147483647)/2147483647;
  const worn=canvas(512,512,ctx=>{
    const r=series(79);
    ctx.fillStyle='#efece6';ctx.fillRect(0,0,512,512);
    const spot=(x,y,q,fill)=>{
      ctx.fillStyle=fill;
      for(const dx of [-512,0,512])for(const dy of [-512,0,512]){
        ctx.beginPath();
        for(let k=0;k<11;k++){const a=k*Math.PI*2/11,l=q*(.65+.5*((k*7+Math.round(x))%5)/5);ctx.lineTo(x+dx+l*Math.cos(a),y+dy+l*Math.sin(a));}
        ctx.fill();
      }
    };
    for(let k=0;k<60;k++)spot(r()*512,r()*512,5+r()*20,['#e4e1da','#e8e5df','#dedad3'][k%3]);
    for(let k=0;k<16;k++)spot(r()*512,r()*512,4+r()*13,['#cfc6bd','#d2cec7'][k%2]);
  });
  const stone=canvas(512,256,ctx=>{
    const r=series(561);
    ctx.fillStyle='#a8a198';ctx.fillRect(0,0,512,256);
    for(let y=0;y<256;y+=32)for(let x=0;x<512;){
      const w=Math.min(512-x,40+Math.floor(r()*60)),v=205+Math.floor(r()*46);
      ctx.fillStyle=`rgb(${v},${v-6},${v-14})`;ctx.fillRect(x+1,y+1,w-3,29);x+=w;
    }
  });
  const signs=canvas(2048,2048,ctx=>{
    ctx.textAlign='center';ctx.textBaseline='middle';
    for(const [key,[a,c,d,e]] of slots79()){
      const [text,ink,board]=key.split('|'),x=a*2048,w=(d-a)*2048,y=(1-e)*2048,h=(e-c)*2048;
      ctx.fillStyle=board;ctx.fillRect(x-2,y-2,w+4,h+4);
      ctx.fillStyle=ink;ctx.font=`bold ${Math.round(h*.78)}px Arial, sans-serif`;
      const m=ctx.measureText(text).width;
      ctx.save();ctx.translate(x+w/2,y+h*.53);ctx.scale(w*.94/m,1);ctx.fillText(text,0,0);ctx.restore();
    }
  });
  const plaster=mats.plasterClean.clone();
  plaster.vertexColors=true;
  return {
    plaster79:plaster,sheet79:mats.sheet53.clone(),brick79:mats.brick53.clone(),
    cassette79:skin(joints(4,4),{roughness:.5,metalness:.2}),panel79:skin(joints(1,1),{roughness:.6,metalness:.1}),
    worn79:skin(worn,{roughness:.95}),stone79:skin(stone,{roughness:.9}),
    signs79:new THREE.MeshStandardMaterial({map:signs,vertexColors:true,roughness:.7})
  };
}
