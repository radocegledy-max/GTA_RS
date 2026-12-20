import {paired98} from './paired98.js';
import {bakulinyho67} from './bakulinyho67.js';
import {CanvasTexture,Color,TextureLoader,MeshStandardMaterial,SRGBColorSpace} from 'three';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';
import albedo from '../data/roof-albedo.json' with {type:'json'};

// XGRIDS frames projected onto SRF1 returns. Each record belongs to one
// oriented BU edge. Dimensions run [left, sill, right, head] in metres.
// Avoid carrying small service windows around corners to the main facade.
const paint=h=>new Color('#'+h).toArray();
const pale=paint('e7e4dc'),stone=paint('968b83'),iron=paint('594642');
const glass='winGlassModern';
export const houseFronts61={
  '2687_3':{h:3.73,p:[340.9,722.9,332.4,717.7],photo:'1776946111.715778',
    plaster:'ca9c88',plinth:'80675c',line:.56,trim:'5d372c',pipes:[.34],
    windows:[[6.71,2.50,7.20,3.28],[8.65,2.51,9.15,3.29]]},
  '2688_11':{h:4.76,p:[294.4,773.6,288.8,780.2],photo:'1776946303.696273',
    plaster:'cb8386',plinth:'63554a',line:1.04,trim:'733f44',
    windows:[[.41,2.80,.87,3.28],[2.09,2.78,2.56,3.29]]},
  '2717_1':{h:3.90,p:[445.1,611.3,434.7,605],photo:'1776946224.445599',
    plaster:'ca926e',plinth:'8d6653',line:.92,trim:'866450',
    windows:[[1.93,2.52,2.53,3.35],[5.89,2.52,6.53,3.36]]},
  '2724_5':{h:4.49,p:[207.4,690,199.1,697.3],photo:'1776945976.799774',
    plaster:'c89770',plinth:'7b5342',line:.78,trim:'855b42',
    windows:[[3.79,2.33,4.35,3.15]]},
  '2840_4':{h:4.15,p:[51.1,568.6,60,580.1],photo:'1776945778.623251',
    plaster:'e6babd',plinth:'ad656e',line:1.18,trim:'603e35',pipes:[3.78],lights:[5.39,11.02],
    windows:[[.11,2.06,1.53,3.48,.5],[9.07,1.94,10.06,3.59,.5]],door:[6.44,1.08,7.15,3.61]},
  '2845_8':{h:3.24,p:[74,581.8,63,590.8],photo:'1776945923.033262',
    plaster:'d4cccb',plinth:'a49892',line:.74,trim:'675150',
    windows:[[5.84,2.37,6.28,3.04],[8.64,2.36,9.09,3.03]]},
  '2851_1':{h:3.76,p:[161.2,685.8,151.8,693.7],photo:'1776945965.606745',
    plaster:'a5ab70',plinth:'713934',line:1.1,trim:'757457',
    windows:[[6.69,2.86,7.05,3.49],[9.90,2.86,10.28,3.49]]},
  '2890_0':{h:4.71,p:[248.9,789.5,240.4,796.8],photo:'1776946008.180231',
    plaster:'ddaa65',plinth:'997461',line:1.04,trim:'6a402b',pipes:[.45],
    windows:[[6.46,3.15,6.93,3.89]]},
  '2884_2':{h:3.42,p:[363.1,849.9,359.6,856.2],photo:'1776946060.447690',
    plaster:'a2b3c5',plinth:'656f7a',line:.52,trim:'ede8df',
    windows:[[.78,1.24,2.56,2.48,.5],[5.65,1.98,6.26,2.52,.5]],door:[3.91,.16,4.67,2.42]},
  '2844_1':{h:4.03,old:7.21,p:[122.4,663,131.2,656.2],photo:'1776945960.110168',
    plaster:'c6ae9f',plinth:'947665',line:.95,trim:'dcd2c7',
    windows:[[3.93,1.92,5.28,3.38],[7.75,1.92,9.11,3.38]],attic:[5.55,5.66,7.27,6.13,.53]},
  '2003_0':{h:3.39,old:5,p:[143,699.2,140.4,695.9],photo:'1776945968.604879',
    plaster:'ded0ba',plinth:'877367',line:.88,trim:'5c3526',windows:[],gate:[1.32,.81,3.82,3.05]},
  '2618_6':{h:4.27,old:9.91,p:[372.7,445.8,350,429.2],photo:'1776946567.432130',
    plaster:'665553',plinth:'7a655e',line:.26,trim:'d7d4cb',
    windows:[[4.36,.74,6.46,3.32],[7.24,.74,9.56,3.32],[10.23,.74,12.58,3.32],
      [16.30,.74,18.64,3.32],[19.38,.74,21.74,3.32],[22.48,.74,24.80,3.32]],
    door:[13.59,.22,14.48,2.26],second:[14.78,.22,15.87,3.30]},
  '2634_6':{h:4.03,p:[317.2,405.2,296.8,390.3],photo:'1776946582.822551',
    plaster:'54535a',plinth:'725c50',line:.24,trim:'e3e1dc',
    windows:[[1.36,.69,3.47,3.12,.5],[4.30,.69,6.51,3.12,.5],
      [10.26,.69,12.68,3.12,.5],[13.17,.69,15.55,3.12,.5]],
    door:[7.34,.24,9.72,3.12],second:[16.50,.34,17.51,2.29]}
};

