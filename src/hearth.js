import * as T from 'three'
import { homeArt } from './hearthArt.js'
import { pbrSet, colorTex } from './valley/pbr.js'

// Batch each finish into a single indexed mesh. Reusing the primitive buffers
// avoids allocating a scene node or a geometry per book, tile or fir needle.
function workshop(scene, maps) {
  const oakPbr = pbrSet('timber')
  const stonePbr = pbrSet('plaster')
  const rugPbr = pbrSet('rug', false)
  const finishes = {
    oak: new T.MeshStandardMaterial({
      map: oakPbr.map,
      normalMap: oakPbr.normalMap,
      roughnessMap: oakPbr.roughnessMap,
      normalScale: new T.Vector2(0.9, 0.9),
      roughness: 0.74,
    }),
    stone: new T.MeshStandardMaterial({
      map: stonePbr.map,
      normalMap: stonePbr.normalMap,
      roughnessMap: stonePbr.roughnessMap,
      normalScale: new T.Vector2(0.85, 0.85),
      roughness: 0.88,
    }),
    paint: new T.MeshStandardMaterial({ roughness: 0.72, metalness: 0.06 }),
    brass: new T.MeshStandardMaterial({ roughness: 0.26, metalness: 0.78 }),
    rug: new T.MeshStandardMaterial({
      map: rugPbr.map,
      normalMap: rugPbr.normalMap,
      roughnessMap: rugPbr.roughnessMap,
      normalScale: new T.Vector2(0.8, 0.8),
      roughness: 0.92,
    }),
    crest: new T.MeshStandardMaterial({ map: colorTex('hearth_tapestry', false), roughness: 0.88 }),
    bright: new T.MeshBasicMaterial(),
    window: new T.MeshBasicMaterial({ map: colorTex('hearth_window', false) }),
    icon: new T.MeshStandardMaterial({ map: colorTex('hearth_art', false), roughness: 0.48, metalness: 0.08 }),
    shadow: new T.MeshBasicMaterial({ map: maps.shadow, transparent: true, depthWrite: false }),
  }
  const batches = {}
  for (const [name, mat] of Object.entries(finishes)) {
    mat.vertexColors = true
    batches[name] = { p: [], n: [], uv: [], rgb: [], idx: [], mat }
  }
  const cube = new T.BoxGeometry(),
    ball = new T.SphereGeometry(1, 10, 7)
  const plane = new T.PlaneGeometry(),
    gem = new T.IcosahedronGeometry()
  const tapers = new Map(),
    tmp = new T.Vector3(),
    tint = new T.Color(),
    up = new T.Vector3(0, 1, 0)
  const matrix = new T.Matrix4(),
    normal = new T.Matrix3(),
    quat = new T.Quaternion(),
    rot = new T.Euler()
  let basis = new T.Matrix4()
  function frame(x, y, z, yaw, build) {
    const from = basis
    basis = new T.Matrix4().makeRotationY(yaw).setPosition(x, y, z).premultiply(from)
    build()
    basis = from
  }
  function part(geometry, material, color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    const b = batches[material]
    if (rx?.isQuaternion) quat.copy(rx)
    else quat.setFromEuler(rot.set(rx, ry, rz, 'YXZ'))
    matrix
      .makeRotationFromQuaternion(quat)
      .scale(tmp.set(w, h, d))
      .setPosition(x, y, z)
      .premultiply(basis)
    normal.getNormalMatrix(matrix)
    tint.set(color)
    const { position, normal: n, uv } = geometry.attributes,
      off = b.p.length / 3
    for (let i = 0; i < position.count; i++) {
      tmp.fromBufferAttribute(position, i).applyMatrix4(matrix)
      b.p.push(tmp.x, tmp.y, tmp.z)
      tmp.fromBufferAttribute(n, i).applyNormalMatrix(normal)
      b.n.push(tmp.x, tmp.y, tmp.z)
      b.uv.push(uv.getX(i), uv.getY(i))
      b.rgb.push(tint.r, tint.g, tint.b)
    }
    const ids = geometry.index?.array
    if (ids) for (let i = 0; i < ids.length; i++) b.idx.push(off + ids[i])
    else for (let i = 0; i < position.count; i++) b.idx.push(off + i)
  }
  function taper(a, b, n = 10) {
    const k = a + '/' + b + '/' + n
    if (!tapers.has(k)) tapers.set(k, new T.CylinderGeometry(a, b, 1, n))
    return tapers.get(k)
  }
  function box(x, y, z, w, h, d, c, m = 'oak', rx = 0, ry = 0, rz = 0) {
    part(cube, m, c, x, y, z, w, h, d, rx, ry, rz)
  }
  function oval(x, y, z, w, h, d, c, m = 'paint', rz = 0) {
    part(ball, m, c, x, y, z, w, h, d, 0, 0, rz)
  }
  function cylinder(x, y, z, top, bottom, h, c, m = 'paint', n = 12) {
    part(taper(top / bottom, 1, n), m, c, x, y, z, bottom, h, bottom)
  }
  const dir = new T.Vector3(),
    axis = new T.Quaternion()
  function rod(x, y, z, u, v, k, r, c, m = 'paint', tip = 1, n = 7) {
    dir.set(u - x, v - y, k - z)
    const len = dir.length()
    axis.setFromUnitVectors(up, dir.normalize())
    part(taper(tip, 1, n), m, c, (x + u) * 0.5, (y + v) * 0.5, (z + k) * 0.5, r, len, r, axis)
  }
  function leaf(x, y, z, u, v, k, r, c) {
    dir.set(u - x, v - y, k - z)
    const len = dir.length()
    axis.setFromUnitVectors(up, dir.normalize())
    part(gem, 'paint', c, (x + u) * 0.5, (y + v) * 0.5, (z + k) * 0.5, r, len * 0.65, r * 0.67, axis)
  }
  function card(x, y, z, w, h, m, rx = 0, ry = 0, color = 0xffffff) {
    part(plane, m, color, x, y, z, w, h, 1, rx, ry)
  }
  function shade(x, z, w, d, y = 0.015) {
    card(x, y, z, w, d, 'shadow', -Math.PI / 2)
  }
  function absolute(x, y, z) {
    return new T.Vector3(x, y, z).applyMatrix4(basis)
  }
  function finish() {
    for (const [name, { p, n, uv, rgb, idx, mat }] of Object.entries(batches)) {
      if (!p.length) continue
      const g = new T.BufferGeometry()
      for (const [id, values, size] of [
        ['position', p, 3],
        ['normal', n, 3],
        ['uv', uv, 2],
        ['color', rgb, 3],
      ])
        g.setAttribute(id, new T.Float32BufferAttribute(values, size))
      g.setIndex(idx)
      const mesh = new T.Mesh(g, mat)
      mesh.name = 'Hearth • ' + name
      mesh.layers.enable(3)
      mesh.receiveShadow = true
      mesh.castShadow = !['bright', 'window', 'shadow', 'rug'].includes(name)
      scene.add(mesh)
      delete batches[name]
    }
  }
  return { box, oval, cylinder, rod, leaf, card, shade, frame, absolute, finish }
}

