import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { DemField } from '../src/engine/dem.js';
import { roadsideGeometry, roadsideSlots } from '../src/engine/roadsideBoards.js';

const read = file => readFileSync(new URL('../public/'+file,import.meta.url));
const dem = new DemField(JSON.parse(read('data/rimavska-sobota-dem.json')));
const [dx,dz] = JSON.parse(read('data/rs-wall-alignment.json')).registration.bias;

test('Roadside locations start without any campaign and use independent stable IDs',()=>{
  assert.equal(new Set(roadsideSlots.map(s=>s.id)).size,roadsideSlots.length);
  assert.equal(roadsideSlots.filter(s=>s.id.startsWith('osm_')).length,5);
  for (const s of roadsideSlots) {
    assert.ok(s.enabled && s.builtin && !s.title && !s.subtitle && !s.imageData && !s.url);
    assert.ok(Math.hypot(s.viewX-s.x,s.viewZ-s.z)>10);
  }
});

test('Each physical sign meets terrain and accepts picking from every printed side',()=>{
  let faces = 0;
  for (const s of roadsideSlots) {
    const {frame,face} = roadsideGeometry(s,s.w,s.h,dem);
    frame.computeBoundingBox();
    assert.ok(frame.boundingBox.min.y < -s.yOff,s.id);
    assert.ok(frame.attributes.position.array.every(Number.isFinite));
    const mesh = new THREE.Mesh(face,new THREE.MeshBasicMaterial());
    const p = face.attributes.position;
    for (let i=0;i<p.count;i+=4) {
      const centre = new THREE.Vector3().fromBufferAttribute(p,i)
        .add(new THREE.Vector3().fromBufferAttribute(p,i+3)).multiplyScalar(.5);
      const n = new THREE.Vector3().fromBufferAttribute(face.attributes.normal,i);
      const ray = new THREE.Raycaster(centre.addScaledVector(n,10),n.negate());
      const [hit] = ray.intersectObject(mesh);
      assert.ok(hit && Math.abs(hit.uv.x-.5)<1e-5 && Math.abs(hit.uv.y-.5)<1e-5,s.id);
      faces++;
    }
    frame.dispose(); face.dispose(); mesh.material.dispose();
  }
  assert.equal(faces,14);
});

test('Each of the four additional panels has registered SRF1 returns across its width',()=>{
  for (const s of roadsideSlots.filter(s=>s.id.startsWith('srf_'))) {
    const key = 't_'+Math.floor(s.x/80)+'_'+Math.floor(s.z/80);
    const raw = gunzipSync(read('scan-tiles/'+key+'.srf.gz'));
    assert.equal(raw.toString('ascii',0,4),'SRF1');
    const n = raw.readUInt32LE(4), col = [0,0,0];
    const v = col.map((_,i)=>raw.readFloatLE(8+i*4));
    const scale = col.map((_,i)=>raw.readFloatLE(20+i*4)/65535);
    const c = Math.cos(s.rotY), t = Math.sin(s.rotY);
    const bottom = dem.heightAt(s.x,s.z)+(s.id.startsWith('srf_kosicka_')?5:5.1);
    const bins = [0,0,0,0,0];
    for(let i=0;i<n;i++) {
      for(let j=0;j<3;j++) col[j]=(col[j]+raw.readUInt16LE(36+2*(j*n+i)))&65535;
      const x=v[0]+col[0]*scale[0]-dx-s.x, z=v[2]+col[2]*scale[2]-dz-s.z;
      const y=v[1]+col[1]*scale[1]-bottom;
      if(y<0 || y>s.h+.2 || Math.abs(x*t+z*c)>.32) continue;
      const u=(x*c-z*t)/s.w+.5;
      if(u>=0 && u<1) bins[Math.floor(u*bins.length)]++;
    }
    assert.ok(Math.min(...bins)>15,s.id+' '+bins);
  }
});
