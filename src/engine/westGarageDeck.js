import {Color} from 'three';

// Sobôtka. GKÚ Bratislava and NLC Ortofoto_hres. Median sRGB in the
// middle of each bay, south to north. A second row is east of the first.
// Keep the registered footprints, terrain levels, existing rims and gates.
// The aerial does not distinguish seams within the uniform surfaces.
const rows={
  6222:{edge:0,ref:'bu/6430B730-15EE-4B0D-A0CA-2F2F0507763D',
    ring:[[-2414.44,-600.7],[-2400.64,-597.41],[-2394.98,-621.31],[-2408.78,-624.6]],
    rgb:[[0xc49d94,0xcecfde,0xc69890,0xae7f71,0xc78479,0xd4907f,0xc6877c,0xc4948c],
      [0xd3eefa,0xcee9f6,0xcfebf7,0xecfcfe,0xbedae8,0xf6ffff,0xe0f7fd]]},
  6239:{edge:3,ref:'bu/6CDBA32B-85FE-4C82-A914-6E8E95DDDE5E',
    ring:[[-2379.14,-590.4],[-2372.16,-616.08],[-2385.87,-619.82],[-2392.85,-594.14]],
    rgb:[[0xe0f2f6,0x9cadae,0x6b7a7b,0x6e7d7f,0x869596,0x97b3ba,0x708589,0x899d9e],
      [0x768386,0x788b8e,0x6e858d,0x71878f,0x97b5bd,0x9ab8c0,0x96b0b7,0x8a9d9f]]},
  6255:{edge:0,ref:'bu/78434655-D790-407B-802D-7F6FE46DE0F6',
    ring:[[-2241.95,-607.2],[-2235.91,-607.83],[-2239.03,-637.75],[-2245.08,-637.11]],
    rgb:[[0x74858c,0x768e99,0x738996,0x718692,0x7b9399,0xdae7e6,0xbececf,0x87999b,0x718086]]},
  6060:{edge:3,ref:'bu/01471610-2C7D-4214-A6FD-DAAA1B4350C0',
    ring:[[-2234.87,-597.97],[-2235.91,-607.83],[-2241.95,-607.2],[-2240.92,-597.33]],
    rgb:[[0x758991,0x758992,0x748790]]},
  6489:{edge:1,ref:'osm/1162463287',
    ring:[[-2241.52,-596.64],[-2241.17,-593.26],[-2234.28,-593.98],[-2234.64,-597.37]],
    rgb:[[0x596c73]]},
  6488:{edge:1,ref:'osm/1162463286',
    ring:[[-2241.17,-593.26],[-2240.81,-589.87],[-2233.93,-590.6],[-2234.28,-593.98]],
    rgb:[[0x63737a]]},
};

const mix=(a,b,t)=>a.map((x,i)=>x+t*(b[i]-x));
export function westGarageDeck(b,y,builder){
  const q=rows[b.i];
  if(!q||b.west!==q.ref||b.c!=='garage'||b.rf?.m!=='flat'||b.ho?.length||
    b.p.length!==4||!q.ring.every(([x,z],i)=>b.p[i][0]===x&&b.p[i][1]===z))return false;
  const [a,c,d,e]=q.ring.map((_,i)=>b.p[(i+q.edge)%4]);
  const vertex=(u,v)=>{
    const [x,z]=mix(mix(a,c,u),mix(e,d,u),v);
    return [x,y,z];
  };
  for(const [w,row] of q.rgb.entries())for(const [j,color] of row.entries()){
    const l=w/q.rgb.length,r=(w+1)/q.rgb.length,t=j/row.length,s=(j+1)/row.length;
    const points=[vertex(l,t),vertex(r,t),vertex(r,s),vertex(l,s)];
    builder.addQuad('plasterClean',...points,...points.map(([x,,z])=>[x/5,z/5]),
      [0,1,0],new Color(color).toArray(),true);
  }
  return true;
}
