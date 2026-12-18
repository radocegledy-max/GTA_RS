import {CanvasTexture, Color, MeshStandardMaterial, SRGBColorSpace} from 'three';
import {localFacade47} from './retail47.js';

// Photo-cache 171a5fdaf9d2dbce6e6ee3f6, front 5778_0. Positions
// follow the 512 × 226 survey raster, before square-pixel conversion.
// Only two words are unambiguous. The right sign has no invented copy.
const colour=hex=>new Color('#'+hex).toArray();
const blue=colour('7799cb'), pipe=colour('5f646d'), steel=colour('82878d');
const words=[['VODA',155,195],['KÚRENIE',256,321]];
const name='supplyLetters69';
function lettering(mats){
  if(!mats||typeof document==='undefined')return false;
  if(Object.hasOwn(mats,name))return !!mats[name]?.map;
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=256;
  const ctx=canvas.getContext?.('2d');
  if(!ctx)return false;
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='98px Arial, sans-serif';ctx.fillStyle='#3862a1';
  words.forEach(([word],i)=>{
    ctx.save();
    ctx.translate(512,i*128+65);
    ctx.scale(984/Math.max(1,ctx.measureText(word).width),1);
    ctx.fillText(word,0,0);
    ctx.restore();
  });
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;
  mats[name]=new MeshStandardMaterial({map,alphaTest:.32,roughness:.8});
  return true;
}
export function supplyHall69(b,builder,base,openings,mats){
  const {p,box,face,n,L}=localFacade47(b,0,builder,base);
  const x=pixel=>pixel*L/512,y=pixel=>b.h*(1-pixel/226);
  const bands=lettering(mats);
  for(const [j,[,l,r]] of words.entries()){
    if(!bands)break;
    const u=x(l),v=x(r),s=y(99),t=y(52),end=1-j*.5;
    builder.addQuad(name,p(u,s,.049),p(v,s,.049),p(v,t,.049),p(u,t,.049),
      [.002,end-.497],[.998,end-.497],[.998,end-.003],[.002,end-.003],n);
  }
  // The paint runs behind the windows. Split it at each jamb, never
  // drawing across the recessed glass or the loading door.
  const height=u=>Math.min(y(40),y(145)+(u-x(196))*(y(40)-y(145))/x(218));
  const starts=[0,...openings.flatMap(q=>[q.l,q.r]),x(414)].sort((a,b)=>a-b);
  for(const [i,l] of starts.entries()){
    const r=starts[i+1];
    if(!r||l>=x(414))break;
    const mid=(l+r)/2;
    const q=openings.find(a=>a.l<mid&&a.r>mid);
    const low=q?.t??.56;
    if(height(l)<=low||height(r)<=low)continue;
    builder.addQuad('plasterClean',p(l,low,.012),p(r,low,.012),p(r,height(r),.012),p(l,height(l),.012),
      [0,0],[1,0],[1,1],[0,1],n,blue);
  }
  for(const q of openings){
    if(q.kind==='gate')continue;
    if(q.b>.56&&height((q.l+q.r)/2)>q.b)face(q.l,q.r,.56,q.b,.012,blue);
    for(let i=1;i<=5;i++){
      const centre=q.b+(q.t-q.b)*i/6;
      box(q.l+.01,q.r-.01,centre-.025,centre+.025,-.068,-.016,steel);
    }
  }
  // Three downpipes are visible. Centre them over masonry between bays.
  for(const i of [0,4,8]){
    const u=(openings[i].r+openings[i+1].l)*.5;
    box(u-.085,u+.085,0,b.h-.08,.018,.188,pipe);
    for(const level of [.86,4.2,7.36])box(u-.103,u+.103,level,level+.088,.012,.213,steel);
  }
  box(x(436),L-.08,y(119),y(59),-.01,.123,pipe);
  face(x(437),L-.18,y(117),y(61),.129,colour('e7e6db'));
  face(x(439),L-.21,y(103),y(76),.135,colour('efd75d'));
  face(x(439),x(448),y(102),y(78),.141,colour('39588d'));
}
