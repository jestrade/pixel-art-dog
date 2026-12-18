import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js'
import { ACTIONS } from '../game/actions.ts'
import { ACCENT_COLORS } from '../render/breedPalettes.ts'
import { DOG_BREEDS } from './dogBreeds.js'

// The models only bring standing clips (and one a sitting clip). Everything else is posed here, on top of the
// clip: the body bone tilts and bobs, and each leg is solved so its paw reaches the point the gait asks for.

const breedById = new Map(DOG_BREEDS.map((breed) => [breed.id, breed]))
const files = new Map()

/** Loads each file once; every dog of that breed clones it. */
function loadBreed(breed) {
  if (!files.has(breed.id)) {
    files.set(breed.id, new GLTFLoader().loadAsync(breed.url).then((gltf) => {
      gltf.scene.traverse((object) => {
        if (!object.isMesh) return
        const { map, normalMap, normalScale, aoMap } = object.material
        // Fur is matte; the files' own specular settings make it look like plastic
        object.material = new THREE.MeshStandardMaterial({ map, normalMap, normalScale, aoMap, roughness: 0.88, side: THREE.DoubleSide })
        map.anisotropy = 8
        object.castShadow = object.receiveShadow = true
        object.frustumCulled = false
      })
      return gltf
    }))
  }
  return files.get(breed.id)
}

const UP = new THREE.Vector3(0, 1, 0)
const ease = (rate, dt) => 1 - Math.exp(-rate * dt)
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3()
const turn = new THREE.Quaternion(), parentTurn = new THREE.Quaternion()

/** Turns a bone by `rotation`, given in world space. */
function rotateInWorld(bone, rotation) {
  bone.parent.getWorldQuaternion(parentTurn)
  bone.quaternion.premultiply(parentTurn).premultiply(rotation).premultiply(parentTurn.invert())
  bone.updateMatrixWorld(true)
}
const rotateAbout = (bone, axis, angle) => rotateInWorld(bone, turn.setFromAxisAngle(axis, angle))

const positionOf = (bone, out) => out.setFromMatrixPosition(bone.matrixWorld)
/** Angle from a to b around `axis`, both seen along it. */
function angleAround(axis, a, b) {
  a.addScaledVector(axis, -a.dot(axis))
  b.addScaledVector(axis, -b.dot(axis))
  return Math.atan2(v3.crossVectors(a, b).dot(axis), a.dot(b))
}

const reach = new THREE.Vector3(), knee = new THREE.Vector3(), hip = new THREE.Vector3(), ankle = new THREE.Vector3()

/** Two-bone inverse kinematics in the dog's side plane: bends the middle joint, then swings the leg to the target. */
function solveLeg([upper, middle, end], target, side) {
  positionOf(upper, hip)
  positionOf(middle, knee)
  positionOf(end, ankle)
  const a = hip.distanceTo(knee), b = knee.distanceTo(ankle)
  const distance = THREE.MathUtils.clamp(reach.subVectors(target, hip).length(), Math.abs(a - b) * 1.05, (a + b) * 0.995)
  const inner = Math.acos(THREE.MathUtils.clamp((a * a + b * b - distance * distance) / (2 * a * b), -1, 1))
  const current = angleAround(side, v1.subVectors(hip, knee), v2.subVectors(ankle, knee))
  rotateAbout(middle, side, Math.sign(current || 1) * inner - current)
  positionOf(end, ankle)
  rotateAbout(upper, side, angleAround(side, v1.subVectors(ankle, hip), v2.subVectors(target, hip)))
}

/**
 * A collar that fits the model: the skin is cut by the collar's plane around `center`, and the ring takes the
 * size of that cut. `tilt` turns the plane's normal up from the dog's forward axis.
 */
function createCollar(scene, center, { tilt, reach }, height, color) {
  const normal = new THREE.Vector3(Math.cos(tilt), Math.sin(tilt), 0)
  const across = new THREE.Vector3(-normal.y, normal.x, 0)
  const cut = new THREE.Box2()
  scene.traverse((mesh) => {
    if (!mesh.isSkinnedMesh) return
    const { position } = mesh.geometry.attributes
    const points = Array.from({ length: position.count }, (_, i) =>
      mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld).sub(center))
    const index = mesh.geometry.index.array
    for (let i = 0; i < index.length; i += 3) {
      for (let k = 0; k < 3; k++) {
        const a = points[index[i + k]], b = points[index[i + ((k + 1) % 3)]]
        const da = a.dot(normal), db = b.dot(normal)
        if (da * db >= 0) continue
        v1.lerpVectors(a, b, da / (da - db))
        if (v1.length() < reach * height) cut.expandByPoint(new THREE.Vector2(v1.dot(across), v1.z))
      }
    }
  })
  const radii = cut.getSize(new THREE.Vector2()).multiplyScalar(0.5)
  const middle = cut.getCenter(new THREE.Vector2())
  const mean = (radii.x + radii.y) / 2
  const geometry = new THREE.TorusGeometry(1, (height * 0.02) / mean, 10, 48).rotateY(Math.PI / 2).scale(mean * 1.7, radii.x, radii.y)
  const collar = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness: 0.5 }))
  collar.castShadow = true
  collar.position.copy(center).addScaledVector(across, middle.x)
  collar.position.z += middle.y
  collar.rotation.z = tilt
  return collar
}

