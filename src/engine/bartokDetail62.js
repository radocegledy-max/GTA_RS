import {CanvasTexture,Color,MeshStandardMaterial,SRGBColorSpace} from 'three';
import {localFacade47} from './retail47.js';
import {retailDoor,retailLayout} from './retailSurvey.js';

// Match the actual SRF1 spans in the retail inventory. The bistro has a
// separate carriage gate to the right of its door, with no display behind it.
export function bartokCounter62(b,i){
  if(i!==1||(b.i!==2391&&b.i!==2395)||b.zbgis||b.f[i]&1||!b.bartok46)return;
  const [x,z]=b.p[i],[u,v]=b.p[i+1],bistro=b.i===2391;
  const cells=retailLayout({...b,h:7.8},1,Math.hypot(u-x,v-z),()=>0);
  const levels=[[],[]];
  for(const {l,r,b,t,kind} of cells)levels[+(kind==='window')].push({x:(l+r)/2,w:r-l,b,t,type:kind});
  levels[0].push({x:retailDoor(b,1),w:bistro?.963:1.247,type:'door',t:bistro?3.03:2.56,recess:bistro?.31:.57});
  if(bistro)levels[0].push({x:9.23,w:2.11,type:'portal',t:3.26});
  levels[0].sort((a,b)=>a.x-b.x);
  return {eave:7.8,style:'house',color:bistro?'#cd9c86':'#d6c9bc',trim:'#f1e4d8',
    casement:bistro?'#623427':'#6d4730',woodenPortal:bistro,
    floors:levels.map(openings=>({bottom:0,top:3,openings})),
    notes:'Výklady a poschodie podľa farebného rezu SRF1 a snímky '+b.i+'_1. Menšie nápisy nie sú čitateľné.'};
}

const paint=s=>new Color('#'+s).toArray();
const pale=paint('ede2d4'),brick=paint('975642'),stone=paint('b9a593'),iron=paint('473731');
const wood=paint('7a442d'),red=paint('b1472f'),blue=paint('268f9e'),teal=paint('465673');
const keys=new Set(['2388_1','2389_1','2391_1','2395_0','2395_1','2395_3']);

// Typeset only words readable in the registered photographs. No guessed
// trading name or pasted photo of the entrance.
function lettering(mats,bistro){
  if(!mats||typeof document==='undefined')return;
  const key=bistro?'bartokBistro62':'bartokFood62';
  if(Object.hasOwn(mats,key))return mats[key]?.map?key:null;
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=112;
  const ctx=canvas.getContext?.('2d');
  if(!ctx)return;
  ctx.fillStyle=bistro?'#189aaa':'#fff9ed';ctx.fillRect(0,0,1024,112);
  ctx.textAlign='center';ctx.textBaseline='middle';
  if(bistro){
    ctx.fillStyle='#f8f6e8';ctx.font='bold 76px Arial, sans-serif';
    ctx.fillText('ÁZIJSKÉ BISTRO',512,60,890);
  }else{
    ctx.font='bold 33px Arial, sans-serif';ctx.fillStyle='#ac3932';
    ctx.fillText('OVOCIE – ZELENINA',209,30,392);
    ctx.fillText('GYÜMÖLCS – ZÖLDSÉG',209,71,392);
    ctx.fillStyle='#45834a';
    ctx.fillText('POTRAVINY',816,30,350);
    ctx.fillText('ÉLELMISZER',816,71,350);
    ctx.fillRect(0,96,1024,16);
  }
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;
  mats[key]=new MeshStandardMaterial({map,roughness:.72});
  return key;
}

