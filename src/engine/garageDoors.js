import * as THREE from 'three';

// A pair of painted steel leaves. The same pressed sheet and hardware are
// shared across the court. Fading, rust, and paint vary independently.
const W = 512, H = 416;
const paints = [
  [139, 58, 47], [79, 111, 130], [213, 201, 168],
  [98, 68, 55], [163, 83, 63], [102, 124, 125],
  [255, 255, 255], // Neutral sheet, tinted per instance from the Západ 4 scan.
];
const clamp = x => Math.min(1,Math.max(0,x));
const byte = x => Math.min(255,Math.max(0,Math.round(x)));

function generator(seed) {
  return () => {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function texture(data, aniso, srgb=false) {
  const tex = new THREE.DataTexture(data,W,H);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = aniso;
  tex.needsUpdate = true;
  return tex;
}

// Smooth noise in paint space. Different horizontal and vertical scales
// give long rain trails without stretching the small chips and scratches.
function noise(random,dx,dy) {
  const stride = Math.ceil(W/dx)+1;
  const samples = Float32Array.from({length:stride*(Math.ceil(H/dy)+1)},()=>random()-.5);
  return (x,y) => {
    const u=x/dx, v=y/dy, i=Math.floor(u), j=Math.floor(v);
    const a=u-i, b=v-j, p=i+j*stride;
    return ((1-a)*samples[p]+a*samples[p+1])*(1-b) +
      ((1-a)*samples[p+stride]+a*samples[p+stride+1])*b;
  };
}

function steel() {
  const size=W*H;
  const depth=new Float32Array(size), shade=new Float32Array(size);
  const fitting=new Uint8Array(size), rough=new Uint8Array(4*size);
  const random=generator(347);
  // Origin at the lower left, just as on the +Z side of THREE.BoxGeometry.
  for (let y=0,p=0;y<H;y++) {
    for (let x=0;x<W;x++,p++) {
      const edge=Math.min(x,W-1-x);
      const u=Math.min(edge,255-edge);
      const v=Math.min(y,H-1-y);
      const border=Math.min(u,v);
      const sx=(u-11)/117, sy=(v-11)/197;
      // Four sloped triangles, folded along their diagonals. The small
      // rounded radius at each crease keeps the normal map continuous.
      const distance=Math.abs(sx-sy)*100;
      const bevel=clamp(1-distance/3.5);
      const vertical=sx<sy;
      let height=3.65*clamp(Math.min(sx,sy))+.45*bevel*bevel;
      let gain=vertical ? (edge<128 ? 1.035:.968) : (y<208 ? .93:1.074);
      gain+=bevel*.047;
      if (border<11) {
        height=border<3 ? .4 : 1.15;
        gain=border===10 ? .63 : border===9 ? 1.15 : .87;
      }
      if (edge<4 || v<3 || u<2) {
        height=-.7;
        gain=.26;
      }
      if (edge<2 || v<2 || u<1) gain=.115;
      if (u===3 || v===3) gain=1.14;
      // Thicker centre cover strap laps over the second leaf.
      if (x>=257 && x<=263 && v>3) {
        height=1.95;
        gain=x===257 ? 1.17 : x===263 ? .50:.96;
      }
      const top=H-1-y;
      gain*=.96+.04*clamp(border/30);
      gain*=.64+.36*clamp(top/22);
      gain*=.76+.24*clamp(y/15);
      gain*=.87+.13*clamp(edge/18);
      depth[p]=height+.045*(random()-.5);
      shade[p]=gain;
      const q=4*p;
      rough[q]=rough[q+1]=rough[q+2]=byte(165+32*random()+35*clamp(1-y/58));
      rough[q+3]=255;
    }
  }

  // Distinct iron, nickel and oxidised surfaces. Signed distance to the
  // outline lets even small fittings cast a tight contact shadow.
  function part(cx,cy,w,h,radius,albedo,level,shine=140) {
    for (let y=Math.max(0,Math.floor(cy-h/2)-5);y<=Math.min(H-1,cy+h/2+5);y++) {
      for (let x=Math.max(0,Math.floor(cx-w/2)-5);x<=Math.min(W-1,cx+w/2+5);x++) {
        const p=y*W+x;
        const a=Math.abs(x-cx)-w/2+radius, b=Math.abs(y-cy)-h/2+radius;
        const d=Math.min(Math.max(a,b),0)+Math.hypot(Math.max(0,a),Math.max(0,b))-radius;
        if (d>0) {
          if (y<cy) shade[p]*=.46+.54*clamp(d/4);
          continue;
        }
        const shineLine = (y-cy)/h + .32*(cx-x)/w;
        fitting[p]=byte(albedo*(.92 + shineLine*.60 + random()*.1));
        shade[p]=.68+.32*clamp(-d+.2);
        depth[p]=level-.72*clamp(1+d);
        rough[4*p+1]=shine;
      }
    }
  }
  for (const x of [6,W-7]) {
    const sign=x<W/2?1:-1;
    for (const y of [63,H-63]) {
      part(x+sign*7,y,21,12,2,68,1.8);
      part(x+sign*14,y,4,4,2,134,2.4);
      part(x,y,7,24,2.5,73,3.8);
      part(x,y+1,8,2,.5,39,4.0);
      part(x,y+11,8,3,1,112,4.1);
    }
  }
  const lock=265, latch=Math.round(H*.39);
  part(lock,latch-6,14,39,3,72,2.18);
  part(lock,latch-11,9,10,4,182,2.96,88);
  part(lock,latch-10,3.8,4,2,23,2.43);
  part(lock,latch-13,2,5,.8,20,2.42);
  part(lock,latch+8,3,3,1.5,165,2.6,92);
  part(lock,latch-22,3,3,1.5,165,2.6,92);
  part(lock,latch,10,10,5,121,3.1,95);
  part(256,latch,34,5,2,112,4.45,93);
  return {depth,shade,fitting,rough};
}

function normals(depth) {
  const data=new Uint8Array(4*depth.length);
  for (let y=0,p=0;y<H;y++) {
    for (let x=0;x<W;x++,p++) {
      const dx=depth[x ? p-1:p]-depth[x<W-1 ? p+1:p];
      const dy=depth[y ? p-W:p]-depth[y<H-1 ? p+W:p];
      const scale=127/Math.sqrt(dx*dx+dy*dy+1);
      data[4*p]=byte(128+scale*dx);
      data[4*p+1]=byte(128+scale*dy);
      data[4*p+2]=byte(128+scale);
      data[4*p+3]=255;
    }
  }
  return data;
}

function enamel([red,green,blue],index,{shade,fitting}) {
  const random=generator(1333+index*4787);
  const stain=noise(random,45,59), rain=noise(random,4,87);
  const chip=noise(random,5,4), ripple=noise(random,68,12);
  const data=new Uint8Array(4*W*H);
  const patina=[.95,.47,.77,.72,.56,.85,.25][index];
  const secondLeaf=[.973,1.036,.947,.96,1.02,.918,.985][index];
  const streaks=Float32Array.from({length:H},()=>random()-.5);
  for (let y=0,p=0;y<H;y++) {
    for (let x=0;x<W;x++,p++) {
      const jamb=Math.min(x,W-1-x);
      const edge=Math.min(jamb,Math.abs(x-256));
      const grain=random()-.5;
      const runs=rain(x,y);
      const age=stain(x,y)+.41*runs;
      const noiseFine=chip(x,y);
      const panel=x<256 ? 1:secondLeaf;
      const water=clamp(1-(y-12*age)/39);
      // Rust drips under the exposed bolt heads and light rubbing below
      // the latch. Bias paint failure toward the sill and bottom corners.
      const drop=(y<95 ? 63:H-63)-y;
      const trail=drop>0 ? clamp(1-drop/91)*clamp(1-Math.abs(jamb-20-2*runs)/3.3) : 0;
      const wear=clamp(1-((x-258)**2+(y-154)**2*.56)/720);
      const corrosion=clamp(1-(y-10*age)/21)+.52*clamp(1-edge/17)
        +.28*water+.57*trail+.24*wear;
      const damage=clamp((patina*corrosion + noiseFine*.85 + grain*.42 + runs*.18-.73)*4);
      const factor=shade[p]*(panel+age*.093+ripple(x,y)*.058+runs*.056-water*.16
        -.22*trail-.19*wear+streaks[y]*.014);
      const speckle=grain*(11+15*water+wear*13)+noiseFine*5;
      const oxidised=shade[p]*(97+noiseFine*58+grain*43);
      const body=factor*(1-damage), rust=damage*oxidised;
      const q=4*p;
      if (fitting[p]) {
        const metal=fitting[p]*shade[p];
        data[q]=byte(metal);
        data[q+1]=byte(metal*.97);
        data[q+2]=byte(metal*.89);
      } else {
        data[q]=byte(red*body+rust+speckle);
        data[q+1]=byte(green*body+.48*rust+speckle);
        data[q+2]=byte(blue*body+.24*rust+speckle);
      }
      data[q+3]=255;
    }
  }
  // Fine horizontal abrasions, broken up as they travel along the paint.
  for (let i=0;i<patina*76;i++) {
    const ox=15+Math.floor(random()*(W-74));
    const oy=11+Math.floor(random()**2*(H-32));
    const length=3+Math.floor(random()**2*43);
    const slope=(random()-.5)*.24;
    for (let j=0;j<length;j++) {
      const p=ox+j+W*(oy+Math.round(slope*j));
      if (fitting[p] || random()<.32) continue;
      const mix=.26*random();
      for (let channel=0;channel<3;channel++) {
        const q=4*p+channel;
        data[q]=byte((1-mix)*data[q]+mix*(190-23*channel));
        data[q-4*W]=byte(data[q-4*W]*(1-.53*mix));
      }
    }
  }
  return data;
}

export function garageDoors(maxAniso=1) {
  const geometry=steel();
  const normalMap=texture(normals(geometry.depth),maxAniso);
  const roughnessMap=texture(geometry.rough,maxAniso);
  return paints.map((paint,index)=>new THREE.MeshStandardMaterial({
    map:texture(enamel(paint,index,geometry),maxAniso,true),
    normalMap, normalScale:new THREE.Vector2(.69,.69),
    roughnessMap, roughness:1, metalness:.16,
  }));
}
