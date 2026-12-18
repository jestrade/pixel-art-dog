import * as THREE from 'three'
import { box, cyl, lathe, sphere } from './model.js'
import { look } from './surfaces.js'

const wood = (color, params) => look('wood', color, params)
const fabric = (color) => look('fabric', color)
const metal = (color, roughness = 0.3) => look('plain', color, { metalness: 0.9, roughness })
const glossy = (color, roughness = 0.18) => look('plain', color, { roughness })
const glow = (color, emissive, emissiveIntensity) => look('plain', color, { emissive, emissiveIntensity, roughness: 0.6 })

const C = {
  wood: wood('#9c6a3a'), woodLight: wood('#b98a55'), woodDark: wood('#664226'), woodDeep: wood('#432a18'),
  sofa: fabric('#59606e'), sofaLight: fabric('#6d7584'), linen: fabric('#e8e2d6'),
  ceramic: glossy('#eeeeea'), steel: metal('#b9bec4'), brass: metal('#c99a45', 0.25),
  dark: look('plain', '#1d1e22', { roughness: 0.45 }), glass: look('plain', '#86aabc', { metalness: 0.2, roughness: 0.06, emissive: '#6f97ab', emissiveIntensity: 0.25 }),
  screen: look('plain', '#0b1119', { roughness: 0.12, emissive: '#1d4468', emissiveIntensity: 0.5 }),
  shade: glow('#f3e2bd', '#ffbe6b', 0.9), worktop: look('rock', '#4c4a48', { roughness: 0.2 }),
  trim: look('plain', '#e9e5da', { roughness: 0.5 }), terracotta: look('rock', '#a85c3a'), soil: look('soil', '#4a3121'),
}
const RUG = ['#934a40', '#48698a', '#75608f', '#b08a4c', '#4e8069']
const BLANKET = ['#54709c', '#a65a68', '#c29a45', '#5f8f61']
const BOOKS = ['#7d4238', '#43597a', '#9c8350', '#4c6b52', '#65526f', '#c9bfa8', '#3c3a3d']
const PETALS = ['#d8506c', '#e8bd3c', '#e07f36', '#9c6bcb', '#f6f1ea']

const shade = (color, f) => '#' + new THREE.Color(color).multiplyScalar(f).getHexString()

function lamp(g, x, y, z, intensity) {
  const light = new THREE.PointLight('#ffb765', intensity, 6, 2)
  light.position.set(x, y, z)
  g.add(light)
}
function legs(g, w, d, h, what, inset = 0.12, t = 0.12) {
  for (const x of [inset, w - inset - t]) for (const z of [inset, d - inset - t]) box(g, x, 0, z, t, h, t, what)
}
function handle(g, x, y, z, h) {
  box(g, x, y, z + 0.05, 0.05, h, 0.04, C.steel, 0.02)
  for (const dy of [0.05, h - 0.09]) box(g, x, y + dy, z, 0.04, 0.04, 0.07, C.steel, 0)
}
function chair(g, w, d, backSouth) {
  legs(g, w, d, 0.75, C.woodDark, 0.1, 0.09)
  box(g, 0.05, 0.75, 0.05, w - 0.1, 0.09, d - 0.1, C.wood)
  box(g, 0.11, 0.83, 0.11, w - 0.22, 0.08, d - 0.22, C.linen, 0.04)
  const z = backSouth ? d - 0.15 : 0.06
  for (const x of [0.07, w - 0.16]) box(g, x, 0.8, z, 0.09, 0.88, 0.09, C.wood)
  for (const y of [1.05, 1.28, 1.5]) box(g, 0.12, y, z + 0.02, w - 0.24, 0.13, 0.05, C.wood)
}
function bed(g, w, d, seed) {
  legs(g, w, d, 0.25, C.woodDark, 0.05, 0.16)
  box(g, 0, 0.2, 0, w, 0.35, d, C.woodDark)
  box(g, 0.08, 0.5, 0.1, w - 0.16, 0.42, d - 0.15, C.linen, 0.12)
  const blanket = fabric(BLANKET[seed % BLANKET.length])
  box(g, 0.02, 0.48, d * 0.4, w - 0.04, 0.52, d * 0.6 - 0.01, blanket, 0.14)
  box(g, 0.01, 0.82, d * 0.36, w - 0.02, 0.2, 0.42, C.linen, 0.09)
  const pillows = w > 4 ? 2 : 1
  const pw = (w - 0.5 - (pillows - 1) * 0.2) / pillows
  for (let i = 0; i < pillows; i++) box(g, 0.25 + i * (pw + 0.2), 0.86, 0.24, pw, 0.28, 0.72, look('fabric', '#f4f1ea'), 0.13)
  box(g, 0, 0, -0.05, w, 1.7, 0.18, C.wood, 0.07)
  box(g, 0.15, 1.0, 0.1, w - 0.3, 0.55, 0.06, C.woodLight)
}
function counterBase(g, w, d) {
  box(g, 0.02, 0, 0, w - 0.04, 0.16, d - 0.12, C.dark, 0)
  box(g, 0, 0.16, 0, w, 1.34, d, look('plain', '#d6cebd', { roughness: 0.5 }))
  box(g, -0.02, 1.5, -0.02, w + 0.04, 0.11, d + 0.07, C.worktop)
  const doors = Math.max(1, Math.round(w / 1.1))
  const dw = (w - 0.1) / doors
  for (let i = 0; i < doors; i++) {
    box(g, 0.08 + i * dw, 0.24, d - 0.01, dw - 0.06, 1.16, 0.05, look('plain', '#e2dbcb', { roughness: 0.45 }))
    handle(g, 0.08 + i * dw + (i % 2 ? 0.08 : dw - 0.2), 0.85, d + 0.04, 0.4)
  }
}
function flower(g, x, y, z, color, r = 0.09) {
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2
    sphere(g, x + Math.cos(a) * r * 0.75, y, z + Math.sin(a) * r * 0.75, r * 0.6, look('plain', color, { roughness: 0.8 }), 1, 0.4, 1)
  }
  sphere(g, x, y + r * 0.2, z, r * 0.4, look('plain', '#8a5a1c', { roughness: 0.8 }))
}