const PI = Math.PI,
  HALF = PI / 2
const iron = 0x32313a,
  brass = 0xe0a44c,
  gold = 0xffd692,
  bone = 0xffe6be
const oak = 0x956956,
  dark = 0x654643,
  warm = 0xd6a783,
  red = 0x832539,
  jade = 0x215757
const spots = {
  spawn: [-0.75, 2.1],
  mentor: [-3.72, -2.36],
  armory: [-5.3, 4.7],
  kitchen: [6, -0.54],
  bed: [4.83, -4.91],
  exit: [-0.55, 5.63],
}
const landing = 1.2,
  steps = 8,
  depth = 0.31,
  foot = -0.42,
  edge = foot - steps * depth
const solids = [
  [-5.64, 1.35, -6.5, -5.54],
  [-3.79, -0.23, -5.54, -5.16],
  [-7.85, -5.34, -5.98, -3.69], // Hearth & tree
  [-7.93, -6.85, -2.16, -1.34],
  [-7.93, -6.85, 2.16, 3.04],
  [-7.19, -3.02, 5.28, 6.53],
  [-7.97, -7.07, 4.4, 6.51], // Armory
  [3.89, 7.99, edge - 0.09, edge + 0.07],
  [2.35, 4.07, -6.5, -5.73],
  [1.32, 1.61, -6.5, foot + 0.03],
  [0.14, 1.58, edge - 0.23, edge + 0.23],
  [3.9, 4.38, edge - 0.12, 2.35],
  [4.32, 5.13, -2.68, 0.78],
  [4.42, 8, -2.65, -1.76],
  [7.04, 8, -2.22, 3.83],
  [5.67, 8, -5.91, -3.59],
  [2.93, 6.9, 5.57, 6.51],
  [-2.74, -1.87, 5.67, 6.5],
  [0.55, 1.11, -2.69, -1.86],
  [-8, -7.21, -2.94, 3.98],
]
function blocked(x, z, r = 0.4) {
  if (Math.abs(x) > 7.91 - r || Math.abs(z) > 6.4 - r) return true
  for (let i = 0; i < solids.length; i++) {
    const [x0, x1, z0, z1] = solids[i]
    if (x > x0 - r && x < x1 + r && z > z0 - r && z < z1 + r) return true
  }
  return false
}
function heightAt(x, z) {
  if (x <= 1.46 || z >= foot) return 0
  if (z <= edge) return landing
  return x < 4.2 ? Math.ceil((foot - z) / depth) * (landing / steps) : 0
}

