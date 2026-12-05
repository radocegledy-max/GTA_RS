/**
 * Materials of the base city.
 *   ground / roofs   real imagery (state orthophoto) with a little grain so it holds up close
 *   walls            schematic window grid: the scan and the orthophoto do not show facades
 */
import * as THREE from 'three';

function noiseTexture() {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  let s = 1234567;
  const rand = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < size * size; i++) {
    data[i * 4] = Math.floor(rand() * 256);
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
 * Fine world-space grain on top of the imagery. A 25 cm photo pixel is a blur at arm's length;
 * the grain gives the eye something sharp to hold on to without inventing content.
 */
function grain(mat, shared, strength) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNoise = shared.noise;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorldPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uNoise;\nvarying vec3 vWorldPos;')
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
        {
          // Unsharp mask across mip levels: restores the local contrast the photo loses when stretched.
          vec3 sharp = texture2D(map, vMapUv, -0.75).rgb;
          vec3 soft = texture2D(map, vMapUv, 2.0).rgb;
          diffuseColor.rgb *= clamp(sharp + (sharp - soft) * 0.55, 0.0, 1.0);
        }
        #endif`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          vec2 w = vWorldPos.xz;
          float micro = texture2D(uNoise, w * 2.9).b - 0.5;
          float fine = texture2D(uNoise, w * 0.83).r - 0.5;
          float mid = texture2D(uNoise, w * 0.117).g - 0.5;
          float d = distance(vWorldPos, cameraPosition);
          float tone = (fine * 0.6 + mid * 0.4) * (1.0 - smoothstep(25.0, 90.0, d)) + micro * 0.8 * (1.0 - smoothstep(4.0, 22.0, d));
          diffuseColor.rgb *= 1.0 + tone * ${strength.toFixed(3)};
        }`
      );
  };
  mat.customProgramCacheKey = () => `grain:${strength}`;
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
  const shared = { noise: { value: noiseTexture() }, night: { value: 0 } };
  const std = (color, roughness, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, ...extra });

  const m = {
    wall: facade(std(0xffffff, 0.88, { vertexColors: true }), shared),
    roofPlain: std(0xffffff, 0.82, { vertexColors: true }),
    far: std(0xffffff, 0.9, { vertexColors: true }),
    trunk: std(0x4d3b2c, 0.95),
    crown: std(0xffffff, 0.92, { vertexColors: true }),
  };

  return {
    byName: m,
    /** Ground material showing one orthophoto texture. */
    ground(map) {
      // Diffuse only: the photo already contains whatever sheen the real surface had.
      return grain(new THREE.MeshLambertMaterial({ map }), shared, 0.22);
    },
    /** Roof material: the same photo seen from above, on the scanned roof shape. */
    roof(map) {
      return grain(new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide }), shared, 0.1);
    },
    setNight(v) {
      shared.night.value = v;
    },
  };
}
