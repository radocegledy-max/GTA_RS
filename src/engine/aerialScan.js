// The airborne survey is independent of the street SRF1 tiles. Coordinates
// are already in game space, so don't apply the street camera registration.
const stride = 7;

function xyz(p) {
  return Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);
}

export function validateAerialIndex(index) {
  if (!index || (index.stride!=null && index.stride!==stride) ||
      (index.format!=null && index.format!=='<HHHB') || !/^[\w-]+\.bin\.gz$/.test(index.file) ||
      !Number.isSafeInteger(index.count) || index.count <= 0 ||
      !Number.isSafeInteger(index.groundCount) || index.groundCount < 0 || index.groundCount > index.count ||
      !Number.isFinite(index.step) || index.step <= 0 || !xyz(index.origin) ||
      !Array.isArray(index.region) || index.region.length < 3 ||
      !index.region.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite))) {
    throw Error('Invalid airborne scan index');
  }
  return index;
}

function inside([x,z], ring) {
  let yes = false;
  for (let i=0, j=ring.length-1; i<ring.length; j=i++) {
    const [a,b]=ring[i], [c,d]=ring[j];
    if ((b>z)!==(d>z) && x < a+(c-a)*(z-b)/(d-b)) yes=!yes;
  }
  return yes;
}

const side = ([a,b],[c,d],[x,z]) => (c-a)*(z-b)-(d-b)*(x-a);

// Bounding boxes alone also select nearby buildings outside the boundary.
// Handle crossing rings and a survey that falls entirely inside a courtyard.
export function intersectsAerialRegion({p,ho}, region) {
  if (p.some(v=>inside(v,region))) return true;
  if (region.some(v=>inside(v,p) && !(ho||[]).some(h=>inside(v,h)))) return true;
  for (const ring of [p,...(ho||[])]) {
    for (let i=0; i<ring.length; i++) {
      const a=ring[i], b=ring[(i+1)%ring.length];
      for (let j=0; j<region.length; j++) {
        const c=region[j], d=region[(j+1)%region.length];
        if (side(a,b,c)*side(a,b,d)<0 && side(c,d,a)*side(c,d,b)<0) return true;
      }
    }
  }
  return false;
}

// XYZ as three independent little-endian uint16 offsets, then the LAS
// class byte. Some servers automatically expand the gzip content encoding.
export async function decodeAerialScan(buffer, index, signal) {
  const { count, groundCount, step, origin:[x,y,z] } = validateAerialIndex(index);
  signal?.throwIfAborted();
  const expected = stride * count;
  if (buffer.byteLength !== expected && buffer.byteLength >= 2 && new DataView(buffer).getUint16(0) === 0x1f8b) {
    const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'),{signal});
    buffer = await new Response(stream).arrayBuffer();
  }
  signal?.throwIfAborted();
  if (buffer.byteLength !== expected) throw Error('Invalid airborne point count');
  const view = new DataView(buffer);
  const positions = new Float32Array(count*3);
  const classes = new Uint8Array(count);
  let ground = 0;
  for (let i=0; i<count; i++) {
    // Let navigation cancel even during a long decode on a slower device.
    if (i && i%262144===0) {
      await new Promise(resolve=>setTimeout(resolve,0));
      signal?.throwIfAborted();
    }
    const offset=i*stride;
    positions[i*3]   = x + step*view.getUint16(offset,true);
    positions[i*3+1] = y + step*view.getUint16(offset+2,true);
    positions[i*3+2] = z + step*view.getUint16(offset+4,true);
    const kind = classes[i] = view.getUint8(offset+6);
    if (kind===2) ground++;
    else if (kind!==1) throw Error('Unexpected airborne point class');
  }
  if (ground!==groundCount) throw Error('Invalid airborne ground count');
  return {positions,classes};
}

export async function fetchAerialIndex(signal) {
  const response = await fetch('/airborne/index.json',{signal,cache:'no-cache'});
  if (!response.ok) throw Error('Airborne scan index unavailable');
  return validateAerialIndex(await response.json());
}

export async function fetchAerialScan(index,signal) {
  const {file}=validateAerialIndex(index);
  const response=await fetch('/airborne/'+file,{signal,cache:'no-cache'});
  if (!response.ok) throw Error('Airborne scan unavailable');
  return decodeAerialScan(await response.arrayBuffer(),index,signal);
}