export function makeHome() {
  const scene = new T.Scene()
  scene.name = 'The Hearth'
  scene.background = new T.Color(0x231e21)
  scene.fog = new T.FogExp2(0x402631, 0.026)
  let seed = 413
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const pick = (a) => a[Math.floor(rand() * a.length)]
  const maps = homeArt(rand)
  const { box, oval, cylinder, rod, leaf, card, shade, frame, absolute, finish } = workshop(scene, maps)
  const stone = () => pick([0x96847c, 0x897972, 0xb7a58d, 0xc7ad96, 0xab9e91])

  const lights = []
  function halo(x, y, z, size, color = 0xffb444) {
    lights.push({ pos: absolute(x, y, z), size, color })
  }
  function candle(x, y, z, h = 0.24) {
    cylinder(x, y + 0.017, z, 0.09, 0.075, 0.034, brass, 'brass')
    cylinder(x, y + h / 2, z, 0.05, 0.058, h, bone)
    oval(x, y + h + 0.063, z, 0.034, 0.084, 0.034, 0xffedb5, 'bright')
    halo(x, y + h + 0.083, z, 0.85)
  }
  function planter(x, y, z, s = 1) {
    cylinder(x, y + 0.26 * s, z, 0.34 * s, 0.23 * s, 0.52 * s, 0x90412b)
    cylinder(x, y + 0.48 * s, z, 0.38 * s, 0.38 * s, 0.082 * s, brass, 'brass')
    cylinder(x, y + 0.53 * s, z, 0.32 * s, 0.32 * s, 0.02 * s, 0x38211b)
    for (let i = 0; i < 26; i++) {
      const a = i * 2.39,
        r = (0.32 + rand() * 0.36) * s,
        h = (0.26 + rand() * 0.8) * s
      const u = x + Math.sin(a) * r,
        v = y + 0.49 * s + h,
        k = z + Math.cos(a) * r
      rod(x, y + 0.5 * s, z, u, v, k, 0.013 * s, 0x424927, 'paint', 0.45, 4)
      leaf(
        x + (u - x) * 0.43,
        v - h * 0.48,
        z + (k - z) * 0.43,
        u,
        v,
        k,
        0.15 * s,
        pick([0x455b2e, 0x558851, 0x718743, 0x39532f])
      )
    }
    shade(x, z, s * 1.72, s * 1.6, y + 0.031)
  }
  function bottle(x, y, z, s = 1) {
    const c = pick([jade, 0x297266, 0x70426d, 0x7f3b2c, 0xd78f32, 0x536889])
    const r = (0.075 + rand() * 0.067) * s,
      h = (0.12 + rand() * 0.24) * s
    cylinder(x, y + h / 2, z, r * 0.95, r, h, c, 'brass')
    cylinder(x, y + h + r * 0.36, z, 0.034 * s, r, r * 0.75, c, 'brass')
    cylinder(x, y + h + r, z, 0.035 * s, 0.035 * s, r * 0.8, c, 'brass')
    cylinder(x, y + h + r * 1.46, z, 0.055 * s, 0.055 * s, r * 0.21, brass, 'brass')
    cylinder(x, y + h + r * 1.74, z, 0.029 * s, 0.033 * s, r * 0.4, warm, 'oak')
    cylinder(x, y + h * 0.51, z, r * 1.01, r * 1.02, h * 0.46, bone, 'stone')
  }
  function books(x, y, z, count) {
    for (let i = 0; i < count; i++) {
      const w = 0.051 + rand() * 0.071,
        h = 0.29 + rand() * 0.18,
        d = 0.21 + rand() * 0.12
      const c = pick([red, jade, 0x433153, 0x814226, 0x253958, 0x80362c, 0x426149])
      box(x + w / 2, y + h / 2, z, w, h, d, c, 'paint')
      for (const dy of [h * 0.2, h * 0.75]) box(x + w / 2, y + dy, z + d * 0.5, w * 0.9, 0.014, 0.006, brass, 'brass')
      x += w + 0.006
    }
  }
  function bookcase(x, z) {
    box(x, 1.44, z, 1.27, 2.88, 0.41, dark)
    for (const sign of [-1, 1]) box(x + sign * 0.611, 1.44, z + 0.17, 0.085, 2.88, 0.53, oak)
    for (let i = 0; i <= 5; i++) {
      const y = 0.18 + 0.536 * i
      box(x, y, z + 0.13, 1.35, 0.067, 0.66, oak)
      if (i === 5) planter(x, y + 0.03, z + 0.17, 0.68)
      else if (i === 2) {
        bottle(x - 0.39, y + 0.03, z + 0.28)
        books(x - 0.21, y + 0.033, z + 0.269, 7)
      } else books(x - 0.54, y + 0.033, z + 0.269, 10)
    }
    shade(x, z + 0.35, 2.56, 1.6)
  }

  // Fir floorboards, lime wash and exposed braces of the pitched roof.
  box(0, -0.17, 0, 16.5, 0.24, 13.4, dark)
  for (let j = 0; j < 39; j++) {
    const z = -6.5 + ((j + 0.5) * 13) / 39
    for (let p = -8; p < 7.999;) {
      const size = Math.min(8 - p, 3 + rand() * 2.6)
      box(p + size / 2, -0.051, z, size - 0.008, 0.1, 13 / 39 - 0.008, pick([0xbc977d, 0xd6b694, 0xae8a70, 0xc89e80]))
      p += size
    }
  }
  for (const s of [-1, 1]) {
    box(0, 3, s * 6.66, 16.3, 6, 0.32, 0xffecd4, 'stone')
    box(s * 8.15, 3, 0, 0.3, 6, 13.3, 0xffecd4, 'stone')
    box(0, 0.27, s * 6.45, 16, 0.54, 0.11, dark)
    box(0, 0.58, s * 6.43, 16, 0.069, 0.17, oak)
    box(s * 7.95, 0.27, 0, 0.11, 0.54, 13, dark)
    box(s * 7.93, 0.58, 0, 0.17, 0.069, 13, oak)
    box(s * 4.05, 5.24, 0, 8.35, 0.16, 13.28, oak, 'oak', 0, 0, -s * 0.17)
    box(s * 7.72, 4.33, 0, 0.49, 0.5, 13, oak)
    for (const z of [-6.25, -2.94, 1.14, 4.12, 6.25]) {
      if (s < 0 || z !== 1.14) box(s * 7.77, 2.21, z, 0.39, 4.42, 0.35, oak)
      box(s * 4.05, 5, z, 8.22, 0.31, 0.25, dark, 'oak', 0, 0, -s * 0.17)
      box(s * 6.92, 3.76, z, 2.31, 0.27, 0.25, oak, 'oak', 0, 0, -s * 0.78)
      box(s * 7.77, 0.27, z, 0.51, 0.54, 0.48, stone(), 'stone')
    }
  }
  for (const z of [-6.25, -2.94, 1.14, 4.12, 6.25]) box(0, 4.49, z, 16, 0.25, 0.27, oak)

  // A leaded casement spans the old glazed loggia, overlooking the Inn.
  frame(-7.71, 0, 0.52, HALF, () => {
    card(0, 2.23, 0, 6.57, 2.98, 'window')
    for (let i = -4; i <= 4; i++) box(0.83 * i, 2.23, 0.09, i % 4 === 0 ? 0.18 : 0.057, 3.04, 0.16, dark)
    for (const y of [0.72, 3.74, 2.94]) box(0, y, 0.09, 6.91, 0.121, 0.19, dark)
    for (const y of [1.27, 1.82, 2.37, 2.89, 3.45]) {
      for (let i = -4; i < 4; i++) {
        const x = i * 0.83
        for (const k of [-1, 1]) {
          rod(x, y, 0.031, x + 0.415, y + k * 0.275, 0.031, 0.013, iron, 'paint', 1, 4)
          rod(x + 0.415, y + k * 0.275, 0.031, x + 0.83, y, 0.031, 0.013, iron, 'paint', 1, 4)
        }
      }
    }
    box(0, 0.68, 0.21, 7, 0.14, 0.53, oak)
    for (const s of [-1, 1]) {
      planter(-s * 2.2, 0, 0.38, 0.84)
      for (let i = 0; i < 4; i++)
        box(s * (3.25 - i * 0.12), 2.22, 0.185, 0.16, 3.28, 0.19, i % 2 ? red : 0x9f3242, 'paint', 0, 0, s * 0.055)
    }
    candle(1, 0.75, 0.32, 0.27)
    candle(1.19, 0.75, 0.34, 0.17)
  })

  card(-3.65, 0.018, -0.22, 6.45, 5.23, 'rug', -HALF)
  for (const sign of [-1, 1])
    for (let i = 0; i < 83; i++)
      box(-3.65 + sign * 3.272, 0.013, -2.78 + 0.062 * i, 0.12, 0.012, 0.018, bone, 'paint')

  function tree() {
    shade(0, 0, 3.83, 3.1)
    cylinder(0, 1.41, 0, 0.054, 0.15, 2.7, dark, 'oak')
    for (let n = 0; n < 11; n++) {
      const r = 1 - n * 0.082,
        y = 0.36 + n * 0.238
      cylinder(0, y + 0.34, 0, 0.02, r * 0.91, 0.95, n % 2 ? 0x234839 : 0x2d553f)
      for (let j = 0; j < 22; j++) {
        const a = j * 2.4 + n,
          b = r * (0.84 + rand() * 0.25)
        leaf(
          0,
          y + 0.51,
          0,
          Math.sin(a) * b,
          y - rand() * 0.13,
          Math.cos(a) * b,
          0.17 * r,
          pick([0x244634, 0x316443, 0x274d3e, 0x214637])
        )
      }
    }
    for (let j = 0; j < 75; j++) {
      const a = j * 0.48,
        y = 0.42 + j * 0.034,
        r = 1.078 - 0.0119 * j,
        x = Math.sin(a) * r,
        z = Math.cos(a) * r
      if (j % 2) {
        oval(x, y, z, 0.035, 0.041, 0.035, 0xffe796, 'bright')
        halo(x, y, z, 0.58)
      } else oval(x, y, z, 0.071, 0.087, 0.071, j % 4 ? red : brass, 'brass')
    }
    for (let j = 0; j < 8; j++) {
      const a = (j * PI) / 4
      rod(0, 3.21, 0, 0.29 * Math.cos(a), 3.21 + 0.29 * Math.sin(a), 0, 0.085, 0xffce68, 'bright', 0)
    }
    halo(0, 3.21, 0, 1.55)
  }
  frame(-6.45, 0, -4.83, 0, tree)
  bookcase(-5.01, -6.18)
  bookcase(0.64, -6.18)

  // The old luminous rectangle becomes a painted mountain icon over the fire.
  frame(-2.01, 0, -5.88, 0, () => {
    shade(0, 0, 5.7, 2.96)
    box(0, 2.95, -0.22, 3.02, 5.1, 0.69, 0xb99d86, 'stone')
    box(0, 0.775, -0.11, 2.83, 1.59, 0.66, 0x291e1a, 'stone')
    for (let j = 0; j < 6; j++)
      for (const s of [-1, 1]) box(s * 1.33, 0.16 + j * 0.254, 0, 0.6, 0.246, 1, stone(), 'stone')
    for (let j = 0; j < 7; j++) box((j - 3) * 0.466, 1.57, 0, 0.451, 0.36, 1.05, stone(), 'stone')
    for (let j = 0; j < 5; j++) box((j - 2) * 0.69, 0.13, 0.09, 0.686, 0.25, 1.26, stone(), 'stone')
    box(0, 1.86, 0, 3.53, 0.22, 1.18, dark)
    box(0, 1.989, 0, 3.72, 0.071, 1.3, oak)
    card(0, 3, 0.161, 2.65, 1.49, 'icon')
    for (const s of [-1, 1]) {
      box(s * 1.336, 3, 0.206, 0.085, 1.61, 0.12, brass, 'brass')
      box(0, 3 + s * 0.77, 0.206, 2.77, 0.094, 0.12, brass, 'brass')
      candle(s * 1.17, 2.025, 0.42, 0.29)
      candle(s * 1.37, 2.025, 0.44, 0.17)
      candle(s * 1.62, 2.025, 0.32, 0.41)
      rod(-0.82, 0.38, 0.36 + s * 0.13, 0.82, 0.39, 0.33 - s * 0.13, 0.13, dark, 'oak')
    }
    for (let i = -4; i <= 4; i++) rod(i * 0.21, 0.245, 0.624, i * 0.21, 0.565, 0.64, 0.029, iron)
    rod(-0.95, 0.51, 0.642, 0.95, 0.51, 0.642, 0.04, iron)
  })

  // Eight low oak treads lead up to the canopied bed above the larder.
  box(4.73, 0.54, -4.7, 6.54, 1.08, 3.6, 0xc0ad9b, 'stone')
  for (let i = 0; i < 12; i++) box(4.73, 1.14, -3.05 - i * 0.3, 6.54, 0.12, 0.298, warm)
  box(1.46, 2.18, -4.67, 0.28, 4.36, 3.66, 0xe3caa5, 'stone')
  box(0.94, 2.16, -2.91, 1.37, 4.32, 0.37, 0xf5ebd7, 'stone')
  card(0.91, 2.38, -2.705, 1.11, 1.67, 'crest')
  for (const s of [-1, 1]) rod(0.28, 2.38 + s * 0.841, -2.69, 1.54, 2.38 + s * 0.841, -2.69, 0.035, brass, 'brass')
  planter(0.83, 0, -2.1, 0.71)
  box(4.16, 2.18, -0.34, 0.414, 4.36, 5.25, 0xffefd4, 'stone')
  for (const z of [-2.84, 2.25]) box(4.16, 2.225, z, 0.56, 4.45, 0.36, oak)
  frame(3.92, 0, 0.136, -HALF, () => {
    card(0, 2.141, 0, 2.11, 1.239, 'icon')
    for (const s of [-1, 1]) {
      box(s * 1.078, 2.141, 0.018, 0.062, 1.323, 0.072, dark)
      box(0, 2.141 + s * 0.639, 0.018, 2.218, 0.059, 0.069, dark)
    }
  })
  box(5.96, 2.225, -2.82, 3.93, 4.45, 0.24, 0xf4ddc4, 'stone')
  box(2.78, 4, -2.8, 2.81, 0.69, 0.32, oak)
  for (let i = 0; i < steps; i++) {
    const z = foot - (i + 0.5) * depth,
      y = (landing * (i + 1)) / steps
    box(2.75, y * 0.5, z, 2.28, y, depth, 0xe5d2b7, 'stone')
    box(2.75, y - 0.034, z + 0.019, 2.37, 0.068, depth + 0.045, oak)
    for (const x of [1.54, 3.878])
      if (i % 2 === 0) {
        cylinder(x, y + 0.422, z, 0.054, 0.072, 0.907, oak, 'oak')
        cylinder(x, y + 0.69, z, 0.077, 0.077, 0.097, brass, 'brass')
      }
  }
  for (const x of [1.54, 3.878]) {
    const z = foot - 0.5 * depth
    rod(x, 0.974, z, x, landing + 0.974, z - steps * depth, 0.078, dark, 'oak')
    box(x, 0.49, z, 0.219, 0.98, 0.219, dark)
    oval(x, 1.04, z, 0.138, 0.138, 0.138, brass, 'brass')
  }
  frame(7.84, landing, -4.76, -HALF, () => {
    shade(0, 0.98, 3.18, 3.9)
    box(0, 0.25, 1, 1.99, 0.35, 2.15, oak)
    box(0, 0.57, 0.99, 1.92, 0.31, 2.11, bone, 'stone')
    box(0, 0.748, 1.38, 1.95, 0.072, 1.39, jade, 'stone')
    box(0, 0.805, 1.78, 1.96, 0.053, 0.51, red, 'paint')
    box(0, 1.264, -0.037, 1.898, 1.914, 0.162, dark)
    card(0, 1.588, 0.056, 0.751, 1.124, 'crest')
    for (const z of [1.561, 1.981]) box(0, 0.837, z, 1.949, 0.012, 0.029, brass, 'brass')
    for (const s of [-1, 1]) {
      oval(s * 0.42, 0.778, 0.422, 0.44, 0.144, 0.302, bone, 'stone')
      for (const z of [0.054, 2.043]) {
        cylinder(s * 0.96, 1.18, z, 0.071, 0.097, 2.36, dark, 'oak')
        oval(s * 0.96, 2.43, z, 0.103, 0.124, 0.103, brass, 'brass')
      }
      for (let j = 0; j < 4; j++)
        box(
          s * (0.868 - 0.055 * j),
          1.551,
          0.104 + j * 0.076,
          0.14,
          1.581,
          0.106,
          j % 2 ? jade : 0x274c45,
          'paint',
          0,
          0,
          s * 0.044
        )
    }
    box(0, 2.346, 1, 2.12, 0.135, 2.207, dark)
    box(0, 2.25, 1, 2.11, 0.16, 2.2, jade, 'paint')
    box(0, 2.154, 1, 2.13, 0.027, 2.21, brass, 'brass')
  })
  frame(3.21, landing, -6.12, 0, () => {
    box(0, 0.401, 0, 1.611, 0.787, 0.685, dark)
    box(0, 0.831, 0, 1.724, 0.112, 0.735, oak)
    candle(-0.46, 0.888, 0, 0.319)
    candle(-0.196, 0.888, 0.081)
    books(0.041, 0.888, 0, 6)
    card(0, 1.747, -0.33, 1.616, 0.924, 'window')
    for (const x of [-0.822, 0, 0.822]) box(x, 1.746, -0.292, 0.055, 1.003, 0.064, dark)
    for (const y of [1.283, 2.205]) box(0, y, -0.294, 1.711, 0.076, 0.073, oak)
    for (const x of [-0.636, 0.636]) oval(x, 0.457, 0.357, 0.066, 0.066, 0.066, brass, 'brass')
    shade(0, 0, 2.86, 1.73)
  })

  function counter(length) {
    box(0, 0.456, 0, length, 0.912, 0.78, oak)
    const n = Math.ceil(length / 0.756),
      width = length / n
    for (let i = 0; i < n; i++) {
      const x = -length * 0.5 + width * (i + 0.5)
      box(x, 0.452, 0.4, width - 0.025, 0.791, 0.048, warm)
      box(x, 0.452, 0.433, width - 0.128, 0.644, 0.023, oak)
      oval(x + width * 0.29, 0.68, 0.481, 0.047, 0.047, 0.053, brass, 'brass')
      for (const y of [0.222, 0.682]) box(x - width * 0.37, y, 0.452, 0.121, 0.045, 0.045, iron, 'paint')
    }
    box(0, 0.945, 0, length + 0.026, 0.106, 0.931, 0xa6a398, 'stone')
    shade(0, 0.34, length * 1.12, 2.26)
  }
  function shelf(length, y = 1.95) {
    box(0, y, -0.197, length, 0.085, 0.455, oak)
    for (let i = 0; i < Math.floor(length / 0.32); i++)
      bottle(-length / 2 + 0.24 + i * 0.312, y + 0.046, -0.158, 0.86 + rand() * 0.32)
    for (const s of [-1, 1])
      box(s * (length * 0.5 - 0.16), y - 0.141, -0.227, 0.055, 0.428, 0.071, dark, 'oak', 0.788)
  }
  function herbs(x, y, z) {
    rod(x, y, z, x, y - 0.39, z, 0.012, bone)
    for (let j = 0; j < 11; j++) {
      const u = x + rand() * 0.3 - 0.15,
        v = y - 0.53 - rand() * 0.276,
        k = z + rand() * 0.324 - 0.16
      leaf(x, y - 0.32, z, u, v, k, 0.079, pick([0x587238, 0x964752, 0x77873d, 0x444f29]))
    }
    cylinder(x, y - 0.386, z, 0.04, 0.05, 0.058, bone)
  }
  frame(6.171, 0, -2.21, 0, () => {
    counter(3.42)
    card(0, 2.09, -0.436, 1.78, 1.794, 'window')
    for (const x of [-0.923, 0, 0.923]) box(x, 2.09, -0.37, 0.087, 1.863, 0.114, dark)
    for (const y of [1.177, 2.09, 3.003]) box(0, y, -0.37, 1.931, 0.087, 0.114, dark)
    planter(-0.731, 1, 0, 0.45)
    candle(-0.294, 1, 0.169, 0.368)
    bottle(0.182, 1, 0.116)
    bottle(0.531, 1, 0.006, 1.267)
    rod(-1.466, 3.01, 0.26, 1.663, 3.01, 0.26, 0.043, dark, 'oak')
    for (let j = 0; j < 6; j++) herbs(-1.229 + j * 0.473, 3, 0.26)
  })
  frame(7.551, 0, 1.052, -HALF, () => {
    counter(5.373)
    shelf(4.996)
    shelf(4.996, 2.7)
    for (let j = 0; j < 5; j++) bottle(-2.39 + j * 0.337, 1, 0.082)
    // Mortar and pestle, mixing bowl, cut herbs and copper alembic.
    cylinder(-0.443, 1.118, 0.094, 0.222, 0.125, 0.251, 0x9a8d7a, 'stone')
    cylinder(-0.443, 1.251, 0.094, 0.182, 0.182, 0.025, 0x343920)
    rod(-0.493, 1.195, 0.089, -0.286, 1.592, 0.079, 0.05, stone(), 'stone', 1.089)
    box(0.385, 1.038, 0.017, 0.716, 0.074, 0.562, warm)
    for (let j = 0; j < 7; j++)
      leaf(
        0.103 + rand() * 0.2,
        1.082,
        -0.122 + rand() * 0.3,
        0.47 + rand() * 0.218,
        1.112,
        rand() * 0.24,
        0.037,
        0x6a8b33
      )
    oval(1.562, 1.321, 0.041, 0.272, 0.334, 0.272, 0xbe6e3c, 'brass')
    cylinder(1.562, 1.665, 0.041, 0.073, 0.156, 0.226, brass, 'brass')
    rod(1.562, 1.718, 0.041, 2.128, 1.463, 0.041, 0.071, brass, 'brass', 0.639)
    bottle(2.107, 1, 0.041, 0.712)
    candle(2.414, 1, -0.221, 0.341)
  })
  frame(4.673, 0, -0.911, HALF, () => {
    box(0, 1.671, 0, 3.27, 3.342, 0.64, oak)
    for (let i = 0; i < 4; i++) {
      const x = -1.227 + i * 0.818
      box(x, 1.616, 0.342, 0.789, 3.117, 0.08, warm)
      box(x, 1.616, 0.389, 0.685, 2.981, 0.028, oak)
      oval(x + 0.266, 1.342, 0.453, 0.043, 0.043, 0.04, brass, 'brass')
    }
    // A charcoal and a vermilion apron by the larder.
    for (const s of [-1, 1]) {
      const x = s * 0.367 - 1
      rod(x, 2.287, 0.437, x - 0.118, 1.824, 0.486, 0.023, s > 0 ? 0xc5531c : iron)
      rod(x, 2.287, 0.437, x + 0.118, 1.824, 0.486, 0.023, s > 0 ? 0xc5531c : iron)
      box(x, 1.296, 0.492, 0.54, 1.073, 0.054, s > 0 ? 0xc5531c : iron, 'paint')
      for (const k of [-1, 1]) box(x, 1.557, 0.53, 0.27, 0.03, 0.015, brass, 'brass', 0, 0, k * 0.809)
    }
  })

  function sword(x, y, z, s) {
    box(x, y, z, 0.135, 1.16 * s, 0.055, 0x9da9b7, 'brass')
    box(x, y, z + 0.03, 0.043, 1.16 * s, 0.015, bone, 'brass')
    rod(x, y + 0.56 * s, z, x, y + 0.842 * s, z, 0.101, 0xd3dce6, 'brass', 0, 4)
    rod(x, y - 0.589 * s, z, x, y - 0.932 * s, z, 0.044, dark, 'oak')
    oval(x, y - 0.936 * s, z, 0.091, 0.091, 0.091, brass, 'brass')
    for (const k of [-1, 1]) rod(x, y - 0.59 * s, z, x + k * 0.281, y - 0.53 * s, z, 0.055, brass, 'brass', 0.635)
  }
  frame(-5.147, 0, 5.961, PI, () => {
    counter(4.035)
    box(0, 2.24, -0.31, 3.911, 2.565, 0.117, dark)
    for (const y of [1.37, 2.629, 3.54]) box(0, y, -0.154, 4.051, 0.116, 0.156, oak)
    for (const x of [-1.962, 1.962]) box(x, 2.238, -0.152, 0.107, 2.729, 0.166, oak)
    for (const s of [-1, 1]) {
      sword(s * 1, 2.191, -0.033, 1.13)
      sword(s * 1.557, 2.169, -0.033, 0.812)
      candle(s * 1.716, 1, 0.225, 0.371)
    }
    rod(0, 2.28, -0.212, 0, 2.28, -0.096, 0.697, brass, 'brass', 1, 32)
    rod(0, 2.28, -0.094, 0, 2.28, 0.012, 0.609, jade, 'paint', 1, 32)
    for (let i = 0; i < 14; i++) {
      const a = (i / 7) * PI
      oval(Math.cos(a) * 0.646, 2.28 + Math.sin(a) * 0.646, -0.071, 0.031, 0.031, 0.031, gold, 'brass')
      rod(0, 2.28, 0.021, 0.54 * Math.cos(a), 2.28 + 0.54 * Math.sin(a), 0.019, 0.096, brass, 'brass', 0)
    }
    oval(0, 2.28, 0, 0.279, 0.279, 0.222, iron, 'brass')
    // Anvil and hammer.
    box(-0.49, 1.056, 0.174, 0.558, 0.108, 0.381, iron, 'brass')
    box(-0.49, 1.183, 0.174, 0.31, 0.217, 0.19, iron, 'brass')
    box(-0.49, 1.334, 0.174, 0.731, 0.143, 0.27, iron, 'brass')
    rod(-0.14, 1.321, 0.174, 0.152, 1.339, 0.174, 0.096, iron, 'brass', 0)
    box(0.781, 1.08, 0.063, 0.193, 0.162, 0.291, 0x59575a, 'brass')
    rod(0.788, 1.086, 0.072, 1.336, 1.063, 0.347, 0.042, oak, 'oak')
  })
  frame(-7.594, 0, 5.489, HALF, () => {
    for (let i = -1; i <= 1; i++) {
      const x = i * 0.378
      rod(x, 0, 0.164, x, 2.611, 0.054, 0.059, oak, 'oak')
      rod(x, 2.531, 0.054, x, 3.089, 0.041, 0.131, 0x9da9b7, 'brass', 0, 5)
    }
    for (const y of [0.23, 1.66]) box(0, y, 0.251, 1.344, 0.154, 0.144, dark)
  })
  frame(-0.55, 0, 6.291, PI, () => {
    box(0, 1.592, 0, 2.163, 3.184, 0.176, dark)
    for (let i = -3; i <= 3; i++) box(i * 0.254, 1.463, 0.102, 0.248, 2.925, 0.075, oak)
    for (const s of [-1, 1]) {
      box(s * 0.972, 1.584, 0.144, 0.181, 3.167, 0.191, dark)
      for (let i = 0; i < 7; i++) box(s * 1.219, i * 0.452 + 0.225, 0.03, 0.311, 0.444, 0.344, stone(), 'stone')
    }
    for (const y of [0.417, 2.58]) {
      box(0, y, 0.163, 1.794, 0.127, 0.056, iron, 'brass')
      for (let j = -3; j <= 3; j++) oval(j * 0.234, y, 0.212, 0.031, 0.031, 0.031, brass, 'brass')
    }
    card(0, 1.926, 0.173, 0.677, 1.015, 'crest')
    oval(0.589, 1.217, 0.183, 0.127, 0.127, 0.127, brass, 'brass')
    box(0, 3.297, 0.03, 2.812, 0.332, 0.472, stone(), 'stone')
    candle(-1.087, 3.465, 0.091, 0.318)
    candle(1.087, 3.465, 0.091, 0.302)
  })
  planter(-2.281, 0, 5.914, 0.966)
  frame(4.899, 0, 6.04, PI, () => {
    counter(3.831)
    shelf(3.539)
    for (let i = 0; i < 4; i++) books(-1.661 + i * 0.86, 1, 0, 7)
    candle(1.661, 1, 0.079, 0.396)
    card(0, 3, -0.294, 1.157, 1.736, 'crest')
  })

  frame(-2.573, 3.23, 0.118, 0, () => {
    rod(0, 0, 0, 0, 1.341, 0, 0.032, iron)
    for (let j = 0; j < 12; j++) {
      const a = (j * PI) / 6,
        x = Math.cos(a) * 0.816,
        z = Math.sin(a) * 0.816
      rod(x, 0, z, Math.cos(a + PI / 6) * 0.816, 0, Math.sin(a + PI / 6) * 0.816, 0.066, brass, 'brass', 1, 8)
      if (j % 2 === 0) {
        candle(x, 0.021, z, 0.243)
        rod(x, 0, z, 0, 0.711, 0, 0.021, iron)
      }
    }
  })

  finish()

  // Flame silhouettes share one dynamic buffer, the near-white core sits
  // inside the broad amber flame. Wind changes along each flame's height.
  const tongues = 25,
    levels = 7
  const fire = new T.BufferGeometry(),
    positions = new Float32Array(tongues * levels * 2 * 3),
    colors = [],
    idx = []
  for (let i = 0; i < tongues; i++) {
    for (let j = 0; j < levels; j++) {
      const n = (i * levels + j) * 2
      if (j > 0) idx.push(n - 2, n - 1, n, n - 1, n + 1, n)
      const core = i % 2 === 0
      for (let k = 0; k < 2; k++)
        colors.push(1, core ? 0.82 - 0.053 * j : 0.361 - 0.048 * j, core ? 0.184 - 0.023 * j : 0.011)
    }
  }
  fire.setIndex(idx)
  fire.setAttribute('position', new T.BufferAttribute(positions, 3).setUsage(T.DynamicDrawUsage))
  fire.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const flame = new T.Mesh(
    fire,
    new T.MeshBasicMaterial({
      side: T.DoubleSide,
      vertexColors: true,
      transparent: true,
      opacity: 0.91,
      depthWrite: false,
    })
  )
  flame.frustumCulled = false
  scene.add(flame)
  halo(-2.01, 0.737, -5.192, 3.55, 0xff6821)
  halo(-6.363, 1.404, -4.141, 2.44, 0xffb12d)
  const plane = new T.PlaneGeometry()
  const bloom = new T.InstancedMesh(
    plane,
    new T.MeshBasicMaterial({
      map: maps.glow,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      opacity: 0.72,
      side: T.DoubleSide,
    }),
    lights.length * 2
  )
  const orient = new T.Matrix4(),
    tint = new T.Color()
  lights.forEach(({ pos, size, color }, i) => {
    for (let k = 0; k < 2; k++) {
      orient
        .makeRotationY(k * HALF + PI * 0.25)
        .scale(new T.Vector3(size, size, 1))
        .setPosition(pos)
      bloom.setMatrixAt(2 * i + k, orient)
      bloom.setColorAt(2 * i + k, tint.set(color))
    }
  })
  bloom.renderOrder = 3
  scene.add(bloom)
  const dust = new T.BufferGeometry()
  const motes = []
  for (let i = 0; i < 320; i++) motes.push(rand() * 15 - 7.5, rand() * 3.77 + 0.22, rand() * 11 - 5.5)
  dust.setAttribute('position', new T.Float32BufferAttribute(motes, 3))
  const flecks = new T.Points(
    dust,
    new T.PointsMaterial({
      map: maps.glow,
      size: 0.068,
      transparent: true,
      depthWrite: false,
      opacity: 0.68,
      blending: T.AdditiveBlending,
      color: 0xffe7a4,
    })
  )
  scene.add(flecks)

  // Gently rising warm hearth ember sparks above the fireplace
  const emberCount = 36
  const emberPos = new Float32Array(emberCount * 3)
  const emberPhase = new Float32Array(emberCount)
  for (let i = 0; i < emberCount; i++) {
    emberPhase[i] = rand()
    emberPos[i * 3] = -2.0 + (rand() - 0.5) * 1.4
    emberPos[i * 3 + 1] = 0.5 + emberPhase[i] * 1.6
    emberPos[i * 3 + 2] = -5.25 + (rand() - 0.5) * 0.4
  }
  const emberGeo = new T.BufferGeometry()
  emberGeo.setAttribute('position', new T.BufferAttribute(emberPos, 3).setUsage(T.DynamicDrawUsage))
  const hearthSparks = new T.Points(
    emberGeo,
    new T.PointsMaterial({
      map: maps.glow,
      size: 0.085,
      color: 0xffa448,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: T.AdditiveBlending,
    })
  )
  scene.add(hearthSparks)

  // Soft moonlight shaft from the glazed loggia window
  const shaftMat = new T.MeshBasicMaterial({
    map: maps.glow,
    color: 0xaad2ff,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
  })
  const shaft = new T.Mesh(new T.PlaneGeometry(5.2, 4.4), shaftMat)
  shaft.position.set(-5.2, 1.55, 0.5)
  shaft.rotation.set(0.32, Math.PI / 2, 0.45)
  scene.add(shaft)

  const hemi = new T.HemisphereLight(0xffe5dc, 0xc58172, 0.61)
  const moon = new T.DirectionalLight(0xb9dbff, 1.43)
  moon.position.set(-7.02, 4, 1.12)
  moon.castShadow = true
  moon.shadow.mapSize.set(1024, 1024)
  moon.shadow.normalBias = 0.018
  moon.shadow.bias = -0.0002
  // Keep the static shadow map on layer 3 so moving actors (layer 2) never bake a frozen shadow onto the rug.
  moon.shadow.camera.layers.set(3)
  Object.assign(moon.shadow.camera, { left: -8, right: 8, top: 6, bottom: -6, near: 0.06, far: 23 })
  moon.shadow.camera.updateProjectionMatrix()
  moon.shadow.autoUpdate = false
  moon.shadow.needsUpdate = true
  scene.add(hemi, moon, moon.target)
  function light(x, y, z, c, p, reach) {
    const l = new T.PointLight(c, p, reach, 1.74)
    l.position.set(x, y, z)
    scene.add(l)
    return l
  }
  const firelight = light(-2, 0.964, -4.685, 0xff8a36, 17, 7.9)
  const lamps = light(-2.573, 3.196, 0.118, 0xffbf6a, 18, 8.97)
  light(5.934, 2.669, 0.278, 0xffbf79, 18, 9.33)
  light(4.151, 2.833, -4.614, 0xffb366, 6, 5.1)
  light(-4.945, 2.08, 4.751, 0xffbf7c, 4, 5.6)

  function update(t) {
    lamps.intensity = 19 + Math.sin(t * 4.92) * 0.396
    firelight.intensity = 16 + 1.6 * Math.sin(t * 11.09) + 1.2 * Math.sin(t * 5.418)
    firelight.position.x = -2.03 + Math.sin(t * 5.1) * 0.067
    flecks.position.set(Math.sin(t * 0.227) * 0.23, Math.sin(t * 0.091) * 0.188, Math.cos(t * 0.157) * 0.311)
    let p = 0
    for (let i = 0; i < tongues; i++) {
      const core = i % 2 === 0,
        x = (i - 12) * 0.064
      const h =
        (core ? 0.477 : 0.856) *
        (0.878 + 0.2 * Math.sin(t * 8.01 + i * 6.844) + 0.139 * Math.cos(t * 14.19 + i * 2.081))
      for (let j = 0; j < levels; j++) {
        const f = j / (levels - 1)
        const y = 0.415 + h * f * (1 - 0.41 * x * x)
        const u = -2.01 + x + Math.sin(f * 4.52 - t * 7.66 + i * 7.36) * 0.084 * f
        const r = (0.092 + 0.021 * Math.sin(f * 6 + t * 12 + i)) * (1 - f ** 1.5)
        for (let k = -1; k <= 1; k += 2) {
          positions[p++] = u + r * k
          positions[p++] = y
          positions[p++] = core ? -5.363 : -5.446
        }
      }
    }
    fire.attributes.position.needsUpdate = true
    for (let i = 0; i < emberCount; i++) {
      const a = (emberPhase[i] + t * (0.28 + (i % 5) * 0.04)) % 1
      emberPos[i * 3] = -2.0 + Math.sin(t * 2.4 + i * 1.7) * 0.45 + ((i % 7) - 3) * 0.14
      emberPos[i * 3 + 1] = 0.45 + a * 1.85
      emberPos[i * 3 + 2] = -5.25 + Math.cos(t * 1.9 + i) * 0.18
    }
    emberGeo.attributes.position.needsUpdate = true
  }
  update(0)
  return { scene, spots, blocked, heightAt, update }
}