/** How far a paw reaches ahead of and behind its rest spot, as a share of the dog's height. */
const STRIDE = { walk: 0.26, run: 0.36 }

/** Where each leg is in the cycle: a four-beat walk, and diagonal pairs when running. */
const LEGS = [
  { name: 'frontLeft', front: true, walk: 0.25, run: 0 },
  { name: 'frontRight', front: true, walk: 0.75, run: 0.5 },
  { name: 'hindLeft', front: false, walk: 0, run: 0.5 },
  { name: 'hindRight', front: false, walk: 0.5, run: 0 },
]

/** One breed's model with its bones found, ready to be posed. */
function createRig(breed, gltf, accent) {
  const scene = cloneSkinned(gltf.scene)
  const holder = new THREE.Group()
  holder.add(scene)
  scene.rotation.y = breed.turn

  const find = (name) => {
    const bone = scene.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(name))
    if (!bone) throw new Error(`${breed.label}: bone "${name}" not found`)
    return bone
  }
  const bones = Object.fromEntries(Object.entries(breed.bones).map(([key, name]) => [key, Array.isArray(name) ? name.map(find) : find(name)]))

  const mixer = new THREE.AnimationMixer(scene)
  const action = (name) => name && mixer.clipAction(THREE.AnimationClip.findByName(gltf.animations, name)).play()
  const idle = action(breed.idle)
  const sit = action(breed.sit)
  sit?.setEffectiveWeight(0)
  mixer.setTime(0)

  // Stand on the floor, centered, at the breed's height
  holder.updateMatrixWorld(true) // the box reads the bones' matrices
  const box = new THREE.Box3().setFromObject(scene, true)
  const scale = breed.height / (box.max.y - box.min.y)
  scene.scale.setScalar(scale)
  scene.updateMatrixWorld(true)
  box.setFromObject(scene, true)
  const paws = LEGS.map(({ name }) => positionOf(bones[name][2], new THREE.Vector3()).x)
  scene.position.set(-(paws[0] + paws[2]) / 2, -box.min.y, -(box.min.z + box.max.z) / 2)
  holder.updateMatrixWorld(true)

  // A collar in the dog's own color tells dogs of the same breed apart
  const center = positionOf(bones.neck, new THREE.Vector3()).lerp(positionOf(bones.head, v2), breed.collar.along)
  const collar = createCollar(scene, center, breed.collar, breed.height, accent)
  holder.add(collar)
  holder.updateMatrixWorld(true)
  const collarBone = breed.collar.along > 1 ? bones.head : bones.neck
  collarBone.attach(collar)
  mixer.setTime(Math.random() * 5) // dogs of one breed do not move in step

  // The mixer skips bones whose clip value did not change, so the clip's own pose is restored before each update.
  const posed = [...new Set([bones.body, bones.neck, bones.head, bones.jaw, ...bones.tail, ...LEGS.flatMap(({ name }) => bones[name])])]
  const clipPose = posed.map((bone) => ({ bone, quaternion: bone.quaternion.clone(), position: bone.position.clone() }))

  const forward = new THREE.Vector3(), side = new THREE.Vector3(), pivot = new THREE.Vector3()
  const targets = LEGS.map(() => ({ position: new THREE.Vector3(), turn: new THREE.Quaternion(), flex: 0 }))
  const H = breed.height

  return {
    holder,
    /** `sitting`, `walking` and `running` go from 0 to 1; `cycle` counts strides. */
    pose(dt, { cycle, sitting, walking, running, barking, wagging, clock, phase }) {
      for (const { bone, quaternion, position } of clipPose) {
        bone.quaternion.copy(quaternion)
        bone.position.copy(position)
      }
      if (sit) {
        sit.setEffectiveWeight(sitting)
        idle.setEffectiveWeight(1 - sitting)
      }
      mixer.update(dt)
      for (const entry of clipPose) {
        entry.quaternion.copy(entry.bone.quaternion)
        entry.position.copy(entry.bone.position)
      }
      holder.updateWorldMatrix(true, true)
      forward.set(1, 0, 0).transformDirection(holder.matrixWorld)
      side.crossVectors(forward, UP).normalize() // turning around it by a positive angle lifts the nose
      const squat = sit ? 0 : sitting

      // Where the paws go, measured from where the clip puts them
      LEGS.forEach((leg, i) => {
        const target = targets[i]
        const end = bones[leg.name][2]
        positionOf(end, target.position)
        end.getWorldQuaternion(target.turn)
        const at = (cycle + THREE.MathUtils.lerp(leg.walk, leg.run, running)) % 1
        const stride = H * THREE.MathUtils.lerp(STRIDE.walk, STRIDE.run, running)
        const stance = at < 0.5
        const t = stance ? at * 2 : (at - 0.5) * 2
        const reachForward = stance ? 1 - 2 * t : -Math.cos(Math.PI * t)
        const lift = stance ? 0 : Math.sin(Math.PI * t)
        target.position.addScaledVector(forward, reachForward * stride * walking)
        target.position.y += lift * H * THREE.MathUtils.lerp(0.1, 0.16, running) * walking
        target.flex = -lift * (leg.front ? 1.0 : 0.7) * walking
        if (squat > 0 && !leg.front) {
          // Sitting without a clip: the hocks go down to the floor
          const floor = holder.matrixWorld.elements[13] + H * 0.09
          target.position.y = THREE.MathUtils.lerp(target.position.y, floor, squat)
          target.flex += breed.squat.hock * squat
        }
      })

      // Body: bob and sway while moving, and tilt back around the shoulders to sit
      const body = bones.body
      const bob = Math.sin(cycle * Math.PI * 4) * walking
      if (squat > 0 || walking > 0.001) {
        positionOf(bones.frontLeft[0], pivot).lerp(positionOf(bones.frontRight[0], v1), 0.5)
        const tilt = (breed.squat?.tilt ?? 0) * squat + Math.sin(cycle * Math.PI * 2) * 0.05 * running * walking
        positionOf(body, v1).sub(pivot).applyAxisAngle(side, tilt).add(pivot)
        v1.y += bob * H * THREE.MathUtils.lerp(0.008, 0.02, running) - H * 0.02 * walking
        body.position.copy(body.parent.worldToLocal(v1))
        rotateAbout(body, side, tilt)
      }

      LEGS.forEach((leg, i) => {
        const chain = bones[leg.name], target = targets[i]
        if (squat === 0 && walking < 0.001) return
        if (squat > 0 && !leg.front) {
          // ...and slightly ahead of the hips, which the tilted body moved
          const ahead = positionOf(chain[0], v1).sub(target.position).dot(forward) + H * 0.05
          target.position.addScaledVector(forward, ahead * squat)
        }
        solveLeg(chain, target.position, side)
        // Keep the paw as flat as it was, plus the flex of a lifted paw
        chain[2].getWorldQuaternion(turn)
        rotateInWorld(chain[2], target.turn.multiply(turn.invert()).premultiply(new THREE.Quaternion().setFromAxisAngle(side, target.flex)))
      })

      rotateAbout(bones.neck, side, -0.45 * squat + barking * breed.bark.head * 0.6 - 0.12 * running * walking)
      rotateAbout(bones.head, side, barking * breed.bark.head * 0.4 + bob * 0.02)
      rotateAbout(bones.jaw, side, -barking * breed.bark.jaw)
      const swing = wagging ? Math.sin(clock * 22 + phase) * 0.4 : Math.sin(clock * 5 + phase) * 0.06
      for (const bone of bones.tail) rotateAbout(bone, UP, swing)
      if (squat > 0) rotateAbout(bones.tail[0], side, breed.squat.tail * squat)
    },
  }
}

