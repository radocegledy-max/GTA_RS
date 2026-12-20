import {courtShell158} from './novomeskeho158.js';

// Novomeského 1752, six raised staircases. Wall coordinates start at
// b.p[i]. Rectified photographs 933_15, _21, _28, _34 and _54 show
// different opening widths and cladding, checked against SRF1 returns.
const fronts={
  15:[[4.37,7.88]],21:[[1.46,5.08,8.68],[1]],28:[[.97,4.52,8.01],[1]],
  34:[[1.59,5.14,8.77,12.02],[1,2]],40:[[2.49,6.12,9.40],[1]],
  47:[[2.33,5.94,9.55,13.18],[1,2]],53:[[1.10,4.68]]
};
// Edges 7 and 11 are already offset in plan. Edge 9 is the one
// three-window bay without a loggia in the middle.
const courts={
  5:[[1.20,4.54,8.02],[1]],7:[[1.91],[0]],9:[[1.10,4.53,8.08],[],[1]],11:[[1.99],[0]],
  13:[Array.from({length:15},(_,j)=>1.05+3.606*j),[1,2,4,8,10,12],[6,14]],
  14:[[9.34],[]],54:[[2.47,6.16,9.77],[1,2]]
};
// First & last vertex of each stair projection, distance from the
// first return to the stair centre, and approximate measured rise.
// Two landings cross a split in the cadastral ring.
const runs=[[17,18,1.76,1.43],[23,25,1.22,1.42],[30,31,1.64,1.41],
  [36,37,1.85,1.43],[42,44,1.96,1.41],[49,50,1.64,1.40]];
const core=[.395,.054,.078],sand=[.804,.583,.398],red=[.546,.103,.119];
const shade=[.317,.086,.093],panel=[.731,.157,.179];
const isSlab=b=>b.i===933&&b.c==='cinziak'&&(b.p?.length===58||b.court158&&b.p?.length===60)&&b.series?.floors===8;
const length=([x,z],[a,d])=>Math.hypot(a-x,d-z);

export function prepareNovomeskeho71(models){
  for(const b of models){
    if(!isSlab(b))continue;
    const edges={...b.series.edges};
    for(const [key,[xs,wide]] of Object.entries(fronts)){
      const windows=xs.map((x,j)=>[x,wide?.includes(j)?2.04:1.47]);
      edges[key]={windows,balconies:[],surveyKey:'933_'+key};
    }
    for(const [key,[xs,decks,wide]] of Object.entries(courts)){
      edges[key]={windows:xs.map((x,j)=>[x,decks.includes(j)?2.1:wide?.includes(j)?2.04:1.46]),balconies:decks};
      if(key==='14')edges[key].cellar=[];
      if(key==='54')edges[key].surveyKey='933_54';
    }
    // Preserve the registered footprint for selection and export.
    // These are access axes on that footprint, not doors at pavement level.
    const entrances=runs.map(([edge,k,x])=>{
      const door={edge,x,confirmed:true};
      if(k>edge+1)door.span=length(b.p[edge],b.p[edge+1])+length(b.p[edge+1],b.p[k]);
      return door;
    });
    // The local scans have different vertical datums on opposing
    // faces. The first sill is ~3.1 above a walkway near -0.4 on
    // the north, ~4.6 above +0.9 on the south.
    b.series={...b.series,edges,entrances,sill:3.67,basement:core,serviceBand:[1.14,2.05]};
  }
}

// The perimeter includes the complete approaches. Above the canopy,
// SRF1 shows a front at the shallower return, not at the first tread.
// Preserve each adjacent window edge and all original indices.
export function novomeskehoShell71(b){
  if(!isSlab(b)||b.rimavaFlights||b.series.entrances?.length!==6)return b;
  const p=b.p.slice(),flights=[];
  for(const [j,k,axis,rise] of runs){
    const [a,c]=p[j],[v,w]=p[k],[X,Z]=p[k+2];
    const len=length(p[j],p[k]),tx=(v-a)/len,tz=(w-c)/len;
    const foot=(X-a)*tz-(Z-c)*tx,span=(X-a)*tx+(Z-c)*tz;
    if(foot<2.35||foot>3.32||span<axis+.95||span>5.33)return b;
    const l=a+tz*foot,r=c-tx*foot;
    for(let i=j;i<=k;i++){
      const along=(p[i][0]-a)*tx+(p[i][1]-c)*tz;
      p[i]=[l+tx*along,r+tz*along];
    }
    p[k+1]=[l+tx*(len+span)*.5,r+tz*(len+span)*.5];
    // The slope is measured, tread count and railing profiles estimated.
    const count=9,lip=.91;
    flights.push({x:l+tx*axis,z:r+tz*axis,tx,tz,span,courtyard:true,left:j,right:k+2,
      profile71:[rise,count,lip,(foot-lip)/(count-1),Math.min(1.15,axis-.08)]});
  }
  return courtShell158({...b,p,rimavaFlights:flights});
}