const same=(b,i,w)=>w&&b.c==='house'&&!b.west&&!b.zbgis&&!b.square&&!b.ho?.length&&
  b.p[i]&&!(b.f?.[i]&1)&&!b.sectionWindows?.[i]&&
  [...b.p[i],...b.p[(i+1)%b.p.length]].every((v,k)=>Math.abs(w.p[k]-v)<.001);

// The narrow outbuilding continues with a full gable. On Dukelských
// hrdinov the 6.72 m clipped gable sits below the ridge. The right
// slope follows h=13.96−.896u over 1,888 SRF1 returns. A second plane
// rises from the clipped gable and meets that slope 2.45 m inwards.
// The low left extension and unseen rear gable follow the BU edges.
function gable(b,i,w){
  const front=i,rear=(i+3)%4;
  const edge=(q,j,t,h)=>{
    const [x,z]=b.p[q],[u,v]=b.p[j];
    return [x+t*(u-x),z+t*(v-z),h];
  };
  const at=(t,h)=>edge(front,(front+1)%4,t,h);
  const end=(t,h)=>edge(rear,(rear+3)%4,t,h);
  if(b.i===2003){
    const v=[],t=[];
    for(const [rel,h] of [[0,3.39],[.613,5.31],[1,3.62]]){
      const j=v.length;
      v.push(at(rel,h),end(rel,h));
      if(j)t.push([j-2,j,j+1],[j-2,j+1,j-1]);
    }
    return {v,t,h:w.h,crest:5.31,edges:4,previous:[w.old]};
  }
  const ridge=at(.592,8.06),back=end(.593,8.06);
  const hip=ridge.map((x,j)=>x+(back[j]-x)*.286);
  const v=[at(0,4.03),at(.22,4.50),at(.444,6.72),at(.727,6.72),at(1,4.03),
    end(0,4.03),end(.226,4.50),back,end(1,4.03),hip];
  const t=[[0,1,6],[0,6,5],[1,2,9],[1,9,7],[1,7,6],[2,3,9],[3,4,9],[4,8,7],[4,7,9]];
  return {v,t,h:w.h,crest:8.06,edges:4,previous:[w.old]};
}

export function prepareHouseFronts61(models){
  for(const b of models){
    const i=b.i===2618?6:b.i===2003?0:b.i===2844?1:-1;
    if(i<0)continue;
    const w=houseFronts61[b.i+'_'+i];
    if(!same(b,i,w)||Math.abs(b.h-w.old)>.001||b.sectionEave||b.roof46||b.airborneRoof||
       b.ringHeights||b.p.length!==(i===6?13:4))continue;
    b.h=w.h;
    b.estimate={h:b.h,source:'scan'};
    b.calibrated=false;
    if(i===6){
      // 2618. The 28 m parapet reaches 4.53–4.69 m in consecutive
      // SRF1 strips. Taller returns belong to the adjoining 2616 and
      // 2629 beyond the party walls, and to wires over the back yard.
      b.rf={m:'flat'};b.r='roofBitumen';
      // Preserve the measured linear colour and source references when
      // replacing the old pitched roof with the registered flat deck.
      const f=b.roofFinish44;
      if(f && b.r!==f.key && albedo[f.key] && albedo[b.r])
        b.roofFinish44={...f,key:b.r,rgb:f.rgb.map((v,j)=>v*albedo[f.key][j]/albedo[b.r][j])};
      delete b.surveyRidge;delete b.rise;
    }else{
      b.roof46=gable(b,i,w);
      b.sectionEave=b.h;
      b.surveyRidge=b.roof46.crest;
      b.rise=b.surveyRidge-b.h;
      b.rf={m:'hip',e:b.p};
    }
  }
}