/** A dog on the floor. `root` is placed and turned by the caller; the model appears once its file has loaded. */
export function createDogModel(id) {
  const root = new THREE.Group()
  const lift = new THREE.Group() // jump height
  root.add(lift)
  const accent = ACCENT_COLORS[id % ACCENT_COLORS.length]
  const state = { cycle: id * 0.3, sitting: 0, walking: 0, running: 0 }
  let rig = null
  let breed = null

  return {
    root,
    lift,
    get height() { return breed.height },
    async setBreed(breedId) {
      breed = breedById.get(breedId)
      const wanted = breed
      const gltf = await loadBreed(breed)
      if (wanted !== breed) return // another breed was picked while this one loaded
      if (rig) lift.remove(rig.holder)
      rig = createRig(breed, gltf, accent)
      lift.add(rig.holder)
    },
    /** `distance` is how far the dog moved this frame, so paws on the floor do not slide. */
    animate(dog, distance, clock, dt) {
      const kind = dog.action?.kind
      const progress = dog.action ? dog.action.elapsed / ACTIONS[kind].duration : 0
      lift.position.y = kind === 'jump' ? Math.sin(Math.PI * Math.min(progress, 1)) * 0.9 : 0
      state.walking += ((dog.moving ? 1 : 0) - state.walking) * ease(12, dt)
      state.running += ((dog.moving && dog.running ? 1 : 0) - state.running) * ease(8, dt)
      state.sitting += ((kind === 'sit' ? 1 : 0) - state.sitting) * ease(7, dt)
      if (state.sitting < 0.001) state.sitting = 0
      // In half a cycle a paw on the floor travels two strides back
      state.cycle += distance / (breed.height * THREE.MathUtils.lerp(STRIDE.walk, STRIDE.run, state.running) * 4)
      rig?.pose(dt, {
        ...state,
        barking: kind === 'bark' ? Math.abs(Math.sin(progress * Math.PI * 2)) : 0,
        wagging: kind === 'wag',
        clock,
        phase: id,
      })
    },
  }
}
