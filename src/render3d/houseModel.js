import * as THREE from 'three'
import { overlaps, roomFloor, walkableAreas } from '../game/collision.ts'
import { BUILDERS, pathSlabs } from './furniture.js'
import { bakeStatic, box, cyl, worldPiece } from './model.js'
import { createMaterialLibrary, look } from './surfaces.js'
import { createVegetation } from './vegetation.js'

// World pixels become scene units: one tile (16 px) is one unit. The 2D x axis is the 3D x axis,
// the 2D y axis (down the screen) is the 3D z axis (toward the default camera).
const TILE = 16
export const u = (px) => px / TILE

const WALL_H = 2
const HEDGE_H = 0.9
const MEADOW_SIZE = 900

const FLOORS = {
  wood: look('planks', '#a87444'),
  tile: look('tile', '#d3c4a6'),
  bathTile: look('bathTile', '#bfd0d4'),
  carpet: look('carpet', '#979a9f'),
  stone: look('stone', '#a59c8c'),
  grass: look('lawn', '#36501f'),
}
const CAP = '#b9b1a2'
const WALLS = {
  green: { face: look('plaster', '#7d9980'), h: WALL_H },
  blue: { face: look('plaster', '#8ba0b2'), h: WALL_H },
  cream: { face: look('plaster', '#ddd0b2'), h: WALL_H },
  teal: { face: look('plaster', '#82aba8'), h: WALL_H },
  rose: { face: look('plaster', '#c3a0a4'), h: WALL_H },
  partition: { face: look('plaster', '#d3cbbb'), h: WALL_H },
  brick: { face: look('brick', '#9a5640'), h: WALL_H },
  fence: { face: look('lawn', '#1d3212'), h: HEDGE_H },
}

const hashId = (id) => [...id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7)
const inside = (r, px, py) => px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h

function addFloor(root, rect, what, y = 0) {
  const w = u(rect.w), d = u(rect.h)
  worldPiece(root, new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(u(rect.x) + w / 2, y, u(rect.y) + d / 2), what, { castShadow: false })
}

function addWall(root, vegetation, style, x, z, w, d) {
  const { face, h } = WALLS[style]
  worldPiece(root, new THREE.BoxGeometry(w, h, d).translate(x + w / 2, h / 2, z + d / 2), face)
  if (style === 'fence') vegetation.hedge(x, 0, z, w, h, d, '#44762f')
  else worldPiece(root, new THREE.BoxGeometry(w, 0.02, d).translate(x + w / 2, h + 0.01, z + d / 2), look('cap', CAP))
}

/** Every cell that is neither floor nor doorway becomes wall. Equal neighbours are merged into boxes. */
function addWalls(root, house, vegetation) {
  const CELL = 8
  const cols = house.width / CELL, rows = house.height / CELL
  const walkable = walkableAreas(house)
  const styleAt = (c, r) => {
    const px = c * CELL + CELL / 2, py = r * CELL + CELL / 2
    if (walkable.some((area) => inside(area, px, py))) return null
    return house.rooms.find((room) => inside(room.bounds, px, py))?.wallStyle ?? 'partition'
  }
  // Greedy merge: runs of equal cells along each row, stacked while the next row has the same run.
  let open = new Map()
  for (let r = 0; r <= rows; r++) {
    const next = new Map()
    for (let c = 0; r < rows && c < cols; ) {
      const style = styleAt(c, r)
      let end = c + 1
      while (style && end < cols && styleAt(end, r) === style) end++
      if (style) {
        const key = `${c}:${end}:${style}`
        next.set(key, open.get(key) ?? { c, end, r, style })
      }
      c = end
    }
    for (const [key, run] of open) {
      if (!next.has(key)) addWall(root, vegetation, run.style, u(run.c * CELL), u(run.r * CELL), u((run.end - run.c) * CELL), u((r - run.r) * CELL))
    }
    open = next
  }
  // Thin outer walls on the house's sides, and a hedge around the garden.
  const W = u(house.width), D = u(house.height)
  const garden = house.rooms.find((room) => room.id === 'garden')
  const bottom = garden ? u(garden.bounds.y) : D
  addWall(root, vegetation, 'partition', -0.25, 0, 0.25, bottom)
  addWall(root, vegetation, 'partition', W, 0, 0.25, bottom)
  addWall(root, vegetation, 'partition', -0.25, -0.25, W + 0.5, 0.25)
  addWall(root, vegetation, 'fence', -0.35, bottom, 0.35, D - bottom + 0.35)
  addWall(root, vegetation, 'fence', W, bottom, 0.35, D - bottom + 0.35)
  addWall(root, vegetation, 'fence', -0.35, D, W + 0.7, 0.35)
}

function addFurniture(root, house, vegetation) {
  for (const item of house.furniture) {
    const build = BUILDERS[item.kind]
    if (!build) continue
    const g = new THREE.Group()
    const seed = hashId(item.id)
    if (item.layer === 'wall') {
      // On the front face of the back wall: the 2D wall band's height maps to the 3D wall's height.
      const room = house.rooms.find((r) => inside(r.bounds, item.sprite.x + item.sprite.w / 2, item.sprite.y + item.sprite.h / 2))
      if (!room) continue
      const face = roomFloor(room).y
      const elevation = (py) => ((face - py) / room.wallHeight) * WALL_H
      const bottom = Math.max(0, elevation(item.sprite.y + item.sprite.h))
      build(g, u(item.sprite.w), elevation(item.sprite.y) - bottom, seed)
      g.position.set(u(item.sprite.x), bottom, u(face) + 0.005)
    } else {
      const base = item.footprint ?? item.sprite
      g.position.set(u(item.sprite.x), 0, u(base.y))
      const plants = {
        leaves: (x, y, z, ...rest) => vegetation.leafCluster(new THREE.Vector3(x, y, z).add(g.position), ...rest),
      }
      build(g, u(item.sprite.w), u(base.h), seed, plants)
    }
    root.add(g)
  }
}

