import * as THREE from 'three'
import { HAZE, NOISE, SUN_DIR } from './glsl.js'

// Three.js fog has a single color. Every material in this page gets a directional haze instead.
THREE.ShaderChunk.fog_pars_vertex = /* glsl */ `
#ifdef USE_FOG
  varying vec3 vFogDir;
#endif`
THREE.ShaderChunk.fog_vertex = /* glsl */ `
#ifdef USE_FOG
  vFogDir = transpose(mat3(viewMatrix)) * mvPosition.xyz;
#endif`
THREE.ShaderChunk.fog_pars_fragment = /* glsl */ `
#ifdef USE_FOG
  uniform vec3 fogColor;
  uniform float fogDensity;
  varying vec3 vFogDir;
  ${HAZE}
#endif`
THREE.ShaderChunk.fog_fragment = /* glsl */ `
#ifdef USE_FOG
  float fogDist = length(vFogDir);
  float fogAmount = 1.0 - exp(-fogDensity * fogDensity * fogDist * fogDist);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, hazeColor(vFogDir / max(fogDist, 1e-4)), fogAmount);
#endif`

function createSky() {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { uTime: { value: 0 }, uSunDisk: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position.z = gl_Position.w; // always behind everything
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uSunDisk;
      varying vec3 vDir;
      ${NOISE}
      ${HAZE}
      const vec3 SUN = vec3(${SUN_DIR.toArray().map((n) => n.toFixed(4)).join(', ')});
      void main() {
        vec3 d = normalize(vDir);
        float mu = max(dot(d, SUN), 0.0);
        float up = max(d.y, 0.0);
        vec3 haze = hazeColor(d);
        vec3 col = mix(haze, vec3(0.13, 0.29, 0.60), pow(up, 0.5));
        col += vec3(1.0, 0.78, 0.5) * (pow(mu, 8.0) * 0.25 + pow(mu, 90.0) * 1.2);
        vec2 uv = d.xz / max(d.y, 0.05);
        float n = fbm(uv * 0.9 + vec2(uTime * 0.006, 0.0)) + 0.2 * vnoise(uv * 6.0);
        float cover = smoothstep(0.5, 0.8, n) * smoothstep(0.03, 0.25, d.y);
        col = mix(col, vec3(0.95, 0.93, 0.9) * (1.35 - 0.6 * n) + vec3(0.6, 0.45, 0.25) * pow(mu, 4.0), cover * 0.85);
        col += vec3(1.0, 0.85, 0.6) * 22.0 * smoothstep(0.9994, 0.9998, dot(d, SUN)) * uSunDisk;
        // Below the horizon: haze on screen, light bounced from the meadow in the environment capture.
        if (d.y < 0.0) col = mix(haze, mix(vec3(0.16, 0.18, 0.09), haze, uSunDisk), smoothstep(0.0, -0.2, d.y));
        gl_FragColor = vec4(col, 1.0);
      }`,
  })
  const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 16), material)
  sky.frustumCulled = false
  sky.renderOrder = -10
  sky.userData.noAO = true
  return sky
}

/**
 * Sky, sun, image-based light and haze around a house centered at `center`.
 * `update(time, camera)` must run once per frame.
 */
export function createEnvironment({ renderer, scene, center, quality }) {
  const sky = createSky()

  // The sky lights the scene. The sun disk stays out of the capture: there the directional light plays its part.
  const pmrem = new THREE.PMREMGenerator(renderer)
  const captureScene = new THREE.Scene()
  captureScene.add(sky)
  sky.material.uniforms.uSunDisk.value = 0
  scene.environment = pmrem.fromScene(captureScene, 0, 0.1, 1000).texture
  scene.environmentIntensity = 0.95
  sky.material.uniforms.uSunDisk.value = 1
  pmrem.dispose()
  scene.add(sky)

  scene.fog = new THREE.FogExp2('#ffffff', 1 / 260)

  const sun = new THREE.DirectionalLight('#ffdfb4', 3.6)
  sun.position.copy(center).addScaledVector(SUN_DIR, 60)
  sun.target.position.copy(center)
  sun.castShadow = true
  sun.shadow.mapSize.setScalar(quality < 1 ? 2048 : 4096)
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 10, far: 110 })
  sun.shadow.bias = -0.0003
  sun.shadow.normalBias = 0.025
  scene.add(sun, sun.target)

  return {
    update(time, camera) {
      sky.position.copy(camera.position)
      sky.material.uniforms.uTime.value = time
    },
  }
}
