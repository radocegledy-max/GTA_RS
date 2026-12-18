import {Color} from 'three';

// Súp. č. 59. Matching dark letters on the front and return in runs
// 25 and 43. Only legible text and the four stars are reproduced.
// Initials and the mark above them are not sharp enough to transcribe.
const ink=new Color('#40383c').toArray();
const strokes={
  H:'0006 4046 0343',O:'0006 0646 4640 4000',T:'0646 2620',
  E:'0006 0646 0343 0040',L:'0600 0040',W:'0610 1023 2330 3046',
  N:'0006 0640 4046',S:'0040 4043 4303 0306 0646',
};

export function hotel59Sign(builder,point,normal,centre,y){
  function line(a,b,c,d,w){
    const s=w/Math.hypot(c-a,d-b),x=(d-b)*s,z=(a-c)*s;
    const at=(u,v,r)=>point([centre+u+x*r,y+v+z*r,.038]);
    builder.addQuad('plasterClean',at(a,b,1),at(c,d,1),at(c,d,-1),at(a,b,-1),
      [0,0],[1,0],[1,1],[0,1],normal,ink);
  }
  for(const [text,step,h]of [['HOTEL',.302,.88],['WELLNESS',.298,0]]){
    for(let i=0;i<text.length;i++){
      const left=(i-(text.length-1)/2)*step-.102;
      for(const path of strokes[text[i]].split(' ')){
        const [a,b,c,d]=Array.from(path,Number);
        line(left+.051*a,h+.055*b,left+.051*c,h+.055*d,.033);
      }
    }
  }
  for(const x of [-.564,-.188,.188,.564]){
    const ray=i=>[x+.087*Math.sin(i*Math.PI*.4),.601+.087*Math.cos(i*Math.PI*.4)];
    for(let j=0;j<5;j++)line(...ray(j),...ray(j+2),.016);
  }
}
