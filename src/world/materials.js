/**
 * Materials of the base (schematic) city. One material per layer name in the chunk files.
 * Surface detail is generated in the shader from world position, so the chunk files stay small
 * and no third-party imagery is needed.
 */
import * as THREE from 'three';

function noiseTexture() {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  let s = 1234567;
  const rand = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < size * size; i++) {
    const v = Math.floor(rand() * 256);
    data[i * 4] = v;
    data[i * 4 + 1] = Math.floor(rand() * 256);
    data[i * 4 + 2] = Math.floor(rand() * 256);
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, size);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Patch a standard material with world-space surface detail.
 * @param {THREE.MeshStandardMaterial} mat
 * @param {{grain?:number, blotch?:number, joints?:number, stripes?:number}} o
 *   grain: fine noise strength, blotch: large-scale tone variation, joints: paving joint spacing (m),
 *   stripes: mowing stripe width (m)
 */
function surface(mat, shared, o) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNoise = shared.noise;
    shader.uniforms.uUrban = shared.urban;
    shader.uniforms.uSpan = shared.span;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorldPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uNoise;\nuniform sampler2D uUrban;\nuniform float uSpan;\nvarying vec3 vWorldPos;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          vec2 w = vWorldPos.xz;
          float fine = texture2D(uNoise, w * 0.31).r - 0.5;
          float mid = texture2D(uNoise, w * 0.043).g - 0.5;
          float big = texture2D(uNoise, w * 0.0061).b - 0.5;
          float tone = 1.0 + fine * ${(o.grain ?? 0).toFixed(3)} + (mid * 0.6 + big) * ${(o.blotch ?? 0).toFixed(3)};
          ${o.joints ? `
          vec2 j = abs(fract(w / ${o.joints.toFixed(3)}) - 0.5);
          vec2 aa = fwidth(w / ${o.joints.toFixed(3)}) * 1.5;
          float joint = 1.0 - min(smoothstep(0.5 - 0.03 - aa.x, 0.5 - 0.03 + aa.x, j.x) + smoothstep(0.5 - 0.03 - aa.y, 0.5 - 0.03 + aa.y, j.y), 1.0) * 0.22;
          joint = mix(joint, 0.95, clamp(max(aa.x, aa.y) * 4.0, 0.0, 1.0));
          tone *= joint;` : ''}
          ${o.urban ? `
          float built = smoothstep(0.16, 0.36, texture2D(uUrban, w / uSpan + 0.5).r + mid * 0.08);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${o.urban.join(', ')}), built);
          tone = mix(tone, 1.0 + fine * 0.07 + big * 0.06, built);` : ''}
          ${o.stripes ? `tone *= 1.0 + 0.05 * sign(sin(w.x * ${(Math.PI / o.stripes).toFixed(4)}));` : ''}
          diffuseColor.rgb *= tone;
        }`
      );
  };
  mat.customProgramCacheKey = () => `surface:${JSON.stringify(o)}`;
  return mat;
}

/** Schematic facade: a window grid sized from the wall itself, lit at night. Not the real facade. */
function facade(mat, shared) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNight = shared.night;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 _wall;\nvarying vec2 vWall;\nvarying vec2 vFuv;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWall = _wall;\nvFuv = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uNight;\nvarying vec2 vWall;\nvarying vec2 vFuv;\nfloat gWin = 0.0;\nfloat gLit = 0.0;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          float style = 1.0;
          #ifdef USE_COLOR_ALPHA
            style = vColor.a;
          #endif
          float eave = vWall.x;
          float seg = vWall.y;
          float floors = max(1.0, floor(eave / 3.0 + 0.4));
          float fh = eave / floors;
          float bays = floor(seg / 2.6);
          if (style > 0.5 && bays >= 1.0 && vFuv.y > 0.0 && vFuv.y < eave) {
            float bw = seg / bays;
            vec2 cell = vec2(fract(vFuv.x / bw) * bw, fract(vFuv.y / fh) * fh);
            vec2 lo = vec2((bw - 1.2) * 0.5, 0.95);
            vec2 hi = vec2((bw + 1.2) * 0.5, min(fh - 0.4, 2.35));
            vec2 aa = fwidth(vFuv) * 0.9 + 0.001;
            float mx = smoothstep(lo.x - aa.x, lo.x + aa.x, cell.x) * (1.0 - smoothstep(hi.x - aa.x, hi.x + aa.x, cell.x));
            float my = smoothstep(lo.y - aa.y, lo.y + aa.y, cell.y) * (1.0 - smoothstep(hi.y - aa.y, hi.y + aa.y, cell.y));
            gWin = mx * my;
            vec2 id = vec2(floor(vFuv.x / bw), floor(vFuv.y / fh)) + floor(seg * 7.3) + floor(eave * 3.1);
            gLit = step(0.6, fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453));
          }
          // Plinth: a slightly darker band at the foot of the wall.
          diffuseColor.rgb *= mix(0.86, 1.0, smoothstep(0.35, 0.5, vFuv.y));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.09, 0.12, 0.16), gWin);
        }`
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.22, gWin);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.74, 0.42) * gWin * gLit * uNight * 1.6;');
  };
  mat.customProgramCacheKey = () => 'facade';
  return mat;
}

export function createMaterials() {
  const shared = { noise: { value: noiseTexture() }, night: { value: 0 }, urban: { value: null }, span: { value: 1 } };
  const std = (color, roughness, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, ...extra });

  const m = {
    terrain: surface(std(0x6f8a4c, 0.95, { polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4 }), shared, { grain: 0.22, blotch: 0.38, urban: [0.47, 0.45, 0.41] }),
    road: surface(std(0x3a3c3f, 0.9), shared, { grain: 0.2, blotch: 0.16 }),
    paved: surface(std(0xa39c90, 0.86), shared, { grain: 0.12, blotch: 0.1, joints: 0.5 }),
    pavement: surface(std(0xaeaaa3, 0.88), shared, { grain: 0.12, blotch: 0.1, joints: 0.4 }),
    kerb: std(0x8f8d88, 0.85),
    marking: std(0xe9e7df, 0.7, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }),
    cycle: surface(std(0x8a4f43, 0.9), shared, { grain: 0.18, blotch: 0.12 }),
    water: std(0x355f73, 0.08, { metalness: 0.2 }),
    rail: surface(std(0x6a645d, 0.95), shared, { grain: 0.35, blotch: 0.1 }),
    railMetal: std(0x8d9196, 0.35, { metalness: 0.9 }),
    lawn: surface(std(0x5f8a3f, 0.95), shared, { grain: 0.25, blotch: 0.3 }),
    pitch: surface(std(0x4f9244, 0.95), shared, { grain: 0.15, blotch: 0.08, stripes: 5 }),
    wall: facade(std(0xffffff, 0.88, { vertexColors: true }), shared),
    roof: std(0xffffff, 0.82, { vertexColors: true }),
    far: std(0xffffff, 0.9, { vertexColors: true }),
    farGround: std(0xffffff, 0.92, { vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }),
  };

  return {
    byName: m,
    setNight(v) {
      shared.night.value = v;
    },
    /** Built-up mask (Uint8, size x size) covering the whole world span. */
    setUrbanMask(data, size, span) {
      const tex = new THREE.DataTexture(data, size, size, THREE.RedFormat);
      tex.magFilter = tex.minFilter = THREE.LinearFilter;
      tex.needsUpdate = true;
      shared.urban.value = tex;
      shared.span.value = span;
    },
  };
}
