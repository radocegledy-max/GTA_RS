// Župný dom. Particular details on atlas_11 and SRF1, in local metres.
// In the five-axis ranges only the middle three windows have triangular
// hoods. On the four-axis return only the inner pair does. The projecting
// bays have a rounded hood with a raised roundel over the paired windows.
const pale=[.913,.771,.551],ochre=[.61,.376,.216],shadow=[.32,.18,.108];
const umber=[.162,.069,.043],red=[.239,.071,.047],iron=[.064,.057,.05];
const key='plasterClean';
const long=new Set([2,21,28,44]),paired=new Set([0,18,26,30,42,46]);
const single=new Set([3,23,32,40,98]);
export function countyRelief61({builder,i,L,h,scale,floors,n,at,band,ground}){
  if(!long.has(i)&&!paired.has(i)&&!single.has(i)&&i!==36)return;
  const [low,mid,top]=floors;
  const quad=(c,p,q,r,s,N=n)=>builder.addQuad(key,p,q,r,s,[0,0],[1,0],[1,1],[0,1],N,c);
  const jambs=(l,r,s,t,d,col)=>{
    quad(col,at(l,s,.005),at(l,t,.005),at(l,t,d),at(l,s,d),[-n[2],0,n[0]]);
    quad(col,at(r,s,d),at(r,t,d),at(r,t,.005),at(r,s,.005),[n[2],0,-n[0]]);
  };
  const ledge=(l,r,s,t,d,col=pale)=>{
    band(l,r,s,t,d,col);
    jambs(l,r,s,t,d,col);
    quad(ochre,at(l,s,.01),at(r,s,.01),at(r,s,d),at(l,s,d),[0,-1,0]);
    quad(col,at(l,t,d),at(r,t,d),at(r,t,.01),at(l,t,.01),[0,1,0]);
  };
  const crest=(x,y,w,rise,d,col)=>{
    for(let j=0;j<14;j++){
      const left=j/7-1,right=(j+1)/7-1;
      const p=a=>at(x+w*a,y+.035+rise*Math.sqrt(Math.max(0,1-a*a)),d);
      quad(col,at(x+w*left,y,d),at(x+w*right,y,d),p(right),p(left));
    }
  };
  const circle=(x,y,r,d,color)=>{
    const p=a=>at(x+r*Math.cos(a*Math.PI/8),y+r*Math.sin(a*Math.PI/8),d);
    for(let j=0;j<16;j++)builder.addTri(key,at(x,y,d),p(j),p(j+1),[.5,.5],[1,0],[1,1],n,color);
  };
  // The keystone tapers in towards the opening. Its head projects into
  // the string course. The shallow grey band is stone under the first row.
  const belt=(mid.bottom+low.top)/2;
  ledge(0,L,belt-.25,belt-.18,.167,ochre);
  ledge(0,L,mid.bottom-.23,mid.bottom-.15,.16);
  for(const {x,w,type} of low.openings){
    if(type==='portal')continue;
    const z=low.top;
    quad(pale,at(x-.135,z+.025,.222),at(x+.135,z+.025,.222),
      at(x+.348,z+.664,.222),at(x-.348,z+.664,.222));
    ledge(x-.34,x+.34,z+.65,z+.72,.243,ochre);
    ledge(x-w/2-.095,x+w/2+.095,low.bottom-.077,low.bottom-.012,.191,umber);
    if(i===2){
      // Three barred basement lights below the northern return. The
      // image is cut off below the grilles, stop at sampled ground.
      const z0=Math.max(.43,ground(x)/scale+.08);
      if(z0<1.46){
        band(x-.53,x+.53,z0,1.53,.08,iron);
        for(let j=-2;j<=2;j++)band(x+j*.173-.017,x+j*.173+.017,z0,1.53,.098,shadow);
        ledge(x-.6,x+.6,1.53,1.64,.148);
      }
    }
  }
  for(const [j,{x,w}] of mid.openings.entries()){
    const s=mid.bottom,t=mid.top;
    for(const dir of [-1,1]){
      const u=x+dir*(w/2+.071);
      if(paired.has(i)&&((j===0&&dir>0)||(j===1&&dir<0)))continue;
      band(u-.06,u+.06,s,t+.08,.123,pale);
      ledge(u-.11,u+.11,t-.055,t+.093,.191,ochre);
    }
    ledge(x-w/2-.11,x+w/2+.11,s-.126,s-.061,.223,umber);
  }
  const pediment=(x,w,y,depth,color)=>{
    const v=(u,t)=>at(x+u,y+t,depth);
    builder.addTri(key,v(-w,0),v(w,0),v(0,w*.51),[0,0],[1,0],[.5,1],n,color);
  };
  for(const [j,{x,w}] of top.openings.entries()){
    const s=mid.top+.273;
    ledge(x-w/2-.125,x+w/2+.125,top.bottom-.146,top.bottom-.078,.211,umber);
    if(paired.has(i)||i===3||i===23){
      ledge(x-1.28,x+1.28,s-.058,s+.041,.265,ochre);
      crest(x,s,.86,.956,.213,ochre);
      crest(x,s,.75,.83,.225,pale);
      crest(x,s,.64,.706,.243,shadow);
      circle(x,s+.271,.312,.258,ochre);
      circle(x,s+.271,.241,.266,pale);
    }else if(long.has(i)&&j>0&&(j<top.openings.length-1||i===2)){
      ledge(x-1.15,x+1.15,s-.105,s+.006,.263,ochre);
      pediment(x,1.14,s,.226,pale);
      pediment(x,.923,s+.042,.235,shadow);
      pediment(x,.809,s+.062,.242,ochre);
    }else{
      const width=Math.min(.99,x-.023,L-x-.023);
      ledge(x-width,x+width,s-.108,s+.01,.256,ochre);
      band(x-width+.086,x+width-.086,s+.01,s+.68,.119,pale);
      circle(x,s+.325,.281,.163,ochre);
      circle(x,s+.325,.223,.171,shadow);
    }
  }
  if(i===36){
    // Pilasters remain below the cornice. Close the soffit across the
    // old shallow cadastral returns. Keep the two upper lights unobscured.
    for(const x of [.46,L-.46]){
      band(x-.29,x+.29,ground(x)/scale,3.51,.304,pale);
      jambs(x-.29,x+.29,ground(x)/scale,3.51,.304,pale);
      ledge(x-.38,x+.38,3.45,3.66,.374,ochre);
    }
    ledge(0,L,h-.14,h,.415,pale);
    crest(2.48,2.52,.68,.38,.189,ochre);
  }
  // The wall by the double door is free of a vertical drain. The
  // darker red downpipes are on the returns and the ends of the bays.
  if([2,28,30,32,42,44,46].includes(i)){
    const x=i===2?1.77:i===28?L-.11:.11;
    const bottom=ground(x)/scale;
    band(x-.061,x+.061,bottom,h-.05,.324,red);
    jambs(x-.061,x+.061,bottom,h-.05,.324,red);
    band(x-.021,x+.003,bottom,h-.05,.33,ochre);
    for(const y of [2.78,7.07,11.85])band(x-.084,x+.084,y,y+.074,.337,iron);
  }
}