// Foreground objects can hide the lower quarter of the street windows.
// SRF1 pass 43 resolves the same transom across all nine openings and
// the red cabinet (u=9.25–13.54, v=.76). Its lettering is not legible.
// The narrow subdivision lines approximate the colour breaks in the scan.
function glazedCorner84(b,i,builder,base,plan,collision){
  const f=localFacade47(b,i,builder,base),k=b.h/plan.eave;
  const frame=paint('2d292b'),milk=paint('b8b8ba'),steel=paint('787779');
  const box=(l,r,s,t,d,e,col)=>f.box(l,r,s*k,t*k,d,e,col);
  const strip=(l,r,s,t,d,col)=>f.face(l,r,s*k,t*k,d,col);
  for(const {x,w,recess} of plan.floors[0].openings){
    const l=x-w/2,r=x+w/2;
    box(l,r,3.015,3.132,-recess+.008,-recess+.097,frame);
    if(i===2){
      strip(l+.064,l+w/3-.034,.26,3.01,-recess+.012,milk);
      strip(r-w/3+.034,r-.064,.26,3.01,-recess+.012,milk);
    }
    if(i===1&&x<10){
      // Lower half of the two glazed entrance assemblies.
      box(x-w/6,x+w/6,2.38,2.45,-recess+.003,-recess+.096,frame);
      box(x+w/6-.125,x+w/6-.091,1.11,1.48,-recess+.003,-recess+.136,steel);
    }
  }
  if(i===3){
    for(const x of [4.51,8.19,11.86,15.54])box(x-.054,x+.054,3.68,3.82,0,.142,steel);
    box(8.15,12.23,5.08,5.98,0,.083,paint('e1dfde'));
  }
  if(i!==1)return;
  box(4.46,5.79,1.35,2.2,0,.069,paint('e1dfde'));
  const left=9.25,right=13.54,front=.741;
  box(left,right,-.26,.31,0,front,steel);
  box(left,right,.31,1.93,0,front,paint('992533'));
  box(left-.027,right+.027,1.93,2.15,0,.796,steel);
  for(const y of [.65,1.15,1.46,1.74])strip(left,right,y,y+.019,front+.011,paint('651e2d'));
  for(let j=1;j<10;j++){
    const u=left+(right-left)*j/10;
    strip(u-.011,u+.011,.31,1.93,front+.012,paint('651e2d'));
  }
  collision?.addPolygon?.([f.at(left,0),f.at(right,0),f.at(right,front),f.at(left,front)]);
}

