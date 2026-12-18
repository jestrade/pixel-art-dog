import * as THREE from 'three'
import { NOISE } from './glsl.js'

/**
 * One GLSL body per surface. Each gets:
 *   p       position in the surface's own space: x runs along the grain (furniture), or world position (house)
 *   n       normal
 *   detail  1 up close, 0 when fine detail would be smaller than a pixel
 *   px      size of a pixel in scene units
 * and may change `col`, `rough` and `h` (relief height, in scene units).
 */
const SURFACES = {
  plain: '',
  wood: /* glsl */ `
    float across = p.y + p.z * 1.3;
    float warp = fbm(vec2(p.x * 0.7, across * 2.0));
    float ring = 0.5 + 0.5 * sin(across * 16.0 + warp * 11.0);
    float fiber = mix(0.5, vnoise(vec2(p.x * 2.5, across * 45.0)), detail);
    col *= mix(0.72, 1.14, ring * 0.45 + fiber * 0.55);
    rough = 0.42 + fiber * 0.2;
    h = fiber * 0.004;`,
  planks: /* glsl */ `
    float row = floor(p.z / 0.32);
    float along = p.x / 2.6 + hash12(vec2(row, 3.0));
    float id = hash12(vec2(row, floor(along)));
    float across = p.z + id * 40.0;
    float warp = fbm(vec2(p.x * 0.6 + id * 9.0, across * 2.5));
    float ring = 0.5 + 0.5 * sin(across * 20.0 + warp * 13.0);
    float fiber = mix(0.5, vnoise(vec2(p.x * 2.2, across * 48.0)), detail);
    col *= mix(0.74, 1.12, id) * mix(0.8, 1.12, ring * 0.4 + fiber * 0.6);
    col = mix(col, col * vec3(1.08, 0.95, 0.84), hash12(vec2(id, 7.0)));
    vec2 f = vec2(fract(along), fract(p.z / 0.32));
    vec2 e = min(f, 1.0 - f) * vec2(2.6, 0.32);
    float gap = seam(min(e.x, e.y), 0.008, px);
    col *= 1.0 - 0.7 * gap;
    rough = 0.36 + fiber * 0.16 + gap * 0.3;
    h = fiber * 0.002 - gap * 0.01;`,
  tile: /* glsl */ `TILES(1.0, 0.022)`,
  bathTile: /* glsl */ `TILES(0.5, 0.014)`,
  carpet: /* glsl */ `
    vec2 q = vec2(p.x, p.y + p.z); // a rug's thin side may be y or z
    float pile = mix(0.5, vnoise(q * 34.0), detail);
    col *= mix(0.74, 1.14, pile) * mix(0.88, 1.1, fbm(q * 0.9));
    rough = 1.0;
    h = pile * 0.02;`,
  fabric: /* glsl */ `
    vec2 q = vec2(p.x, p.y + p.z);
    float close = 1.0 - smoothstep(0.003, 0.009, px);
    float weave = mix(0.5, 0.5 + 0.25 * (sin(q.x * 210.0) + sin(q.y * 210.0)), close);
    float fold = fbm(q * 2.2);
    col *= mix(0.86, 1.1, weave) * mix(0.88, 1.12, fold);
    rough = 0.95;
    h = weave * 0.003 + fold * 0.03;`,
  plaster: /* glsl */ `
    float mottled = fbm(p.xz * 1.1 + p.y * 1.7);
    col *= mix(0.9, 1.06, mottled);
    rough = 0.92;
    h = vnoise((p.xz + p.y) * 24.0) * 0.0012 * detail;
    // Skirting board at the foot of indoor walls
    if (abs(n.y) < 0.5) {
      float line = seam(abs(p.y - 0.2), 0.008, px);
      float board = 1.0 - smoothstep(0.2, 0.2 + px, p.y);
      col = mix(col, vec3(0.74, 0.71, 0.65), board) * (1.0 - 0.45 * line);
      rough = mix(rough, 0.45, board);
    }`,
  // The cut top of the walls
  cap: /* glsl */ `
    col *= mix(0.86, 1.06, fbm(p.xz * 1.6)) * mix(1.0, mix(0.93, 1.05, vnoise(p.xz * 30.0)), detail);
    rough = 0.95;`,
  brick: /* glsl */ `
    float u = abs(n.x) > 0.5 ? p.z : p.x;
    float row = floor(p.y / 0.17);
    vec2 g = vec2(u / 0.5 + 0.5 * mod(row, 2.0), p.y / 0.17);
    float id = hash12(floor(g));
    vec2 f = fract(g);
    vec2 e = min(f, 1.0 - f) * vec2(0.5, 0.17);
    float mortar = seam(min(e.x, e.y), 0.011, px);
    float grit = mix(0.5, vnoise(vec2(u, p.y) * 34.0), detail);
    col *= mix(0.66, 1.2, id) * mix(0.82, 1.12, grit);
    col = mix(col, vec3(0.47, 0.43, 0.37), mortar);
    rough = 0.93;
    h = grit * 0.006 - mortar * 0.02;`,
  stone: /* glsl */ `
    // Irregular flagstones: distance to the border between the two nearest cells
    vec2 q = p.xz * 1.05, cell = floor(q);
    float d1 = 9.0, d2 = 9.0; vec2 id = vec2(0.0);
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 c = cell + vec2(float(i), float(j));
      float d = length(c + 0.2 + 0.6 * hash22(c) - q);
      if (d < d1) { d2 = d1; d1 = d; id = c; } else if (d < d2) d2 = d;
    }
    float joint = seam(d2 - d1, 0.05, px);
    float grit = mix(0.5, fbm(p.xz * 14.0), detail);
    col *= mix(0.72, 1.15, hash12(id)) * mix(0.75, 1.15, grit);
    col = mix(col, vec3(0.11, 0.105, 0.07), joint);
    rough = 0.88;
    h = grit * 0.02 - joint * 0.03;`,
  rock: /* glsl */ `
    float grit = fbm(p.xz * 9.0 + p.y * 5.0);
    col *= mix(0.65, 1.2, grit);
    rough = 0.9;
    h = grit * 0.03 * detail;`,
  bark: /* glsl */ `
    float ridge = fbm(vec2(p.x * 2.5, atan(p.y, p.z) * 5.0));
    col *= mix(0.45, 1.25, ridge);
    rough = 1.0;
    h = ridge * 0.07;`,
  soil: /* glsl */ `
    float clod = fbm(vec2(p.x, p.y + p.z) * 9.0);
    col *= mix(0.5, 1.3, clod);
    rough = 1.0;
    h = clod * 0.05 * detail;`,
  lawn: /* glsl */ `
    float patchy = fbm(p.xz * 0.35);
    float tuft = fbm(p.xz * 5.0);
    float blade = mix(0.5, vnoise(p.xz * 28.0), detail);
    col *= mix(0.6, 1.3, patchy) * mix(0.7, 1.2, tuft) * mix(0.6, 1.3, blade);
    col = mix(col, col * vec3(1.55, 1.15, 0.8), smoothstep(0.45, 0.75, fbm(p.xz * 0.12 + 8.0)));
    rough = 1.0;
    h = (tuft * 0.04 + blade * 0.02) * detail;`,
  leather: /* glsl */ `
    float grain = mix(0.5, vnoise(p.xy * 40.0 + p.z * 30.0), detail);
    col *= mix(0.85, 1.1, grain);
    rough = 0.5;
    h = grain * 0.003;`,
}