export function novomeskeho71(b,i,source,L,H,stripe){
  if(!isSlab(b))return;
  if(i>=16&&i<=52&&!fronts[i])return {paint:core,bays:[]};
  const measured=b.court158&&[0,1,3,5,7,9,11,13,14,54,56].includes(i)?b.series.edges[i]:null;
  if(!fronts[i]&&!courts[i]&&!measured)return;
  const [xs,decks]=measured?[measured.windows.map(([x])=>x),measured.balconies]:courts[i]??[[],[]];
  stripe(0,L,0,2.38,core);
  for(const j of decks)stripe(xs[j]-1.77,xs[j]+1.77,0,H,red);
  const bays=[];
  for(const c of source){
    const x=(c.l+c.r)/2, w=Math.min(3.20,2*Math.min(x,L-x)-.18);
    if(c.cellar){
      const j=xs.findIndex(u=>Math.abs(u-x)<.25);
      if(decks.includes(j)){
        bays.push({...c,l:x-w/2,r:x+w/2,b:.36,t:2.39,west64:true,niche64:true});
      }else{
        const ref=b.series.edges[i].windows.find(([a])=>Math.abs(a-x)<.25);
        const width=Math.min(ref?.[1]??1.47,Math.min(x,L-x)*2-.34);
        bays.push({...c,l:x-width/2,r:x+width/2,skol60:true,panes:width>1.8?3:2});
      }
    }else if(c.balcony){
      const offset=i===7||i===11,y=(measured?2.93:2.57)+2.8*c.row;
      bays.push({...c,l:x-w/2,r:x+w/2,b:y,t:y+2.60,deck:w+.055,reach:offset?.13:.27,
        recess:offset?1.50:1.19,panes:3,west64:true,skol60:true,paint:shade,
        panel,slabPaint:red,hood:c.row===7});
    }else if(i===14){
      const y=2.84+2.8*c.row;
      bays.push({...c,b:y,t:y+2.38,skol60:true,panes:1,transom:true,transomHeight:1.19});
    }else bays.push({...c,skol60:true,panes:2});
  }
  return {paint:sand,bays,cladding71:true};
}

// The panels in 933_21 are about 24 by 5 pixels at 20 px/m. Use one
// repeating colour tile for the staggered cladding instead of a separate
// mesh per rectangle. The four measured shades and bond repeat, exact
// placement outside the photographed rows is reconstructed.
export function novomeskehoMaterial71(THREE,anisotropy){
  const n=512,bytes=new Uint8Array(n*n*4);
  const shades=[[249,231,204],[222,198,171],[211,178,153],[239,212,172]];
  // Eight sampled courses on 933_21 (brightness bins at 23 px).
  const rows=['13110333','33100010','23101101','13331331','21020311','22211332','11123032','12003313'];
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const j=y>>4,u=x+((j*23+19*(j>>3))&63),i=(u>>6)&7;
    const col=shades[rows[j%8][(i+(j>>3))&7]];
    const s=(y%16===0||u%64===0)?.74:1;
    const k=(y*n+x)*4;
    for(let c=0;c<3;c++)bytes[k+c]=Math.round(col[c]*s);
    bytes[k+3]=255;
  }
  const map=new THREE.DataTexture(bytes,n,n);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.repeat.set(4.2/9.6,4.2/8);
  map.colorSpace=THREE.SRGBColorSpace;
  map.generateMipmaps=true;
  map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter;
  map.anisotropy=anisotropy;map.needsUpdate=true;
  return new THREE.MeshStandardMaterial({map,vertexColors:true,side:THREE.DoubleSide,roughness:.89});
}

// Only the slim stair glazing above the six access axes. The adjacent
// lift face is not glazed. The seven intervals are visible in SRF1
// between the top of the canopy and the last opaque band.
export function novomeskehoStair71(flight,builder,b,box,trim){
  const {x,z,tx,tz}=flight;
  const n=[-tz,0,tx],w=.72;
  const at=(u,h)=>[x+tx*u-tz*.026,h,z+tz*u+tx*.026];
  for(let j=0;j<7;j++){
    const y=b.yg+.14+4.92+j*2.8,h=2.06;
    builder.addQuad('winGlassModern',at(-w,y),at(w,y),at(w,y+h),at(-w,y+h),
      [0,0],[1,0],[1,1],[0,1],n);
    for(const s of [-1,1])box(trim,s*w,y+h/2,.055,.063,h,.091);
    for(const level of [y,y+h/2,y+h])box(trim,0,level,.056,2*w+.064,.053,.092);
  }
}
