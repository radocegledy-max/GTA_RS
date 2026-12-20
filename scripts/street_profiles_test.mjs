import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';

const data=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
test('Street profiles use both real projections and match the current findings',()=>{
  const flags=data('rs-city-audit').buildings.filter(b=>b.status==='review'&&b.count&&b.top!=null);
  const profiles=data('rs-street-profiles');
  assert.deepEqual(new Set(Object.keys(profiles).map(Number)),new Set(flags.map(b=>b.id)));
  for (const b of flags) {
    const row=profiles[b.id];
    assert.deepEqual(row.slice(0,3),[b.count,b.top,b.highCells],String(b.id));
    assert.equal(row.length,5);
    for(const [width,bottom,top,encoded] of row.slice(3)){
      const bytes=Buffer.from(encoded,'base64');
      assert.ok(width>0 && bottom<=-.5 && top>=(b.structureTop??b.top)+5,b.id);
      assert.equal(bytes.length,192+192*104/8);
      const envelope=bytes.subarray(0,192);
      assert.ok(envelope.some(Boolean) && Math.max(...envelope)<=104,b.id);
      assert.ok(bytes.subarray(192).some(Boolean),b.id);
      const cells=bytes.subarray(192).reduce((sum,c)=>{
        while(c){c &= c-1;sum++;}
        return sum;
      },0);
      assert.ok(cells<=b.count,b.id);
    }
  }
});