function joinery(f,q,trim,showroom){
  const {box,face}=f,{l,r,b,t,posts,door,gate}=q;
  const depth=showroom?.21:.14;
  f.side(l,b,t,-depth,0,1,stone);
  f.side(r,b,t,-depth,0,-1,stone);
  f.slab(l,r,t,-depth,0,[0,-1,0],stone);
  f.slab(l,r,b,-depth,0,[0,1,0],stone);
  box(l-.02,r+.02,b-.01,t+.01,-depth-.025,-depth,trim);
  if(gate){
    const wood=paint('472b20');
    for(let i=1;i<13;i++)face(l+i*(r-l)/13-.009,l+i*(r-l)/13+.009,b,t,-depth+.006,wood);
    box((l+r)/2-.02,(l+r)/2+.02,b,t,-depth,-depth+.034,wood);
    box(l+.03,r-.03,b+.08,b+.12,-depth,.024,iron);
    return;
  }
  const sill=door?b+.32:b+.065;
  // A showroom has a continuous sheet of glass with the transoms below.
  // The residential map contains a second, incompatible set of mullions.
  face(l+.052,r-.052,sill,t-.061,-depth+.01,undefined,showroom?'shopGlass':glass);
  for(const s of posts){
    const x=l+s*(r-l);
    box(x-.036,x+.036,b+.019,t-.023,-depth+.01,-depth+.058,trim);
  }
  if(showroom&&t>3.01){
    box(l,r,t-.77,t-.71,-depth+.01,-depth+.052,trim);
  }
  if(!door)box(l-.047,r+.047,b-.046,b,-depth+.008,.079,trim);
  else{
    box(r-.15,r-.11,b+.80,b+1.12,-depth+.02,-depth+.104,iron);
    const steps=Math.ceil(b/.18-.000001);
    for(let i=0;i<steps;i++)
      box(l-.076,r+.076,-.28,b*(1-i/steps),i*.265-.01,(i+1)*.265,stone);
  }
}

const letterRows=[
  ['Bez škodcov','e8e4de','28242c'],['PEKÁREŇ REJAN','574440','e8cc5b'],
  ['ŠTVORKOLKY','345863'],['LEASING','345863'],['PREDAJ / SERVIS','345863'],
  ['POŽIČOVŇA','345863'],['MOTOCYKLE','345863'],['CFMOTO','54535a']
];
const letters='skolskaLetters61';
function label(f,mats,j,l,r,b,t){
  const col=paint(letterRows[j][1]),d=.14;
  f.box(l,r,b,t,-.03,d,col);
  if(!mats||typeof document==='undefined')return;
  if(!Object.hasOwn(mats,letters)){
    const canvas=document.createElement('canvas');
    canvas.width=1024;canvas.height=1024;
    const ctx=canvas.getContext?.('2d');
    if(!ctx)return;
    ctx.textAlign='center';ctx.textBaseline='middle';
    letterRows.forEach(([text,bg,ink='ffffff'],idx)=>{
      ctx.fillStyle='#'+bg;ctx.fillRect(0,128*idx,1024,128);
      ctx.fillStyle='#'+ink;
      ctx.font='bold 83px Arial, sans-serif';
      ctx.fillText(text,512,128*idx+67,968);
    });
    const map=new CanvasTexture(canvas);map.colorSpace=SRGBColorSpace;
    mats[letters]=new MeshStandardMaterial({map,roughness:.64});
  }
  if(!mats[letters]?.map)return;
  const v=1-j/8;
  f.builder.addQuad(letters,f.p(l,b,d+.004),f.p(r,b,d+.004),f.p(r,t,d+.004),f.p(l,t,d+.004),
    [.006,v-.122],[.994,v-.122],[.994,v-.003],[.006,v-.003],f.n);
}

