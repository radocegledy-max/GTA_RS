import * as THREE from 'three';

// A periodic volume in world space. Only the visible copy moves with the
// viewer, so driving past drops and turning the camera both preserve parallax.
const SIDE = 42;
const vertexShader = `
  attribute vec4 seed;
  uniform vec3 drift;
  uniform vec2 wind;
  uniform float phase, opacity, nearFade;
  varying vec2 corner;
  varying float strength;
  const float side = ${SIDE}.0;
  void main() {
    // Discrete speed variation makes the vertically wrapped clock seamless.
    float speed = (12.0 + floor(seed.w * 9.0)) / 16.0;
    vec3 p = seed.xyz * side + drift * vec3(1., speed, 1.);
    #ifdef SNOW
      float wobble = phase + 6.2831853 * seed.x;
      p.x += .27 * sin(wobble + seed.z * 11.);
      p.z += .19 * cos(wobble * 2. + seed.y * 13.);
    #endif
    vec3 relative = mod(p - cameraPosition + side * .5, side) - side * .5;
    float dist = length(relative);
    vec3 view = mat3(viewMatrix) * relative;
    if (view.z >= 0. || dist > side * .5) {
      gl_Position = vec4(2.,2.,2.,1.);
      return;
    }
    corner = position.xy;
    strength = opacity * (.58 + .42 * seed.w)
      * smoothstep(nearFade, nearFade + 1.8, dist)
      * (1. - smoothstep(side * .31, side * .5, dist));
    #ifdef SNOW
      float radius = .012 + .023 * seed.w;
      view.xy += corner * radius;
    #else
      // Project a short segment of the physical trajectory, including its
      // depth component for a camera looking down from above the roofs.
      vec3 velocity = mat3(viewMatrix) * vec3(wind.x, -9.5 * speed, wind.y);
      vec2 motion = velocity.xy - view.xy * velocity.z / min(view.z, -.25);
      float projected = length(motion);
      vec2 axis = projected > .001 ? motion / projected : vec2(0.,1.);
      float radius = .006 + .00075 * dist;
      float halfLength = clamp(.012 * projected, radius, .245);
      view.xy += corner.x * radius * vec2(axis.y, -axis.x)
               + corner.y * halfLength * axis;
    #endif
    gl_Position = projectionMatrix * vec4(view, 1.);
  }`;

const fragmentShader = `
  varying vec2 corner;
  varying float strength;
  uniform float night;
  void main() {
    #ifdef SNOW
      float coverage = 1. - smoothstep(.10, 1., dot(corner,corner));
      vec3 light = vec3(.91,.95,1.);
    #else
      float coverage = (1. - smoothstep(.03, 1., abs(corner.x)))
                     * (1. - smoothstep(.38, 1., abs(corner.y)));
      vec3 light = vec3(.62,.75,.88);
    #endif
    gl_FragColor = vec4(mix(light, vec3(.13,.21,.33), night), coverage * strength);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

function createLayer(scene, snow) {
  const capacity = snow ? 3600 : 8600;
  const seeds = new Float32Array(capacity * 4);
  for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setIndex([0,1,2, 0,2,3]);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([
    -1,-1,0, 1,-1,0, 1,1,0, -1,1,0
  ], 3));
  geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4));
  const uniforms = {
    drift: { value: new THREE.Vector3() }, wind: { value: new THREE.Vector2() },
    phase: { value: 0 }, opacity: { value: 0 }, night: { value: 0 },
    nearFade: { value: 1 }
  };
  const material = new THREE.ShaderMaterial({
    uniforms, vertexShader, fragmentShader, defines: snow ? { SNOW: 1 } : {},
    transparent: true, depthWrite: false, depthTest: true
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = snow ? 'Snow' : 'Rain';
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;
  mesh.raycast = () => {};
  scene.add(mesh);
  return {
    mesh,
    set(amount, east, south, night) {
      mesh.visible = amount > 0;
      geometry.instanceCount = Math.ceil(capacity * Math.sqrt(amount));
      uniforms.opacity.value = (snow ? .95 : .49) * Math.pow(amount, .28);
      uniforms.wind.value.set(east, south).multiplyScalar(snow ? .72 : .55);
      uniforms.night.value = night;
    },
    update(dt, near) {
      if (!mesh.visible) return;
      const { drift, wind, phase, nearFade } = uniforms;
      const p = drift.value;
      p.x = (p.x + dt * wind.value.x) % SIDE;
      p.z = (p.z + dt * wind.value.y) % SIDE;
      p.y = (p.y - dt * (snow ? 1.05 : 9.5)) % (16 * SIDE);
      if (snow) phase.value = (phase.value + dt * 1.34) % (2 * Math.PI);
      nearFade.value = Math.max(.85, near);
    },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    }
  };
}

const unit = value => THREE.MathUtils.clamp(Number(value) || 0, 0, 1);

export function createPrecipitation(scene, camera) {
  let rainLayer, snowLayer, active = false, disposed = false;
  return {
    setWeather({ rain = 0, snow = 0, wind = 0, windDirection = 0, night = 0 } = {}) {
      if (disposed) return;
      rain = unit(rain);
      snow = unit(snow);
      active = rain > 0 || snow > 0;
      // Meteorological bearings name the direction the wind comes FROM.
      const angle = THREE.MathUtils.degToRad((Number(windDirection) || 0) % 360);
      const speed = THREE.MathUtils.clamp(Number(wind) || 0, 0, 40);
      const east = -Math.sin(angle) * speed, south = Math.cos(angle) * speed;
      if (rain && !rainLayer) rainLayer = createLayer(scene, false);
      if (snow && !snowLayer) snowLayer = createLayer(scene, true);
      rainLayer?.set(rain, east, south, unit(night));
      snowLayer?.set(snow, east, south, unit(night));
    },
    update(dt) {
      if (!active || !(dt > 0) || !Number.isFinite(dt)) return;
      rainLayer?.update(dt, camera.near);
      snowLayer?.update(dt, camera.near);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      active = false;
      rainLayer?.dispose();
      snowLayer?.dispose();
      rainLayer = snowLayer = null;
    }
  };
}