const HELPERS = /* glsl */ `
${NOISE}
// A thin line of half width w at distance d, faded instead of aliased once it is thinner than a pixel
float seam(float d, float w, float px) {
  return (1.0 - smoothstep(w, w + px * 1.5, d)) * min(1.0, w * 3.0 / px);
}
#define TILES(SIZE, GROUT) \\
  vec2 g = p.xz / SIZE; vec2 f = fract(g); float id = hash12(floor(g)); \\
  vec2 e = min(f, 1.0 - f) * SIZE; float grout = seam(min(e.x, e.y), GROUT, px); \\
  float vein = fbm(p.xz * 3.0 + id * 31.0); \\
  col *= mix(0.9, 1.06, id) * mix(0.86, 1.1, vein); \\
  col = mix(col, col * vec3(0.5, 0.48, 0.45), grout); \\
  rough = mix(0.22 + vein * 0.12, 0.95, grout); h = -grout * 0.012;
`

/** Standard material with a procedural surface. Geometry needs a `surfacePos` (vec3) and a `color` attribute. */
function createSurfaceMaterial(surface, params) {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.6, vertexColors: true, ...params })
  // A surface computes its own roughness; an explicit one still wins (a glossy worktop, for example).
  const ownRoughness = params.roughness === undefined && surface !== 'plain'
  material.customProgramCacheKey = () => `surface:${surface}:${ownRoughness}`
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 surfacePos;\nvarying vec3 vSurfacePos, vSurfaceNormal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurfacePos = surfacePos; vSurfaceNormal = normal;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vSurfacePos, vSurfaceNormal;
        ${HELPERS}
        void shadeSurface(vec3 p, vec3 n, float px, float detail, inout vec3 col, inout float rough, inout float h) {
          ${SURFACES[surface]}
        }`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        vec3 surfaceWidth = fwidth(vSurfacePos);
        float surfacePx = max(max(surfaceWidth.x, max(surfaceWidth.y, surfaceWidth.z)), 1e-5);
        float surfaceRough = roughness, surfaceHeight = 0.0;
        shadeSurface(vSurfacePos, normalize(vSurfaceNormal), surfacePx, 1.0 - smoothstep(0.012, 0.05, surfacePx),
          diffuseColor.rgb, surfaceRough, surfaceHeight);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = ${ownRoughness ? 'surfaceRough' : 'roughness'};`)
      .replace('#include <normal_fragment_maps>', /* glsl */ `{
        // Bump from the relief's screen-space slope, as in three.js's bump maps
        vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
        vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
        float det = dot(sx, r1) * faceDirection;
        vec3 grad = sign(det) * (dFdx(surfaceHeight) * r1 + dFdy(surfaceHeight) * r2);
        float bump = 1.0 - smoothstep(0.02, 0.09, surfacePx);
        normal = normalize(abs(det) * normal - grad * bump);
      }`)
  }
  return material
}

/**
 * A look is plain data: a surface name, a color and optional material parameters (roughness, metalness,
 * emissive, emissiveIntensity). Colors are baked into vertices, so looks that differ only in color share a material.
 */
export const look = (surface, color, params = {}) => ({ surface, color, params })

/** Builds and reuses one material per surface and parameter set. */
export function createMaterialLibrary() {
  const cache = new Map()
  return {
    keyOf: ({ surface, params }) => surface + JSON.stringify(params),
    get(entry) {
      const key = this.keyOf(entry)
      if (!cache.has(key)) cache.set(key, createSurfaceMaterial(entry.surface, entry.params))
      return cache.get(key)
    },
  }
}