/** Areas of the garden where no grass grows: solid furniture and the stones of the path. */
function grassBlockers(house) {
  const solids = house.furniture.filter((item) => item.footprint && item.kind !== 'tree' && item.kind !== 'bush').map((item) => item.footprint)
  const slabs = house.furniture.filter((item) => item.kind === 'stonePath').flatMap((item) =>
    pathSlabs(u(item.sprite.w), u(item.sprite.h)).map((s) => ({ ...s, x: s.x + u(item.sprite.x), z: s.z + u(item.sprite.y) })))
  return (x, z) => solids.some((r) => inside(r, x * TILE, z * TILE)) || slabs.some((s) => Math.hypot(x - s.x, z - s.z) < s.r)
}

/** Rolling meadow with trees and rocks around the lot. It stays flat near the house. */
function addSurroundings(root, house, vegetation) {
  const W = u(house.width), D = u(house.height)
  const outside = (x, z) => Math.hypot(Math.max(-x, 0, x - W), Math.max(-z, 0, z - D))
  const heightAt = (x, z) => {
    const rise = THREE.MathUtils.smoothstep(outside(x, z), 14, 90)
    return rise * (3 + 3 * Math.sin(x * 0.045 + 1) * Math.cos(z * 0.038) + 1.5 * Math.sin(x * 0.11 + z * 0.07)) - 0.04
  }
  const meadow = new THREE.PlaneGeometry(MEADOW_SIZE, MEADOW_SIZE, 180, 180).rotateX(-Math.PI / 2).translate(W / 2, 0, D / 2)
  const position = meadow.attributes.position
  for (let i = 0; i < position.count; i++) position.setY(i, heightAt(position.getX(i), position.getZ(i)))
  meadow.computeVertexNormals()
  worldPiece(root, meadow, look('lawn', '#5f7a36'), { castShadow: false })

  const onLot = (x, z) => x > -0.3 && x < W + 0.3 && z > -0.3 && z < D + 0.3
  // Grass thins out with distance, so it ends without a visible border
  const bare = (x, z) => onLot(x, z) || Math.abs(Math.sin(x * 127.1 + z * 311.7) * 43758.5) % 1 < outside(x, z) / 15
  vegetation.lawn(-15, -15, W + 30, D + 30, 34, 0.2, bare, heightAt)

  // Trees stay to the north and the sides: the default camera looks from the south-west.
  const trees = [[-9, -6], [-15, 6], [4, -9], [14, -13], [25, -8], [38, -10], [42, 2], [46, 14], [41, 25], [48, 33], [-19, 19], [-23, -9], [32, -20], [-6, -19], [56, -4], [58, 22]]
  trees.forEach(([x, z], i) => {
    const g = new THREE.Group()
    g.position.set(x, heightAt(x, z), z)
    const tall = 1 + ((i * 7) % 5) * 0.12
    cyl(g, 0, -0.2, 0, 0.18, 0.42, 3.4 * tall, look('bark', '#66492f'), 10)
    root.add(g)
    const color = ['#3d6f30', '#4f7f36', '#628c3d'][i % 3]
    for (const [dx, y, dz, r] of [[0, 4.1, 0, 1.9], [-1.1, 3.2, 0.5, 1.3], [1.1, 3.4, -0.3, 1.4]]) {
      vegetation.leafCluster(new THREE.Vector3(x + dx, g.position.y + y * tall, z + dz), r * tall, color, { count: 330, size: 0.55 })
    }
  })
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4, r = 5 + ((i * 13) % 11)
    const x = W / 2 + Math.cos(a) * (W / 2 + r), z = D / 2 + Math.sin(a) * (D / 2 + r)
    if (onLot(x, z)) continue
    const size = 0.35 + ((i * 5) % 4) * 0.18
    const rock = box(root, x, heightAt(x, z) - 0.1, z, size * 1.4, size * 0.8, size, look('rock', '#8b867c'), 0.3)
    rock.rotation.set(0.1 * i, i, 0.07 * i)
  }
}

/** Builds the whole lot from the house data and adds it to `scene`. Returns the moving vegetation. */
export function createHouseModel({ scene, house, quality }) {
  const root = new THREE.Group()
  const vegetation = createVegetation(quality)

  for (const room of house.rooms) addFloor(root, roomFloor(room), FLOORS[room.floorStyle])
  for (const doorway of house.doorways) {
    const outdoors = house.rooms.some((room) => room.floorStyle === 'grass' && overlaps(room.bounds, doorway))
    addFloor(root, doorway, outdoors ? FLOORS.stone : FLOORS.wood, 0.002)
  }
  addWalls(root, house, vegetation)
  addFurniture(root, house, vegetation)

  const isBlocked = grassBlockers(house)
  for (const room of house.rooms.filter((r) => r.floorStyle === 'grass')) {
    const floor = roomFloor(room)
    vegetation.lawn(u(floor.x), u(floor.y), u(floor.w), u(floor.h), 260, 0.15, isBlocked)
  }
  addSurroundings(root, house, vegetation)

  bakeStatic(root, scene, createMaterialLibrary())
  vegetation.addTo(scene)
  return vegetation
}
