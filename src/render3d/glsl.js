import * as THREE from 'three'

/** Direction toward the sun: a clear morning, high enough to light every room over its walls. */
export const SUN_DIR = new THREE.Vector3(0.66, 0.68, 0.32).normalize()

export const NOISE = /* glsl */ `
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float hash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}
vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x),
             mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; }
  return s;
}`

const sunXZ = new THREE.Vector2(SUN_DIR.x, SUN_DIR.z).normalize()

/** Haze color by direction, warm toward the sun. The sky's horizon and the fog share it, so far ground melts away. */
export const HAZE = /* glsl */ `
vec3 hazeColor(vec3 d) {
  float az = max(dot(normalize(d.xz + 1e-5), vec2(${sunXZ.x.toFixed(4)}, ${sunXZ.y.toFixed(4)})), 0.0);
  return mix(vec3(0.50, 0.60, 0.70), vec3(0.95, 0.80, 0.60), pow(az, 4.0));
}`
