import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'

/** Exposure, filmic curve (ACES) and grade: cool shadows, warm highlights, vignette and a little grain. */
const FinalShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uExposure: { value: 1.15 },
    uRes: { value: new THREE.Vector2(1, 1) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime, uExposure;
    uniform vec2 uRes;
    varying vec2 vUv;
    float hash(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }
    // ACES fit by Stephen Hill, as in three.js
    vec3 aces(vec3 c) {
      const mat3 inM = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
      const mat3 outM = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
      c = inM * (c / 0.6);
      c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081);
      return clamp(outM * c, 0.0, 1.0);
    }
    float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
    void main() {
      vec2 q = vUv - 0.5;
      vec3 c = aces(texture2D(tDiffuse, vUv).rgb * uExposure);
      float l = luma(c);
      c += vec3(-0.006, 0.002, 0.010) * (1.0 - smoothstep(0.0, 0.4, l));
      c *= mix(vec3(1.0), vec3(1.04, 1.0, 0.94), smoothstep(0.3, 1.0, l));
      c = mix(c, c * c * (3.0 - 2.0 * c), 0.15);
      c *= mix(1.0, 0.68, smoothstep(0.4, 1.0, length(q) * 1.35));
      c = max(c, 0.0);
      c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); // linear to sRGB
      c += (hash(vUv * uRes + fract(uTime) * 371.0) - 0.5) * 0.018;
      gl_FragColor = vec4(c, 1.0);
    }`,
}

/** Contact shadows that skip objects marked `userData.noAO` (sky, grass, leaves), which only add noise. */
class ContactShadowPass extends GTAOPass {
  overrideVisibility() {
    super.overrideVisibility()
    this.scene.traverse((object) => {
      if (object.userData.noAO) object.visible = false
    })
  }
}

/** HDR rendering with contact shadows, bloom and the final grade. Contact shadows are off below full quality. */
export function createPost(renderer, scene, camera, quality) {
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })
  const composer = new EffectComposer(renderer, target)
  composer.addPass(new RenderPass(scene, camera))
  if (quality >= 1) {
    const contact = new ContactShadowPass(scene, camera, 1, 1)
    contact.updateGtaoMaterial({ radius: 0.7, distanceExponent: 1.4, thickness: 1.2, scale: 1.3, samples: 12 })
    composer.addPass(contact)
  }
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.2, 0.6, 1.4))
  const final = new ShaderPass(FinalShader)
  composer.addPass(final)

  return {
    render(dt, time) {
      final.uniforms.uTime.value = time
      renderer.getDrawingBufferSize(final.uniforms.uRes.value)
      composer.render(dt)
    },
    setSize(width, height) {
      composer.setPixelRatio(renderer.getPixelRatio())
      composer.setSize(width, height)
    },
  }
}
