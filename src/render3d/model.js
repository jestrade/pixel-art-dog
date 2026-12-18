import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { look } from './surfaces.js'

// Building blocks for static models. Each call adds a mesh that carries its look in `userData.look`;
// `bakeStatic` later merges everything with the same material into one mesh.

const placeholder = new THREE.MeshBasicMaterial()
let surfaceOffset = 0

/** Surface space for a loose piece: x along its longest side (the wood grain), moved so no two pieces match. */
function addGrainCoordinates(geometry, size) {
  const order = [0, 1, 2].sort((a, b) => size[b] - size[a])
  const position = geometry.attributes.position
  const out = new Float32Array(position.count * 3)
  surfaceOffset = (surfaceOffset + 3.7) % 97
  for (let i = 0; i < position.count; i++) {
    const p = [position.getX(i), position.getY(i), position.getZ(i)]
    out[i * 3] = p[order[0]] + surfaceOffset
    out[i * 3 + 1] = p[order[1]]
    out[i * 3 + 2] = p[order[2]]
  }
  geometry.setAttribute('surfacePos', new THREE.BufferAttribute(out, 3))
}

function addPiece(parent, geometry, size, what) {
  addGrainCoordinates(geometry, size)
  const mesh = new THREE.Mesh(geometry, placeholder)
  mesh.userData.look = typeof what === 'string' ? look('plain', what) : what
  parent.add(mesh)
  return mesh
}

/** Box from its minimum corner (x, y, z) and size, with edges rounded by `radius` (0 for a sharp one). */
export function box(parent, x, y, z, w, h, d, what, radius = 0.035) {
  const r = Math.min(radius, Math.min(w, h, d) * 0.45)
  const geometry = r < 0.012 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, radius > 0.06 ? 4 : 2, r)
  const mesh = addPiece(parent, geometry, [w, h, d], what)
  mesh.position.set(x + w / 2, y + h / 2, z + d / 2)
  return mesh
}

/** Upright cylinder standing on (cx, y, cz). */
export function cyl(parent, cx, y, cz, rTop, rBottom, h, what, segments = 24) {
  const radius = Math.max(rTop, rBottom)
  const mesh = addPiece(parent, new THREE.CylinderGeometry(rTop, rBottom, h, segments), [radius * 2, h, radius * 2], what)
  mesh.position.set(cx, y + h / 2, cz)
  return mesh
}

/** Vessel or lampshade: `profile` is a list of [radius, height] pairs turned around the vertical axis. */
export function lathe(parent, cx, y, cz, profile, what, segments = 28) {
  const geometry = new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), segments)
  const mesh = addPiece(parent, geometry, [1, 1, 1], what)
  mesh.position.set(cx, y, cz)
  return mesh
}

export function sphere(parent, cx, cy, cz, r, what, sx = 1, sy = 1, sz = 1) {
  const mesh = addPiece(parent, new THREE.SphereGeometry(r, 20, 14).scale(sx, sy, sz), [1, 1, 1], what)
  mesh.position.set(cx, cy, cz)
  return mesh
}

/** Piece of the house itself: its surface is laid out in world space, so patterns continue across pieces. */
export function worldPiece(parent, geometry, what, { castShadow = true } = {}) {
  geometry.setAttribute('surfacePos', geometry.attributes.position.clone())
  const mesh = new THREE.Mesh(geometry, placeholder)
  mesh.userData.look = what
  mesh.userData.flat = !castShadow
  parent.add(mesh)
  return mesh
}

/** Merges the meshes under `root` into one mesh per material and adds them to `scene`. Lights are moved over. */
export function bakeStatic(root, scene, library) {
  root.updateMatrixWorld(true)
  const groups = new Map()
  const lights = []
  const color = new THREE.Color()
  root.traverse((object) => {
    if (object.isLight) lights.push(object)
    if (!object.isMesh) return
    const { look: what, flat } = object.userData
    const geometry = (object.geometry.index ? object.geometry.toNonIndexed() : object.geometry).applyMatrix4(object.matrixWorld)
    color.set(what.color)
    const colors = new Float32Array(geometry.attributes.position.count * 3)
    for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i)
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    const key = library.keyOf(what) + Boolean(flat)
    if (!groups.has(key)) groups.set(key, { what, flat, geometries: [] })
    groups.get(key).geometries.push(geometry)
  })
  for (const { what, flat, geometries } of groups.values()) {
    const mesh = new THREE.Mesh(mergeGeometries(geometries), library.get(what))
    mesh.castShadow = !flat
    mesh.receiveShadow = true
    scene.add(mesh)
  }
  for (const light of lights) {
    light.getWorldPosition(light.position)
    scene.add(light)
  }
}