export function renderBartokDetail62(b,i,builder,base,plan,terrain,mats,collision){
  if(b.i===3102&&i>=1&&i<=3&&plan.eave===6.58&&!b.zbgis&&!(b.f[i]&1))
    return glazedCorner84(b,i,builder,base,plan,collision);
  const k=b.i+'_'+i;
  if(!keys.has(k)||b.zbgis||b.f[i]&1||!b.bartok46)return;
  const {p,at,n,L,a,c,face,box}=localFacade47(b,i,builder,base);
  const y=v=>v*b.h/plan.eave;
  const band=(l,r,s,t,d,col,back=-.012)=>box(l,r,y(s),y(t),back,d,col);
  const strip=(l,r,s,t,d,col)=>face(l,r,y(s),y(t),d,col);
  const lower=plan.floors[0].openings,upper=plan.floors[1].openings;
  const pipe=u=>{
    band(u-.053,u+.053,.04,plan.eave-.15,.205,iron);
    strip(u-.025,u-.007,.05,plan.eave-.15,.21,stone);
  };
  if(b.i===2388||b.i===2389){
    // Steps from the street into the recessed threshold. A separate low
    // collider covers just the part standing outside the wall.
    const {x,w,landing}=lower[0],l=x-w/2,r=x+w/2;
    const start=terrain(x),count=b.i===2388?2:3,depth=b.i===2388?.56:1.13;
    for(let j=0;j<count;j++){
      const lo=start+j*landing/count,hi=start+(j+1)*landing/count,d=depth*(count-j)/count;
      box(l,r,j?lo:start-.085,hi-.032,-.01,d,stone);
      box(l,r,hi-.032,hi,-.01,d+.018,pale);
    }
    const [X,Z]=at(x,depth/2);
    collision?.addOrientedBox?.(X,Z,w/2,depth/2,Math.atan2(-c,a));
    band(l+.037,r-.037,2.924,3.048,.153,b.i===2388?teal:wood);
    if(b.i===2388){
      // A dark rectangular inset between the two tall window surrounds.
      band(6.27,7.738,2.28,4.44,.044,teal);
      band(6.25,7.758,4.439,4.526,.112,pale);
      band(4.14,4.84,.46,.858,.083,iron);
      for(let j=0;j<4;j++)strip(4.19+j*.16,4.22+j*.16,.47,.843,.093,stone);
    }else{
      // Three blind arches over straight lintels on no. 14.
      for(const {x,w} of lower.slice(1)){
        for(const u of [x-w/2-.138,x+w/2])band(u,u+.138,.98,3.058,.09,pale);
        band(x-w/2-.22,x+w/2+.22,3.04,3.098,.124,pale);
        for(const radius of [.682,.862])for(let j=0;j<16;j++){
          const point=(m,r)=>p(x+r*Math.cos(m*Math.PI/16),y(3.094+r*Math.sin(m*Math.PI/16)),.105);
          builder.addQuad('plasterClean',point(j,radius),point(j,radius+.081),
            point(j+1,radius+.081),point(j+1,radius),[0,0],[1,0],[1,1],[0,1],n,pale);
        }
      }
      band(r+.018,L-.01,.022,.877,.066,stone);
    }
    return;
  }
  if(k==='2395_0'){
    for(const mid of [6.45,11.06,15.57,19.5,24.38]){
      band(mid-.53,mid+.53,.1,6.55,.066,pale);
      for(let z=.56;z<4;z+=.55)strip(mid-.52,mid+.52,z,z+.016,.076,stone);
    }
    for(const [l,r] of [[.01,12.524],[14.19,L-.01]])band(l,r,3.956,4.1,.195,pale);
    for(const u of [23.68,24.84,26.04]){
      band(u-.144,u+.144,3.07,3.39,.08,iron);
      strip(u-.125,u+.125,3.226,3.244,.094,stone);
    }
    for(const h of [3.8,4.9])band(12.59,14.11,h,h+.072,-.082,wood,-.14);
    band(12.66,14.04,2.293,2.573,.073,wood);
    pipe(.34);
    return;
  }
  if(k==='2395_3'){
    band(.297,1.871,2,3.016,.093,pale);
    strip(.42,1.723,2.642,2.782,.113,red);
    band(4.64,6.14,.443,1.171,.108,stone);
    strip(5.372,5.406,.46,1.152,.113,iron);
    for(let x=2.17;x<3.12;x+=.184)strip(x,x+.025,1.135,3.24,.081,iron);
    for(let z=1.3;z<3.23;z+=.206)strip(2.103,3.146,z,z+.019,.091,iron);
    return;
  }
  const bistro=b.i===2391;
  const [l,r,s,t]=bistro?[.424,7.793,3.292,3.932]:[1.31,10.43,2.621,3.57];
  band(l-.072,r+.072,s-.058,t+.07,.206,bistro?brick:stone);
  band(l,r,s,t,.227,bistro?blue:pale);
  const letters=lettering(mats,bistro);
  if(letters)face(l,r,y(s),y(t),.237,undefined,letters);
  for(const {x,w,b,t} of upper){
    for(const u of [x-w/2-.11,x+w/2])band(u,u+.11,b-.057,t+.061,.078,pale);
    band(x-w/2-.2,x+w/2+.2,b-.17,b-.102,.152,bistro?brick:iron);
    if(bistro){
      band(x-.809,x+.809,t+.032,t+.111,.139,stone);
      builder.addTri('plasterClean',p(x-.762,y(t+.112),.094),p(x+.762,y(t+.112),.094),
        p(x,y(t+.432),.094),[0,0],[1,0],[.5,1],n,brick);
    }
  }
  if(bistro){
    band(.038,L-.038,4.057,4.294,.211,brick);
    for(const {x,w} of lower.filter(o=>o.type==='shop')){
      band(x-w/2,x+w/2,2.548,2.976,.105,brick);
      const u=x<4?x+w/2-.308:x-w/2+.308;
      band(u-.22,u+.22,2.582,2.919,.437,pale,.103);
      strip(u-.147,u+.079,2.623,2.881,.447,iron);
      for(let j=0;j<5;j++)strip(u-.141,u+.076,2.65+j*.048,2.661+j*.048,.451,stone);
    }
    for(const u of [.371,7.37])for(let j=0;j<8;j++){
      const z=4.416+j*.358;
      band(u-.193,u+.193,z,z+.326,.101,pale);
    }
  }else{
    band(6.178,7.563,.593,2.554,.073,pale);
    band(6.819,7.477,1.128,1.939,.081,greyPanel);
    band(.055,L-.055,3.987,4.139,.173,pale);
    pipe(.617);
  }
}
const greyPanel=paint('8d9096');
