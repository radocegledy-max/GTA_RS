// v61: what the photo crop 4801_gymEnd and a second look at the airborne
// scan add to the gym of the Gymnázium (gymnasium60.js): a small hip over the
// far gable, the large round-headed window in it, grey render, and the annex
// at its height above the street datum. Numbers and what stays unverified:
// gymnasium61.json.
import {Color} from 'three';
import data from '../data/gymnasium61.json' with {type:'json'};

export const gymnasium61=data;
const tone=hex=>new Color(hex).toArray();
export const hall61=tone(data.wall.hex);
export const annexH61=data.annex.h;
export const hip61=data.hip;

// Upper edge of the gable under the hip: [s, height] from left to right.
export function gableTop61(roofAt,ridgeS,slope){
  const d=(roofAt(ridgeS)-data.hip.h)/slope;
  return [[ridgeS-d,data.hip.h-.04],[ridgeS+d,data.hip.h-.04]];
}

// Round-headed window: frame and glass lie on the wall, no reveal is known.
export function gableWindow61(builder,at,n){
  const w=data.window,r=w.w/2,frame=tone(w.frame),glass=tone(w.glass);
  const shape=(grow,d)=>{
    const out=[[w.s-r-grow,w.sill-grow],[w.s+r+grow,w.sill-grow]];
    for(let i=0;i<=16;i++){
      const a=Math.PI*i/16;
      out.push([w.s+(r+grow)*Math.cos(a),w.spring+(w.crown-w.spring)/r*(r+grow)*Math.sin(a)]);
    }
    return out.map(([s,y])=>at(s,y,d));
  };
  const fan=(pts,rgb)=>{
    for(let i=1;i+1<pts.length;i++)builder.addTri('plasterClean',pts[0],pts[i],pts[i+1],[0,0],[1,0],[1,1],n,rgb);
  };
  fan(shape(.14,.03),frame);
  fan(shape(0,.05),glass);
}
