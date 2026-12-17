// One uniform shared by the glazing batches. Daytime is also the default in
// the detached building editor where there is no environment clock.
export const twilight = { value: 0 };
const installed = new WeakSet();

export function setApartmentTime(mood) {
  // The night rig uses a positive elevation for the moon. Test isNight first.
  twilight.value = mood?.night ?? (mood?.isNight ? 1 : mood?.clock === '18:50' ? 0.55 : 0);
}

const vertex = /* glsl */ `
  varying vec3 vApartmentSeed;
  varying vec3 vWindowPane;

  // Hash the stable room centre, not the draw index. This survives reordering
  // of the instanced batches, camera moves, and spatial culling.
  vec3 apartmentSeed(vec3 positionMetres) {
    vec3 p = fract(floor(positionMetres * 20.0 + 0.5) * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.xxy + p.yxx) * p.zyx);
  }
`;

const fragment = /* glsl */ `
  uniform float uApartmentTime;
  varying vec3 vApartmentSeed;
  varying vec3 vWindowPane;

  vec3 apartmentLight() {
    if (uApartmentTime <= 0.0 || vWindowPane.z < 0.99) return vec3(0.0);
    // The modern window map has two panes and one central mullion. Match
    // both glazing rectangles, keeping the gasket and outer sash unlit.
    vec2 p = vWindowPane.xy;
    float pane = step(0.5, p.x);
    float center = mix(0.276, 0.728, pane);
    vec2 edge = abs(p - vec2(center, 0.50));
    vec2 glass = 1.0 - smoothstep(vec2(0.150, 0.371), vec2(0.167, 0.397), edge);
    float aperture = glass.x * glass.y;
    if (aperture <= 0.0) return vec3(0.0);

    // One room behind both panes. At dusk only a subset of the evening
    // households are home. Others stay dark or borrow light from a hallway.
    vec3 seed = vApartmentSeed;
    float on = 1.0 - step(0.52 * uApartmentTime, seed.x);
    float borrowed = (1.0 - step(0.77, seed.x)) * mix(0.015, 0.085, seed.z);
    float power = mix(borrowed, mix(0.62, 1.95, seed.y * seed.y), on);
    vec3 bulb = mix(vec3(1.0, 0.40, 0.12), vec3(1.0, 0.77, 0.48), seed.z);
    vec2 delta = p - vec2(0.24 + 0.52 * seed.y, 0.71);
    float falloff = 0.32 + 0.75 * exp(-4.3 * dot(delta, delta));
    float curtains = smoothstep(0.28, 0.46, abs(p.x - 0.5));
    float folds = 0.68 + 0.16 * sin(61.0 * p.x + 7.0 * seed.z);
    float shade = mix(1.0, folds, curtains) * mix(1.0, 0.76, abs(pane - seed.y));
    return bulb * (aperture * power * falloff * shade * uApartmentTime);
  }
`;

export function installApartmentLights(material) {
  if (!material?.isMaterial || installed.has(material)) return;
  installed.add(material);
  const compile = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + '-apartment-glazing-v1';
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    // Three only defines USE_INSTANCING in the vertex shader. Check the
    // program variant here, before changing either shader stage.
    if (!shader.instancing) return;
    shader.uniforms.uApartmentTime = twilight;
    shader.vertexShader = vertex + shader.vertexShader.replace(
      '#include <uv_vertex>',
      `#include <uv_vertex>
        vApartmentSeed = apartmentSeed((modelMatrix * instanceMatrix[3]).xyz);
        vWindowPane = vec3(uv, normal.z);
      `
    );
    shader.fragmentShader = fragment + shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      'totalEmissiveRadiance = apartmentLight();'
    );
  };
  material.needsUpdate = true;
}