/** Stepping stones of a garden path, also used to keep grass from growing through them. */
export function pathSlabs(w, d) {
  const slabs = []
  for (let z = 0.2, i = 0; z < d - 0.4; z += 1.1, i++) slabs.push({ x: w / 2 + (i % 2 ? 0.4 : -0.4), z: z + 0.45, r: 0.6 })
  return slabs
}

/**
 * One builder per furniture kind, like the sprite registry in src/render/sprites.ts.
 * Floor and object builders get (group, w, d, seed, plants) with the footprint's min corner at the origin.
 * Wall builders get (group, w, h, seed) and draw a panel in the x/y plane, facing +z.
 * `plants.leaves(x, y, z, radius, color, options)` asks for a cluster of leaves there.
 */
export const BUILDERS = {
  sofa(g, w, d) {
    legs(g, w, d, 0.16, C.woodDark, 0.1, 0.12)
    box(g, 0, 0.14, 0, w, 0.42, d, C.sofa, 0.08)
    const seats = Math.max(1, Math.round((w - 0.9) / 1.6))
    const sw = (w - 0.9) / seats
    for (let i = 0; i < seats; i++) {
      box(g, 0.45 + i * sw, 0.5, 0.5, sw - 0.02, 0.36, d - 0.5, C.sofaLight, 0.12)
      box(g, 0.46 + i * sw, 0.78, 0.32, sw - 0.04, 0.8, 0.36, C.sofaLight, 0.15)
    }
    box(g, 0, 0.2, 0, w, 1.35, 0.42, C.sofa, 0.13)
    for (const x of [0, w - 0.46]) box(g, x, 0.14, 0, 0.46, 0.92, d, C.sofa, 0.14)
    box(g, 0.6, 0.84, 0.68, 0.62, 0.56, 0.22, fabric('#c08d3c'), 0.1).rotation.set(-0.25, 0.2, 0)
    box(g, w - 1.25, 0.84, 0.68, 0.62, 0.56, 0.22, fabric('#8c4b3d'), 0.1).rotation.set(-0.25, -0.2, 0)
  },
  bookshelf(g, w, d, seed) {
    for (const x of [0, w - 0.1]) box(g, x, 0, 0, 0.1, 2.7, d, C.woodDark)
    box(g, 0, 0, 0, w, 2.7, 0.08, C.woodDeep)
    for (let shelf = 0; shelf < 5; shelf++) box(g, 0.05, 0.08 + shelf * 0.63, 0.02, w - 0.1, 0.08, d - 0.03, C.woodDark)
    for (let shelf = 0; shelf < 4; shelf++) {
      let x = 0.14
      let i = seed + shelf * 3
      while (x < w - 0.28) {
        const bw = 0.08 + ((i * 7) % 4) * 0.025
        const bh = 0.36 + ((i * 5) % 4) * 0.045
        box(g, x, 0.16 + shelf * 0.63, 0.15 + ((i * 3) % 3) * 0.03, bw, bh, d - 0.28, look('leather', BOOKS[i % BOOKS.length]), 0.013)
        x += bw + 0.008
        i++
      }
    }
  },
  sideTable(g, w, d) {
    legs(g, w, d, 1.0, C.woodDark, 0.12, 0.08)
    box(g, 0, 1.0, 0, w, 0.08, d, C.wood)
    box(g, 0.14, 0.35, 0.14, w - 0.28, 0.05, d - 0.28, C.wood)
    lathe(g, w / 2, 1.08, d / 2, [[0, 0], [0.12, 0], [0.18, 0.14], [0.09, 0.3], [0.11, 0.38]], glossy('#c79a3a'))
  },
  floorLamp(g, w, d) {
    cyl(g, w / 2, 0, d / 2, 0.26, 0.28, 0.05, C.dark)
    cyl(g, w / 2, 0.05, d / 2, 0.025, 0.025, 2.4, C.brass, 12)
    cyl(g, w / 2, 2.25, d / 2, 0.3, 0.44, 0.5, C.shade, 32)
    lamp(g, w / 2, 2.1, d / 2, 7)
  },
  coffeeTable(g, w, d) {
    legs(g, w, d, 0.58, C.woodDark, 0.18, 0.12)
    box(g, 0, 0.58, 0, w, 0.1, d, C.wood, 0.04)
    box(g, 0.25, 0.2, 0.2, w - 0.5, 0.05, d - 0.4, C.wood)
    box(g, w * 0.3, 0.68, d * 0.35, 0.6, 0.05, 0.42, look('leather', '#9c3a30'), 0.013).rotation.y = 0.2
    box(g, w * 0.31, 0.73, d * 0.37, 0.5, 0.04, 0.36, look('leather', '#36506e'), 0.013).rotation.y = -0.12
    lathe(g, w * 0.7, 0.68, d * 0.5, [[0, 0.01], [0.08, 0.01], [0.11, 0.2], [0.095, 0.2], [0.07, 0.04], [0, 0.04]], C.ceramic)
  },
  tvStand(g, w, d) {
    box(g, 0, 0.1, 0, w, 0.6, d, C.woodDark)
    for (let i = 0; i < 3; i++) box(g, 0.06 + (i * (w - 0.1)) / 3, 0.16, d - 0.01, (w - 0.1) / 3 - 0.04, 0.48, 0.04, C.wood)
    box(g, w / 2 - 0.5, 0.7, d * 0.3, 1.0, 0.04, 0.35, C.dark, 0.015)
    box(g, w / 2 - 0.08, 0.72, d * 0.42, 0.16, 0.2, 0.06, C.dark)
    box(g, 0.3, 0.84, d * 0.42, w - 0.6, 1.45, 0.08, C.dark, 0.025)
    box(g, 0.34, 0.88, d * 0.42 + 0.075, w - 0.68, 1.37, 0.01, C.screen, 0)
  },
  plant(g, w, d, seed, plants) {
    const r = Math.min(w, d) * 0.3
    lathe(g, w / 2, 0, d / 2, [[0, 0], [r * 0.7, 0], [r * 0.95, 0.55], [r * 1.08, 0.56], [r * 1.08, 0.68], [r * 0.92, 0.68], [r * 0.9, 0.6]], C.terracotta)
    cyl(g, w / 2, 0.55, d / 2, r * 0.92, r * 0.92, 0.06, C.soil)
    cyl(g, w / 2, 0.6, d / 2, 0.03, 0.05, 0.9, look('bark', '#6b4a2c'), 8)
    const size = Math.min(w, d)
    plants.leaves(w / 2, 1.25, d / 2, size * 0.42, '#3f7a35', { count: 90, size: 0.3, stretch: 1.25 })
    plants.leaves(w / 2 + 0.1, 1.75, d / 2 - 0.05, size * 0.28, '#5c9444', { count: 45, size: 0.26 })
  },
  rug(g, w, d, seed) {
    const color = RUG[seed % RUG.length]
    const layer = (inset, y, c) => box(g, inset, 0, inset, w - inset * 2, y, d - inset * 2, look('carpet', c), 0)
    layer(0, 0.03, shade(color, 0.55))
    layer(0.14, 0.034, '#d9cdb4')
    layer(0.22, 0.038, color)
    layer(0.5, 0.042, shade(color, 0.72))
    layer(0.56, 0.046, color)
  },
  doormat(g, w, d) {
    box(g, 0, 0, 0, w, 0.04, d, look('carpet', '#7d5f3d'), 0)
    box(g, 0.1, 0, 0.1, w - 0.2, 0.045, d - 0.2, look('carpet', '#94744d'), 0)
  },
  dogBed(g, w, d) {
    const oval = (geometry, y, what) => {
      const mesh = sphere(g, w / 2, y, d / 2, 0.1, what)
      geometry.setAttribute('surfacePos', geometry.attributes.position.clone())
      mesh.geometry = geometry
    }
    oval(new THREE.TorusGeometry(1, 0.2, 14, 48).rotateX(Math.PI / 2).scale(w / 2 - 0.2, 1, d / 2 - 0.2), 0.2, fabric('#93463a'))
    oval(new THREE.SphereGeometry(1, 32, 14).scale(w / 2 - 0.25, 0.08, d / 2 - 0.25), 0.0, fabric('#e2d0b2'))
  },
  boots(g, w, d) {
    for (const x of [0.1, 0.75]) {
      box(g, x, 0, 0.1, 0.42, 0.22, d - 0.2, look('leather', '#34495f'), 0.1)
      box(g, x + 0.02, 0.05, 0.1, 0.38, 0.6, 0.4, look('leather', '#34495f'), 0.1)
      box(g, x - 0.01, 0, 0.08, 0.44, 0.06, d - 0.16, C.dark)
    }
  },
  bed(g, w, d, seed) { bed(g, w, d, seed) },
  singleBed(g, w, d, seed) { bed(g, w, d, seed + 1) },
  wardrobe(g, w, d) {
    box(g, 0.04, 0, 0, w - 0.08, 0.12, d - 0.06, C.woodDeep)
    box(g, 0, 0.1, 0, w, 2.65, d, C.wood)
    box(g, -0.05, 2.72, -0.02, w + 0.1, 0.1, d + 0.1, C.wood)
    for (const x of [0.06, w / 2 + 0.015]) {
      box(g, x, 0.18, d - 0.01, w / 2 - 0.075, 2.5, 0.05, C.woodLight)
      for (const [y, h] of [[0.32, 0.95], [1.42, 1.1]]) box(g, x + 0.14, y, d + 0.02, w / 2 - 0.35, h, 0.04, C.wood)
    }
    for (const x of [w / 2 - 0.16, w / 2 + 0.12]) box(g, x, 1.15, d + 0.05, 0.04, 0.34, 0.05, C.brass, 0.02)
  },
  nightstand(g, w, d) {
    legs(g, w, d, 0.3, C.woodDark, 0.05, 0.1)
    box(g, 0, 0.28, 0, w, 0.7, d, C.wood)
    for (const y of [0.34, 0.66]) {
      box(g, 0.07, y, d - 0.01, w - 0.14, 0.27, 0.04, C.woodLight)
      sphere(g, w / 2, y + 0.135, d + 0.05, 0.035, C.brass)
    }
    lathe(g, w / 2, 0.98, d / 2, [[0, 0], [0.13, 0], [0.15, 0.1], [0.05, 0.26], [0.03, 0.4]], glossy('#5d7482'))
    cyl(g, w / 2, 1.32, d / 2, 0.17, 0.27, 0.3, C.shade, 28)
    lamp(g, w / 2, 1.3, d / 2 + 0.1, 4)
  },
  fridge(g, w, d) {
    const steel = look('plain', '#c9cdd0', { metalness: 0.35, roughness: 0.34 })
    box(g, 0, 0.06, 0, w, 2.94, d - 0.1, look('plain', '#9a9fa3', { metalness: 0.35, roughness: 0.45 }))
    box(g, 0.01, 1.95, d - 0.12, w - 0.02, 1.03, 0.14, steel, 0.05)
    box(g, 0.01, 0.1, d - 0.12, w - 0.02, 1.82, 0.14, steel, 0.05)
    handle(g, w - 0.24, 2.08, d + 0.01, 0.65)
    handle(g, w - 0.24, 0.95, d + 0.01, 0.85)
  },
  counter(g, w, d) {
    counterBase(g, w, d)
    if (w > 1.5) lathe(g, w * 0.3, 1.61, d * 0.45, [[0, 0], [0.13, 0], [0.26, 0.15], [0.24, 0.15], [0.12, 0.03], [0, 0.03]], glossy('#6d8f87'))
  },
  sink(g, w, d) {
    counterBase(g, w, d)
    box(g, w / 2 - 0.7, 1.58, d / 2 - 0.42, 1.4, 0.05, 0.86, C.steel)
    box(g, w / 2 - 0.62, 1.6, d / 2 - 0.34, 1.24, 0.035, 0.7, metal('#5f666b', 0.4), 0)
    cyl(g, w / 2, 1.6, 0.22, 0.04, 0.05, 0.5, C.steel, 14)
    box(g, w / 2 - 0.035, 2.05, 0.2, 0.07, 0.06, 0.42, C.steel, 0.03)
  },
  stove(g, w, d) {
    box(g, 0, 0, 0, w, 1.5, d, metal('#5a5d62', 0.42))
    box(g, -0.02, 1.5, -0.02, w + 0.04, 0.07, d + 0.05, glossy('#101114', 0.1))
    for (const x of [0.28, 0.72]) for (const z of [0.3, 0.7]) {
      const ring = cyl(g, w * x, 1.57, d * z, 0.2, 0.2, 0.025, C.dark, 28)
      cyl(g, ring.position.x, 1.59, ring.position.z, 0.11, 0.11, 0.02, metal('#777c82', 0.5), 24)
    }
    box(g, 0.14, 0.25, d - 0.01, w - 0.28, 0.85, 0.05, glossy('#0c0d10', 0.1))
    box(g, 0.2, 1.12, d + 0.06, w - 0.4, 0.05, 0.05, C.steel, 0.02)
    for (let i = 0; i < 4; i++) cyl(g, (w * (i + 1)) / 5, 1.29, d + 0.02, 0.055, 0.055, 0.08, C.steel, 16).rotation.x = Math.PI / 2
  },
  diningTable(g, w, d, seed, plants) {
    legs(g, w, d, 1.2, C.woodDark, 0.2, 0.17)
    box(g, 0.2, 1.02, 0.2, w - 0.4, 0.16, d - 0.4, C.woodDark)
    box(g, 0, 1.2, 0, w, 0.11, d, C.wood, 0.045)
    lathe(g, w / 2, 1.31, d / 2, [[0, 0], [0.1, 0], [0.15, 0.13], [0.07, 0.28], [0.1, 0.36]], glossy('#dfe5e4'))
    plants.leaves(w / 2, 1.78, d / 2, 0.2, '#4c8040', { count: 22, size: 0.13 })
    for (const [dx, dz, y] of [[0, 0, 1.97], [0.14, 0.06, 1.88], [-0.11, 0.1, 1.9], [0.02, -0.14, 1.9]]) flower(g, w / 2 + dx, y, d / 2 + dz, PETALS[0], 0.08)
    for (const x of [0.22, 0.78]) lathe(g, w * x, 1.31, d * 0.5, [[0, 0.01], [0.14, 0.01], [0.25, 0.05], [0.24, 0.06], [0, 0.03]], C.ceramic)
  },
  chair(g, w, d) { chair(g, w, d, false) },
  chairBack(g, w, d) { chair(g, w, d, true) },
  bathtub(g, w, d) {
    box(g, 0, 0, 0, w, 0.92, d, C.ceramic, 0.16)
    box(g, -0.02, 0.88, -0.02, w + 0.04, 0.1, d + 0.04, C.ceramic, 0.05)
    box(g, 0.16, 0.9, 0.16, w - 0.32, 0.09, d - 0.32, look('plain', '#86b3bd', { roughness: 0.05 }), 0)
    cyl(g, 0.12, 0.95, d / 2, 0.035, 0.035, 0.4, C.steel, 12)
    box(g, 0.1, 1.3, d / 2 - 0.035, 0.35, 0.06, 0.07, C.steel, 0.03)
  },
  toilet(g, w, d) {
    box(g, w / 2 - 0.42, 0.55, 0, 0.84, 0.9, 0.36, C.ceramic, 0.09)
    box(g, w / 2 - 0.45, 1.42, -0.01, 0.9, 0.08, 0.4, C.ceramic)
    lathe(g, w / 2, 0, d * 0.55, [[0, 0], [0.28, 0], [0.24, 0.3], [0.42, 0.66], [0.43, 0.74], [0, 0.74]], C.ceramic)
    cyl(g, w / 2, 0.74, d * 0.55, 0.43, 0.44, 0.07, C.ceramic, 32)
  },
  vanity(g, w, d) {
    box(g, 0, 0.12, 0, w, 1.38, d, C.woodLight)
    for (const x of [0.06, w / 2 + 0.02]) box(g, x, 0.2, d - 0.01, w / 2 - 0.08, 1.2, 0.04, C.wood)
    box(g, -0.03, 1.5, -0.03, w + 0.06, 0.08, d + 0.06, C.ceramic)
    lathe(g, w / 2, 1.58, d * 0.55, [[0, 0.02], [0.2, 0], [0.36, 0.14], [0.33, 0.14], [0.18, 0.04], [0, 0.04]], C.ceramic)
    cyl(g, w / 2, 1.58, 0.16, 0.03, 0.03, 0.32, C.steel, 12)
    box(g, w / 2 - 0.03, 1.87, 0.14, 0.06, 0.05, 0.28, C.steel, 0.02)
    box(g, 0.1, 1.95, -0.05, w - 0.2, 1.0, 0.06, C.wood)
    box(g, 0.17, 2.02, 0.005, w - 0.34, 0.86, 0.012, C.glass, 0)
  },
  desk(g, w, d) {
    box(g, 0, 0, 0, 0.9, 1.3, d, C.woodDark)
    for (const y of [0.1, 0.5, 0.9]) {
      box(g, 0.05, y, d - 0.01, 0.8, 0.35, 0.04, C.wood)
      box(g, 0.33, y + 0.16, d + 0.03, 0.24, 0.035, 0.04, C.brass, 0.015)
    }
    box(g, w - 0.15, 0, 0, 0.12, 1.3, d, C.woodDark)
    box(g, 0, 1.3, 0, w, 0.08, d, C.wood)
    box(g, w / 2 - 0.25, 1.38, 0.12, 0.5, 0.03, 0.3, C.steel)
    box(g, w / 2 - 0.04, 1.4, 0.15, 0.08, 0.25, 0.05, C.steel)
    box(g, w / 2 - 0.62, 1.5, 0.2, 1.24, 0.74, 0.06, C.dark, 0.02)
    box(g, w / 2 - 0.58, 1.54, 0.257, 1.16, 0.66, 0.008, C.screen, 0)
    box(g, w / 2 - 0.5, 1.38, d - 0.6, 0.95, 0.035, 0.32, look('plain', '#c9ccd1', { roughness: 0.5 }), 0.015)
    box(g, w / 2 + 0.58, 1.38, d - 0.52, 0.12, 0.04, 0.18, C.dark, 0.02)
  },
  tree(g, w, d, seed, plants) {
    const trunk = look('bark', '#6f5136')
    cyl(g, w / 2, 0, d / 2, 0.2, 0.36, 2.4, trunk, 14)
    for (const [a, tilt] of [[0.4, 0.7], [2.5, 0.8], [4.4, 0.65]]) {
      const branch = cyl(g, w / 2 + Math.cos(a) * 0.45, 1.8, d / 2 + Math.sin(a) * 0.45, 0.06, 0.13, 1.3, trunk, 8)
      branch.rotation.set(Math.sin(a) * tilt, 0, -Math.cos(a) * tilt)
    }
    const bright = seed % 2 ? '#6c9c45' : '#578b3c'
    plants.leaves(w / 2, 3.3, d / 2 - 0.3, w * 0.46, '#3e7432', { count: 700, size: 0.3, stretch: 0.85 })
    plants.leaves(w / 2 - 0.8, 2.8, d / 2 + 0.2, w * 0.32, '#4a813a', { count: 360, size: 0.28 })
    plants.leaves(w / 2 + 0.8, 3.0, d / 2 + 0.3, w * 0.32, bright, { count: 360, size: 0.28 })
  },
  bush(g, w, d, seed, plants) {
    const r = Math.min(w, d) * 0.5
    const clumps = Math.max(1, Math.round(Math.max(w, d) / r / 1.3))
    for (let i = 0; i < clumps; i++) {
      const t = clumps === 1 ? 0.5 : (r * 0.9 + (i * (Math.max(w, d) - r * 1.8)) / (clumps - 1)) / Math.max(w, d)
      plants.leaves(w > d ? w * t : w / 2, r * 0.75, w > d ? d / 2 : d * t, r, i % 2 ? '#4c8439' : '#3f7633', { count: 230, size: 0.17 })
    }
  },
  flowerBed(g, w, d, seed, plants) {
    for (const z of [0, d - 0.1]) box(g, 0, 0, z, w, 0.3, 0.1, C.woodDark)
    for (const x of [0, w - 0.1]) box(g, x, 0, 0, 0.1, 0.3, d, C.woodDark)
    box(g, 0.08, 0, 0.08, w - 0.16, 0.25, d - 0.16, C.soil, 0)
    let i = seed
    for (let x = 0.35; x < w - 0.2; x += 0.42) {
      for (let z = 0.35; z < d - 0.2; z += 0.42) {
        const jx = ((i * 37) % 17) / 90, jz = ((i * 53) % 19) / 100, y = 0.58 + ((i * 29) % 11) / 45
        cyl(g, x + jx, 0.22, z + jz, 0.012, 0.016, y - 0.22, look('plain', '#477a34', { roughness: 0.8 }), 5)
        plants.leaves(x + jx, 0.38, z + jz, 0.13, '#4b8238', { count: 9, size: 0.15 })
        flower(g, x + jx, y, z + jz, PETALS[i++ % PETALS.length])
      }
    }
  },
  gardenBench(g, w, d) {
    for (const x of [0.15, w - 0.3]) {
      for (const z of [0.1, d - 0.2]) box(g, x, 0, z, 0.1, 0.7, 0.1, C.dark)
      box(g, x, 0.62, 0.05, 0.1, 0.07, d - 0.1, C.dark)
      box(g, x, 0.65, 0.02, 0.1, 0.9, 0.08, C.dark)
    }
    const slats = Math.floor(d / 0.2)
    for (let i = 0; i < slats; i++) box(g, 0, 0.7, 0.04 + i * 0.2, w, 0.07, 0.16, C.woodLight)
    for (const y of [0.95, 1.17, 1.39]) box(g, 0, y, 0.06, w, 0.16, 0.07, C.woodLight)
  },
  doghouse(g, w, d) {
    for (let i = 0; i < 8; i++) box(g, 0, i * 0.2, 0, w, 0.21, d, wood('#9c4a38'), 0.025)
    box(g, w / 2 - 0.5, 0, d - 0.01, 1.0, 1.08, 0.03, C.trim)
    box(g, w / 2 - 0.42, 0, d, 0.84, 1.0, 0.04, look('plain', '#120d0a', { roughness: 1 }), 0)
    // Gable: a triangular prism that closes the space under the two roof sides
    const gable = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, 0.95)])
    const prism = new THREE.ExtrudeGeometry(gable, { depth: d - 0.04, bevelEnabled: false })
    prism.setAttribute('surfacePos', prism.attributes.position.clone())
    const mesh = box(g, 0, 0, 0, 1, 1, 1, wood('#9c4a38'), 0)
    mesh.geometry = prism
    mesh.position.set(w / 2, 1.6, 0.02)
    const slope = Math.atan2(0.95, w / 2), length = Math.hypot(0.95, w / 2) + 0.2
    for (const side of [-1, 1]) {
      const roof = box(g, 0, 0, 0, length, 0.09, d + 0.3, wood('#4a3527'))
      roof.position.set(w / 2 + side * (w / 4 + 0.07), 2.06, d / 2)
      roof.rotation.z = -side * slope
    }
    box(g, w / 2 - 0.35, 1.2, d + 0.01, 0.7, 0.2, 0.03, C.brass)
  },
  patioSet(g, w, d) {
    lathe(g, w / 2, 0, d / 2, [[0, 0], [0.36, 0], [0.34, 0.05], [0.06, 0.12], [0.05, 1.1]], C.dark)
    cyl(g, w / 2, 1.1, d / 2, 0.9, 0.9, 0.06, C.trim, 40)
    cyl(g, w / 2, 1.16, d / 2, 0.03, 0.03, 2.0, C.woodLight, 10)
    for (let i = 0; i < 8; i++) {
      const start = (i / 8) * Math.PI * 2
      const panel = cyl(g, 0, 0, 0, 1, 1, 1, fabric(i % 2 ? '#efe6d4' : '#bf5f48'))
      const geometry = new THREE.ConeGeometry(1.8, 0.65, 4, 1, true, start, Math.PI / 4)
      geometry.setAttribute('surfacePos', geometry.attributes.position.clone())
      panel.geometry = geometry
      panel.position.set(w / 2, 2.85, d / 2)
    }
    sphere(g, w / 2, 3.2, d / 2, 0.05, C.woodLight)
    for (const dx of [-1.4, 1.4]) {
      const seat = new THREE.Group()
      seat.position.set(w / 2 + dx - 0.4, 0, d / 2 - 0.4)
      chair(seat, 0.8, 0.8, dx > 0)
      g.add(seat)
    }
  },
  grill(g, w, d) {
    for (const [dx, dz] of [[-0.35, 0.2], [0.35, 0.2], [0, -0.35]]) cyl(g, w / 2 + dx, 0, d / 2 + dz, 0.03, 0.03, 1.15, C.steel, 10)
    sphere(g, w / 2, 1.42, d / 2, 0.58, glossy('#17181b', 0.22), 1, 0.85, 1)
    cyl(g, w / 2, 1.4, d / 2, 0.605, 0.605, 0.04, C.steel, 40)
    box(g, w / 2 - 0.16, 1.93, d / 2 - 0.03, 0.32, 0.05, 0.06, C.woodDark, 0.02)
  },
  lounger(g, w, d) {
    legs(g, w, d, 0.36, C.woodDark, 0.08, 0.09)
    box(g, 0, 0.34, 0, w, 0.07, d, C.woodLight)
    box(g, 0.05, 0.41, d * 0.4, w - 0.1, 0.15, d * 0.6 - 0.04, fabric('#5d9a90'), 0.07)
    const back = box(g, 0.05, 0.41, 0, w - 0.1, 0.15, d * 0.46, fabric('#5d9a90'), 0.07)
    back.rotation.x = 0.6
    back.position.y += 0.3
  },
  stonePath(g, w, d) {
    pathSlabs(w, d).forEach(({ x, z }, i) => {
      const slab = cyl(g, x, 0, z, 0.47, 0.5, 0.07, look('rock', i % 2 ? '#a39d91' : '#938d82'), 9)
      slab.scale.x = 1.3
      slab.rotation.y = i * 0.9
    })
  },

  window(g, w, h) {
    box(g, 0.06, 0.06, 0, w - 0.12, h - 0.12, 0.05, C.glass, 0)
    for (const x of [0, w / 2 - 0.04, w - 0.09]) box(g, x, 0, 0, 0.09, h, 0.1, C.trim)
    for (const y of [0, h - 0.09]) box(g, 0, y, 0, w, 0.09, 0.1, C.trim)
    box(g, -0.08, -0.06, 0, w + 0.16, 0.07, 0.22, C.trim)
  },
  frame(g, w, h, seed) {
    const color = RUG[(seed + 2) % RUG.length]
    box(g, 0, 0, 0, w, h, 0.06, C.woodDeep)
    box(g, 0.06, 0.06, 0.05, w - 0.12, h - 0.12, 0.02, look('plain', '#e8e2d3', { roughness: 0.9 }), 0)
    // A small landscape: sky, hills and a sun
    box(g, 0.13, 0.13, 0.06, w - 0.26, h - 0.26, 0.02, look('plain', shade(color, 1.5), { roughness: 0.8 }), 0)
    box(g, 0.13, 0.13, 0.065, w - 0.26, (h - 0.26) * 0.42, 0.02, look('plain', shade(color, 0.6), { roughness: 0.8 }), 0)
    sphere(g, w * 0.64, h * 0.62, 0.08, Math.min(w, h) * 0.09, look('plain', '#f0d79a', { roughness: 0.8 }), 1, 1, 0.1)
  },
  frontDoor(g, w, h) {
    box(g, 0, 0, 0, w, h, 0.1, C.trim)
    box(g, 0.12, 0, 0.05, w - 0.24, h - 0.12, 0.08, wood('#7a4527'))
    for (const x of [0.24, w / 2 + 0.05]) box(g, x, 0.15, 0.1, w / 2 - 0.29, h * 0.4, 0.05, wood('#8a5130'))
    box(g, 0.26, h * 0.58, 0.1, w - 0.52, h * 0.28, 0.05, C.glass)
    sphere(g, w - 0.24, h * 0.48, 0.19, 0.06, C.brass)
  },
  coatHook(g, w, h) {
    box(g, 0, h - 0.12, 0, w, 0.1, 0.06, C.woodDark)
    box(g, 0.1, h * 0.2, 0.05, w * 0.38, h * 0.7, 0.16, fabric('#99473a'), 0.08)
    box(g, w * 0.52, h * 0.3, 0.05, w * 0.38, h * 0.6, 0.16, fabric('#35506c'), 0.08)
  },
}