// The two yellow vertical captions sit on separate bakery windows.
// Only the printed bread advert is sampled from the reviewed crop,
// excluding the window frame, lettering and reflections to its left.
function bakeryWindows(f,mats){
  if(!mats||typeof document==='undefined')return;
  const key='bakeryCaptions62',poster='bakeryBread62';
  if(!Object.hasOwn(mats,key)){
    const c=document.createElement('canvas');
    c.width=256;c.height=1024;
    const ctx=c.getContext?.('2d');
    if(ctx){
      ctx.font='900 119px Arial, sans-serif';
      ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillStyle='#ffdb39';
      ['PEKÁREŇ','REJAN'].forEach((word,j)=>{
        [...word].forEach((letter,i)=>ctx.fillText(letter,64+128*j,(i+.54)*1024/word.length,116));
      });
      const texture=new CanvasTexture(c);
      texture.colorSpace=SRGBColorSpace;
      mats[key]=new MeshStandardMaterial({map:texture,alphaTest:.32,roughness:.48});
    }
    if(typeof document.createElementNS==='function'){
      const map=new TextureLoader().load('/textures/wall-reviews/2618_6.jpg');
      map.colorSpace=SRGBColorSpace;
      mats[poster]=new MeshStandardMaterial({map,roughness:.57});
    }
  }
  const ad=(m,l,r,b,t,u0,v0,u1,v1)=>{
    if(!mats?.[m]?.map)return;
    const pt=(x,y)=>f.p(x,y,-.132);
    f.builder.addQuad(m,pt(l,b),pt(r,b),pt(r,t),pt(l,t),
      [u0,v0],[u1,v0],[u1,v1],[u0,v1],f.n);
  };
  ad(key,19.5,19.84,.85,3.15,.003,0,.497,1);
  ad(key,22.58,22.93,.85,3.15,.503,0,.997,1);
  ad(poster,22.98,24.73,.815,2.50,416/641,1-174/218,526/641,1-81/218);
}

function shop(f,mats,b,w){
  const {L,box,face}=f;
  if(b.i===2618){
    const peach=paint('d49b7c'),ivory=paint('e5ccc1');
    box(.07,14.58,3.34,4.23,0,.065,ivory);
    box(.07,3.06,.12,3.36,0,.06,ivory);
    for(const [l,r] of [[3.06,4.32],[6.48,7.22],[9.58,10.21],[12.60,13.18]])
      box(l,r,.39,3.36,-.02,.18,peach);
    box(3.05,13.19,.25,.71,0,.20,peach);
    for(const [l,r] of [[13.18,13.58],[14.5,14.58]])box(l,r,.23,3.36,0,.06,ivory);
    box(13.18,14.58,2.31,3.36,0,.06,ivory);
    box(3.01,13.22,3.32,3.47,0,.23,peach);
    label(f,mats,0,6.92,9.63,3.57,4.04);
    label(f,mats,1,17.54,24.96,3.48,4.15);
    bakeryWindows(f,mats);
  }else{
    const clay=paint('755449'),grout=paint('b09583'),cream=paint('e3dbcb');
    box(.01,16.35,3.15,3.68,0,.095,cream);
    for(const [l,r] of [[.06,.35],[3.55,4.08],[6.60,7.15],[9.79,10.20],[12.79,13.11],[15.99,16.35],[17.78,18.22]]){
      const high=l>17?2.74:3.43;
      box(l,r,.26,high,0,.30,clay);
      for(let y=.4;y<high;y+=.17)face(l,r,y,y+.013,.302,grout);
    }
    for(const [l,r] of [[.08,7.22],[9.79,16.25]])box(l,r,.25,.64,0,.41,clay);
    const spans=[w.windows[0],w.windows[1],w.door,w.windows[2],w.windows[3]];
    spans.forEach(([l,,r,t],i)=>label(f,mats,i+2,l,r,t-.68,t-.062));
    label(f,mats,7,20.36,L-.17,2.81,3.66);
    // Round badge mounted independently beside the lettering.
    const cx=19.63,cy=3.22;
    const arc=(r,a,d)=>f.p(cx+r*Math.cos(a),cy+r*Math.sin(a),d);
    for(let i=0;i<32;i++){
      const a=i*Math.PI/16,b=(i+1)*Math.PI/16;
      f.builder.addQuad('plasterClean',arc(.46,a,.16),arc(.59,a,.16),arc(.59,b,.16),arc(.46,b,.16),
        [0,0],[1,0],[1,1],[0,1],f.n,paint('b9bdcc'));
    }
    for(const dy of [-.09,.09])box(cx-.315,cx+.315,cy+dy-.045,cy+dy+.045,.014,.163,paint('b9bdcc'));
  }
  box(.01,L-.01,b.h-.08,b.h+.10,-.04,.36,iron);
}

// Both collectors and a smaller skylight lie on the surveyed front pitch.
// The coefficient pair is from its existing triangles (14,9,7) and (14,7,12).
// Edges are kept on those faces, below the ridge and above the eave.
function collectors(f){
  const n=[f.a*.124-f.n[0]*.72,1,f.c*.124-f.n[2]*.72];
  const d=Math.hypot(...n),normal=n.map(s=>s/d);
  const panel=(a,r,lo,hi,z,tint)=>{
    const at=(u,v)=>f.p(u,5.987-.124*u-.72*v+z,v);
    f.builder.addQuad('plasterClean',at(a,hi),at(r,hi),at(r,lo),at(a,lo),
      [0,0],[1,0],[1,1],[0,1],normal,tint,true);
  };
  panel(7.63,9.78,-1.47,-.21,.095,iron);
  for(const x of [7.69,8.73])panel(x,x+.987,-1.409,-.27,.13,paint('36415a'));
  panel(5.23,6.01,-1.76,-.8,.07,stone);
  panel(5.29,5.95,-1.7,-.86,.10,paint('7c8994'));
}

