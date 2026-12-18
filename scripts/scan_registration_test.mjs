import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {scanOffsets} from '../src/engine/scanRegistration.js';
import registration from '../src/data/scan-registration.json' with {type:'json'};

const read=path=>readFileSync(new URL('../public/'+path,import.meta.url));
const buf=bytes=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
const source=name=>buf(gunzipSync(read('scan-tiles/'+name)));

test('Each vertical offset belongs to the exact source payload and stays in original point order',async t=>{
  let changed=0, served=0;
  t.mock.method(globalThis,'fetch',async path=>{
    const f=read(path);
    // Exercise both an opaque gzip file and a server with Content-Encoding.
    return new Response(served++%2 ? f : gunzipSync(f));
  });
  assert.equal(await scanOffsets('overview.srf.gz',new ArrayBuffer(0)),null);
  for (const [name,entry] of Object.entries(registration.tiles)){
    const raw=source(name), offsets=await scanOffsets(name,raw);
    assert.equal(offsets.length,entry.n);
    let count=0,min=Infinity,max=-Infinity;
    for(const v of offsets){
      if(v!==0)count++;
      min=Math.min(min,v);
      max=Math.max(max,v);
    }
    assert.deepEqual([count,min,max],[entry.changed,entry.minCm,entry.maxCm]);
    assert.ok(min>=-1000&&max<=1000);
    changed+=count;
  }
  assert.equal(served,Object.keys(registration.tiles).length);
  assert.ok(changed>0);
  console.log({registeredTiles:served,adjustedSamples:changed});
});

test('Reject stale originals, damaged registration data, and aborted transfers',async t=>{
  const [name,entry]=Object.entries(registration.tiles)[0];
  const raw=source(name), stale=raw.slice(0);
  new Uint8Array(stale)[42]^=1;
  const mock=t.mock.method(globalThis,'fetch',async()=>new Response(new Uint8Array(entry.n*2)));
  await assert.rejects(scanOffsets(name,stale),/verzia/);
  assert.equal(mock.mock.callCount(),0);
  await assert.rejects(scanOffsets(name,raw));
  mock.mock.mockImplementation(async path=>new Response(read(path)));
  await assert.rejects(scanOffsets(name,raw,AbortSignal.abort()),{name:'AbortError'});
});
