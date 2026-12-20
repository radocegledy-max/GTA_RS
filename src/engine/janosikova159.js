import {localFacade47} from './retail47.js';

// Jánošíkova 1524. On 607_1 the pavement of the elevated pass is at
// ~4.95 m and the five projected slabs start at 7.8, 10.6, 13.4,
// 16.2 and 19.0. Use the spacing, never its absolute height. A return
// at the opposite end also covers the first two lower deck levels.
const groups=[0,4,5,9,10,14];
const pale=[.726,.683,.646],light=[.855,.829,.786],blush=[.666,.471,.467];
const red=[.404,.091,.053],concrete=[.397,.382,.37];
export function janosikova159(b,i,source){
  if(i!==1)return source;
  return source.map(c=>{
    if(!groups.includes(c.axis)||c.row<1)return c;
    const x=(c.l+c.r)/2,y=.14+2.8*c.row;
    return {...c,l:x-1.06,r:x+1.06,b:y,t:y+2.47,balcony:true,deck:3.34,
      skol60:true,panes:3,reach:.93,hood:c.row===5,slabPaint:light,
      panel:c.axis===9||c.axis===10?blush:pale};
  });
}

// The covers are offset relative to the actual door centres. Verify
// the two outer limits separately: the 3.6 m wall module is narrower
// than the projecting fascia. Only the first hood shows a red finish.
export function janosikovaEntry159(b,u,builder,base,dem,grid,addDoor){
  const f=localFacade47(b,1,builder,base),k=Math.round((u-9.18)/18.1);
  const x=8.54+18*k,d=1.16,g=dem.surfaceAt(...f.at(u,0))-base;
  const [X,Z]=f.at(u,0),colour=k===0?red:concrete;
  f.box(x-2.17,x+2.17,g+2.80,g+2.98,-.015,d,colour);
  for(const a of [x-1.76,x+1.81]){
    f.box(a-.105,a+.105,g-.38,g+2.8,-.012,d-.065,colour);
    grid.addPolygon([f.at(a-.105,0),f.at(a-.105,d-.065),f.at(a+.105,d-.065),f.at(a+.105,0)]);
  }
  addDoor(X,base+g,Z,f.n[0],f.n[2],f.a,f.c,Math.atan2(-f.c,f.a),1.43,2.16);
}
