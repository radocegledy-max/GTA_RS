// v80 roof coverings read on the street views. The tint of a roof came from
// the ortho photograph, where a sunlit dark tile often reads as sand. A roof
// whose drawn colour is clearly another one than the covering that was read
// (much lighter or darker, or another hue) takes the colour of its class;
// a roof that agrees keeps its own measured tint.
import stored from '../data/coverings80.json' with {type:'json'};
import mean from '../data/roof-albedo.json' with {type:'json'};
export const COLOURS={tmavocervena:'#7a443c',hnedocervena:'#86503f',oranzova:'#a5684f',cervena:'#96543f',tmavosivohneda:'#5f544d',
  sivohneda:'#7a6c60',tmavohneda:'#654a40',hneda:'#7f5e4d',antracit:'#4b4e53',tmavosiva:'#55585d',svetlosiva:'#a9abac',siva:'#77797a'};
const lin=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
const rgb=h=>[1,3,5].map(i=>lin(parseInt(h.slice(i,i+2),16)/255));
const lum=c=>.2126*c[0]+.7152*c[1]+.0722*c[2];
const share=c=>{const s=c[0]+c[1]+c[2];return c.map(v=>v/s);};
export function covering80(b,key,tint){
  if(!b.finish80||b.roof78)return null;
  const word=stored.roofs[b.partOf??b.i],plain=key.replace(/^rs_/,'');
  if(!word||!mean[plain])return null;
  const [kind,name]=word.split(' '),want=rgb(COLOURS[name]);
  const drawn=mean[plain].map((v,i)=>v*(tint?.[i]??1)),k=lum(drawn)/lum(want);
  const hue=Math.max(...share(drawn).map((v,i)=>Math.abs(v-share(want)[i])));
  if(k<1.22&&k>.72&&hue<.09)return null;
  const grey=/siva|antracit/.test(name);
  const to=kind==='p'?(plain==='roofBitumen'?'roofBitumen':'roofFlatWhite'):grey?'roofSlate':'roofTerra';
  return {key:to,rgb:want.map((v,i)=>v/mean[to][i])};
}

// Weathered tiles do not shine. With the reflection of a new glazed surface
// a dark roof turned white wherever the low sun stood behind it.
export function matt80(m){
  m.roughness=1;
  m.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\n  material.specularColor*=.2;material.specularF90=.2;');
  };
  m.customProgramCacheKey=()=>'matt80';
}
