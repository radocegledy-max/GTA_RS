import registration from '../data/scan-registration.json' with {type:'json'};

async function sha256(data) {
  const view = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(view), b=>b.toString(16).padStart(2,'0')).join('');
}

// The registration file is in the original Morton order. Do not let a cached
// file displace points from another import of the same tile.
export async function scanOffsets(name, raw, signal) {
  const entry = registration.tiles[name];
  if (!entry) return null;
  const n = new DataView(raw).getUint32(4,true);
  if (entry.n !== n || entry.source !== await sha256(raw)) {
    throw Error('Nesúhlasí verzia pôvodného skenu.');
  }
  const response = await fetch('/scan-registration/'+entry.key.slice(0,20)+'.bin.gz', {signal});
  if (!response.ok) throw Error('Nedá sa načítať výškové zarovnanie skenu.');
  let bytes = await response.arrayBuffer();
  if (bytes.byteLength !== n*2 || await sha256(bytes) !== entry.key) {
    // Serve both files with Content-Encoding and opaque .gz assets.
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    bytes = await new Response(stream).arrayBuffer();
    if (bytes.byteLength !== n*2 || await sha256(bytes) !== entry.key) {
      throw Error('Nesúhlasí kontrolný súčet zarovnania.');
    }
  }
  signal?.throwIfAborted();
  const view = new DataView(bytes);
  const cm = new Int16Array(n);
  for (let i=0;i<n;i++) cm[i]=view.getInt16(i*2,true);
  return cm;
}