function attic(f,q,base,colour,trim,wall){
  // This vent sits in the middle, level section of the clipped gable.
  joinery(f,q,trim,false);
  wall.cutStrip=(l,r,b,p,t)=>{
    if(q.l<=l||q.r>=r||Math.min(p,t)<=q.t+base)return false;
    f.face(l,r,b-base,q.b,0,colour);
    f.face(l,q.l,q.b,q.t,0,colour);
    f.face(q.r,r,q.b,q.t,0,colour);
    f.face(l,r,q.t,p-base,0,colour);
    return true;
  };
}

function fanlight(f){
  // Inset dark fanlight below the peak, behind a narrow plaster rim.
  const a=2.58,b=3.78;
  const arc=(r,j,d)=>f.p(a+r*Math.cos(j*Math.PI/12),b+r*Math.sin(j*Math.PI/12),d);
  for(let j=0;j<12;j++){
    f.builder.addTri('plasterClean',f.p(a,b,.045),arc(.53,j,.045),arc(.53,j+1,.045),
      [0,0],[1,0],[0,1],f.n,paint('3b2923'));
    f.builder.addQuad('plasterClean',arc(.53,j,.052),arc(.62,j,.052),arc(.62,j+1,.052),arc(.53,j+1,.052),
      [0,0],[1,0],[1,1],[0,1],f.n,iron);
  }
  f.box(a-.63,a+.63,b-.07,b,.002,.095,iron);
  f.box(a-.072,a+.072,3.32,3.59,.01,.16,iron);
}

export function renderHouseFront61(b,i,builder,base,walls,mats){
  if(b.i===4652||b.i===4655)return paired98(b,i,builder,base,walls,mats);
  if(b.i===3023)return bakulinyho67(b,i,builder,base,walls);
  const key=b.i+'_'+i,w=houseFronts61[key];
  if(!same(b,i,w)||Math.abs(b.h-w.h)>.001||
     (w.attic&&(!walls||b.roof46?.crest!==8.06))||
     (w.gate&&b.roof46?.crest!==5.31))return false;
  const f=localFacade47(b,i,builder,base),{box,L}=f;
  const plaster=paint(w.plaster),trim=paint(w.trim);
  const bay=([l,b,r,t,...posts])=>({l,b,r,t,posts});
  const cuts=w.windows.map(bay);
  const display=b.i===2634||b.i===2618;
  for(const item of [w.door,w.second,w.gate])if(item){
    const q=bay(item);
    if(w.gate)q.gate=true;
    else if(item[2]-item[0]>1)q.posts=[.5];
    q.door=!q.gate;
    cuts.push(q);
  }
  perforatedWall(builder,f.at(0,0),[f.a,f.c],f.n,L,base,-3,b.h,cuts,plaster);
  if(walls)walls[i]={tint:plaster,street:true,exposed:true};
  let left=0;
  for(const q of cuts.filter(q=>q.b<w.line).sort((a,b)=>a.l-b.l)){
    if(q.l>left)f.face(left,q.l,-.45,w.line,.009,paint(w.plinth));
    f.face(q.l,q.r,-.45,q.b,.009,paint(w.plinth));
    left=q.r;
  }
  f.face(left,L,-.45,w.line,.009,paint(w.plinth));
  for(const q of cuts)joinery(f,q,trim,display);
  if(w.attic){
    attic(f,bay(w.attic),base,plaster,trim,walls[i]);
    // 46 distinct returns at 8.38–8.54 m, clear of the diagonal
    // overhead line at d=−6.4 m. The smaller cap thickness is inferred.
    box(5.94,6.77,7.36,8.46,-5.15,-4.58,paint('b9a499'));
    box(5.88,6.83,8.46,8.54,-5.21,-4.52,iron);
  }
  if(w.gate)fanlight(f);
  for(const x of w.pipes??[])box(x-.053,x+.053,.13,b.h,0,.14,iron);
  for(const x of w.lights??[])box(x-.082,x+.082,3.32,3.48,.01,.21,iron);
  if(key==='2840_4'&&b.roof46?.crest===8.7155)collectors(f);
  if(display)shop(f,mats,b,w);
  return true;
}
