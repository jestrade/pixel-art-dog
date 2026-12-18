import * as THREE from 'three'

const MAX_WALKERS = 5
const UP = new THREE.Vector3(0, 1, 0)

/** Wind shared by every leaf and blade, and the dogs' positions, which press the grass down. */
export function createVegetation(quality) {
  const uniforms = {
    uTime: { value: 0 },
    uWalkers: { value: Array.from({ length: MAX_WALKERS }, () => new THREE.Vector3(0, -99, 0)) },
  }
  // Same plants on every visit
  let state = 1234567
  const random = () => (state = (state * 16807) % 2147483647) / 2147483647
  const density = quality < 1 ? 0.4 : 1

  const leaves = []
  const blades = []

  /** A round cluster of leaves, denser toward its surface. `size` is the length of a leaf. */
  function leafCluster(center, radius, color, { count, size, stretch = 1 }) {
    const base = new THREE.Color(color)
    const total = Math.ceil(count * density)
    const scale = size / Math.sqrt(density) ** 0.7
    for (let i = 0; i < total; i++) {
      const outward = new THREE.Vector3(random() * 2 - 1, random() * 2 - 1, random() * 2 - 1)
      if (outward.lengthSq() < 0.01) outward.copy(UP)
      outward.normalize()
      // Lumpy outline instead of a perfect ball
      const lump = 0.86 + 0.2 * Math.sin(outward.x * 5 + center.x) * Math.sin(outward.y * 6 + center.z) * Math.sin(outward.z * 5)
      const depth = 0.55 + 0.45 * Math.sqrt(random())
      const position = outward.clone().multiplyScalar(radius * lump * depth)
      position.y *= stretch
      // Leaves deep inside the cluster get less light
      const tone = base.clone().multiplyScalar((0.35 + 0.75 * (depth - 0.55) / 0.45) * (0.8 + random() * 0.4))
      leaves.push({ position: position.add(center), outward, tone, scale: scale * (0.7 + random() * 0.6) })
    }
  }

  /** Leaves over the top and sides of a hedge box. */
  function hedge(x, y, z, w, h, d, color) {
    const base = new THREE.Color(color)
    const faces = [
      { area: w * d, at: () => [random(), 1, random()], n: [0, 1, 0] },
      { area: w * h, at: () => [random(), random(), 1], n: [0, 0, 1] },
      { area: w * h, at: () => [random(), random(), 0], n: [0, 0, -1] },
      { area: d * h, at: () => [1, random(), random()], n: [1, 0, 0] },
      { area: d * h, at: () => [0, random(), random()], n: [-1, 0, 0] },
    ]
    for (const face of faces) {
      const total = Math.ceil(face.area * 75 * density)
      for (let i = 0; i < total; i++) {
        const [fx, fy, fz] = face.at()
        const outward = new THREE.Vector3(...face.n).add(new THREE.Vector3(random() - 0.5, random() - 0.3, random() - 0.5)).normalize()
        const out = random() * 0.09 - 0.03
        leaves.push({
          position: new THREE.Vector3(x + w * fx, y + h * fy, z + d * fz).addScaledVector(outward, out),
          outward,
          tone: base.clone().multiplyScalar(0.55 + random() * 0.65),
          scale: (0.13 + random() * 0.1) / Math.sqrt(density) ** 0.7,
        })
      }
    }
  }

  /** Grass over a rectangle, except where `isBlocked(x, z)` is true. `perUnit` blades per square unit. */
  function lawn(x, z, w, d, perUnit, height, isBlocked, groundAt = () => 0) {
    const total = Math.round(w * d * perUnit * density)
    for (let i = 0; i < total; i++) {
      const px = x + random() * w, pz = z + random() * d
      if (isBlocked(px, pz)) continue
      blades.push({ x: px, y: groundAt(px, pz), z: pz, height: height * (0.6 + random() * 0.8) })
    }
  }

  function plantMaterial(kind) {
    const material = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: kind === 'leaf' ? 0.6 : 0.8 })
    material.customProgramCacheKey = () => `plant:${kind}`
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms)
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
          uniform float uTime;
          uniform vec3 uWalkers[${MAX_WALKERS}];
          attribute vec3 outward;
          varying float vTip;`)
        // Lit by the direction of the whole plant, not of each tiny card, so foliage shades softly
        .replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = normalMatrix * outward;')
        .replace('#include <project_vertex>', /* glsl */ `
          vec4 plantPos = instanceMatrix * vec4(transformed, 1.0);
          vec3 root = instanceMatrix[3].xyz;
          vTip = ${kind === 'leaf' ? 'position.y' : 'uv.y'};
          float gust = sin(uTime * 1.3 + root.x * 0.5 + root.z * 0.35) * 0.6 + sin(uTime * 3.1 + root.x * 2.1 + root.z * 1.7) * 0.4;
          ${kind === 'leaf'
            ? 'plantPos.xyz += vec3(0.6, 0.15, 0.4) * gust * 0.018 * min(root.y, 2.0);'
            : `plantPos.xz += vec2(0.8, 0.5) * gust * 0.035 * vTip * vTip;
          for (int i = 0; i < ${MAX_WALKERS}; i++) {
            vec3 away = root - uWalkers[i];
            float press = (1.0 - smoothstep(0.15, 0.6, length(away.xz))) * (1.0 - smoothstep(0.1, 0.4, uWalkers[i].y));
            plantPos.y -= press * vTip * 0.12;
            plantPos.xz += normalize(away.xz + 1e-4) * press * vTip * 0.12;
          }`}
          vec4 mvPosition = viewMatrix * modelMatrix * plantPos;
          gl_Position = projectionMatrix * mvPosition;`)
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vTip;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          diffuseColor.rgb *= ${kind === 'leaf' ? 'mix(0.8, 1.15, vTip)' : 'mix(0.4, 1.0, vTip)'};`)
        // Both sides of a card use the plant's normal
        .replace('#include <normal_fragment_begin>', `float faceDirection = gl_FrontFacing ? 1.0 : -1.0;
          vec3 normal = normalize(vNormal);
          vec3 nonPerturbedNormal = normal;`)
    }
    return material
  }

  function instanced(geometry, kind, count, place) {
    const mesh = new THREE.InstancedMesh(geometry, plantMaterial(kind), count)
    const outward = new Float32Array(count * 3)
    const matrix = new THREE.Matrix4()
    for (let i = 0; i < count; i++) {
      const { color, normal } = place(i, matrix)
      mesh.setMatrixAt(i, matrix)
      mesh.setColorAt(i, color)
      normal.toArray(outward, i * 3)
    }
    geometry.setAttribute('outward', new THREE.InstancedBufferAttribute(outward, 3))
    mesh.receiveShadow = true
    mesh.frustumCulled = false
    mesh.userData.noAO = true
    return mesh
  }

  function leafMesh() {
    // Pointed leaf folded along its middle, growing up +y
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.24, 0.45, 0.06, 0, 1, 0, -0.24, 0.45, 0.06, 0, 0.5, -0.03], 3))
    geometry.setIndex([0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4])
    geometry.computeVertexNormals()
    const direction = new THREE.Vector3(), turn = new THREE.Quaternion(), spin = new THREE.Quaternion(), size = new THREE.Vector3()
    const mesh = instanced(geometry, 'leaf', leaves.length, (i, matrix) => {
      const leaf = leaves[i]
      direction.set(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(1.9).add(leaf.outward).normalize()
      turn.setFromUnitVectors(UP, direction).multiply(spin.setFromAxisAngle(UP, random() * 6.28))
      matrix.compose(leaf.position, turn, size.setScalar(leaf.scale))
      return { color: leaf.tone, normal: leaf.outward }
    })
    mesh.castShadow = true
    return mesh
  }

  function grassMesh() {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, -0.36, 0.55, 0.1, 0.36, 0.55, 0.1, 0, 1, 0.35], 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 0.55, 1, 0.55, 0.5, 1], 2))
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(Array(5).fill([0, 1, 0]).flat(), 3))
    geometry.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4])
    const turn = new THREE.Quaternion(), position = new THREE.Vector3(), size = new THREE.Vector3(), color = new THREE.Color()
    const width = 0.035 / Math.sqrt(density)
    return instanced(geometry, 'blade', blades.length, (i, matrix) => {
      const blade = blades[i]
      turn.setFromAxisAngle(UP, random() * 6.28)
      matrix.compose(position.set(blade.x, blade.y, blade.z), turn, size.set(width, blade.height, blade.height))
      color.setHSL(0.235 + random() * 0.05, 0.5 + random() * 0.15, 0.18 + random() * 0.1)
      return { color, normal: UP }
    })
  }

  return {
    leafCluster,
    hedge,
    lawn,
    /** Call once, after everything is planted. */
    addTo(scene) { scene.add(leafMesh(), grassMesh()) },
    update(time, walkers) {
      uniforms.uTime.value = time
      walkers.forEach((position, i) => uniforms.uWalkers.value[i]?.copy(position))
    },
  }
}
