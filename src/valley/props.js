import * as T from 'three'
import { Batch, heightAt, random } from './geometry.js'
import { pbrSet } from './pbr.js'

const { PI, cos, sin } = Math
const dark = 0x563325,
  oak = 0x89502d,
  pine = 0xb77841,
  honey = 0xd79c57
const iron = 0x414044,
  brass = 0xe7ab3d,
  bronze = 0x46635c
const marble = 0xdec7ab,
  shadow = 0xb19a84,
  edge = 0xf3e3cb
const signs = [-1, 1]

export function createProps(data) {
  const group = new T.Group(),
    batch = new Batch()
  const obstacles = [],
    splashes = [],
    rand = random(1486)

  // Each object has a local frame, including its circular collision shapes.
  function frame(x, z, angle = 0) {
    const y = heightAt(x, z),
      c = cos(angle),
      s = sin(angle)
    const p = (u, h, v) => [x + c * u - s * v, y + h, z + s * u + c * v]
    const box = (u, h, v, w, t, d, color) => batch.box(...p(u, h, v), w, t, d, color, angle)
    const cylinder = (u, h, v, a, b, t, color, n = 10) => batch.cylinder(...p(u, h, v), a, b, t, n, color)
    const block = (u, v, r) => obstacles.push([x + c * u - s * v, z + s * u + c * v, r])

    function profile(u, v, n, rows) {
      let last
      for (const [height, r, color] of rows) {
        const ring = Array.from({ length: n }, (_, i) =>
          p(u + r * cos((i * 2 * PI) / n), height, v + r * sin((i * 2 * PI) / n))
        )
        if (last)
          for (let i = 0; i < n; i++) {
            const j = (i + 1) % n
            batch.quad(last[i], ring[i], ring[j], last[j], color)
          }
        last = ring
      }
    }

    // Struts, wheel spokes, water jets and other inclined shafts.
    function rod(a, b, r, color, n = 5) {
      const start = new T.Vector3(...p(...a)),
        end = new T.Vector3(...p(...b))
      const axis = end.clone().sub(start).normalize()
      const u = new T.Vector3(0, 1, 0)
      if (Math.abs(axis.y) > 0.96) u.set(1, 0, 0)
      u.cross(axis).normalize().multiplyScalar(r)
      const v = new T.Vector3().crossVectors(axis, u)
      let prev
      for (let i = 0; i <= n; i++) {
        const off = u
          .clone()
          .multiplyScalar(cos((i * 2 * PI) / n))
          .addScaledVector(v, sin((i * 2 * PI) / n))
        const section = [start.clone().add(off).toArray(), end.clone().add(off).toArray()]
        if (prev) batch.quad(prev[0], section[0], section[1], prev[1], color)
        prev = section
      }
    }

    function oval(u, h, v, w, t, d, color, n = 6) {
      const ring = (s) =>
        Array.from({ length: n }, (_, i) =>
          p(u + w * 0.9 * cos((i * 2 * PI) / n), h + s * 0.487 * t, v + d * 0.9 * sin((i * 2 * PI) / n))
        )
      const lower = ring(-1),
        upper = ring(1)
      const top = p(u, h + t, v),
        base = p(u, h - t, v)
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n
        batch.tri(top, upper[j], upper[i], color)
        batch.quad(lower[i], upper[i], upper[j], lower[j], color)
        batch.tri(base, lower[i], lower[j], color)
      }
    }
    return { p, box, cylinder, profile, rod, oval, block }
  }

  function barrel({ profile, cylinder }, x, z, y = 0, scale = 1) {
    const rows = [
      [-0.03, 0.307],
      [0.1, 0.327, oak],
      [0.1, 0.339, iron],
      [0.16, 0.35, iron],
      [0.16, 0.34, pine],
      [0.48, 0.375, pine],
      [0.53, 0.375, iron],
      [0.845, 0.34, oak],
      [0.845, 0.35, iron],
      [0.9, 0.339, iron],
      [0.9, 0.327, pine],
      [0.99, 0.313, pine],
      [0.99, 0.279, dark],
      [0.963, 0.277, oak],
    ]
    profile(
      x,
      z,
      12,
      rows.map(([h, r, col]) => [y + scale * h, scale * r, col])
    )
    cylinder(x, y + 0.951 * scale, z, 0.28 * scale, 0.28 * scale, 0.015 * scale, honey, 12)
  }

  function stall(x, z, angle, goods, cloth) {
    const f = frame(x, z, angle)
    const { p, box, cylinder, oval, rod, block, profile } = f
    for (const s of signs) {
      for (const t of signs) {
        box(s * 1.59, 1.08, t * 0.78, 0.102, 2.52, 0.102, dark)
        cylinder(s * 1.59, 2.32, t * 0.78, 0.081, 0.081, 0.11, brass)
        box(s * 1.59, 0.48, t * 0.78, 0.123, 1.24, 0.123, oak)
        rod([s * 1.59, 1.81, t * 0.78], [s * 1.59, 2.27, t * 0.37], 0.049, pine)
      }
      box(0, 2.265, s * 0.78, 3.54, 0.09, 0.093, oak)
      box(s * 1.59, 0.93, 0, 0.117, 0.127, 1.6, oak)
      box(s * 1.59, 1.58, 0, 0.115, 2.46, 0.112, dark)
      cylinder(s * 1.59, 2.82, 0, 0.078, 0.01, 0.18, brass)
      for (let i = 0; i < 5; i++) block((i - 2) * 0.665, s * 0.39, 0.51)
    }
    box(0, 0.485, 0, 3.17, 0.943, 1.49, dark)
    for (let i = 0; i < 17; i++) {
      box((i - 8) * 0.184, 0.495, 0.755, 0.174, 0.82, 0.071, i % 2 ? oak : pine)
    }
    box(0, 0.98, 0, 3.46, 0.115, 1.85, honey)
    box(0, 0.922, 0.876, 3.44, 0.09, 0.116, dark)
    box(0, 2.728, 0, 3.75, 0.108, 0.103, oak)
    // The trade emblem hangs over the counter on a pointed apron.
    for (const [w, h, color, v] of [
      [0.285, 0.217, honey, 0.838],
      [0.256, 0.258, cloth, 0.842],
    ]) {
      batch.quad(p(-w, 0.948, v), p(-w, 0.41, v), p(w, 0.41, v), p(w, 0.948, v), color)
      batch.tri(p(-w, 0.41, v), p(0, h, v), p(w, 0.41, v), color)
    }
    if (goods === 'pottery') {
      oval(0, 0.565, 0.858, 0.139, 0.132, 0.022, honey, 8)
      box(0, 0.701, 0.859, 0.094, 0.114, 0.028, honey)
      box(0, 0.775, 0.859, 0.174, 0.034, 0.028, honey)
    } else if (goods === 'bread') {
      rod([0, 0.402, 0.865], [0, 0.791, 0.865], 0.013, honey)
      for (const s of signs)
        for (let j = 0; j < 3; j++)
          rod([0, 0.503 + 0.084 * j, 0.865], [s * 0.105, 0.595 + 0.084 * j, 0.865], 0.028, honey)
    } else {
      for (const s of signs) oval(s * 0.057, 0.577, 0.866, 0.106, 0.134, 0.021, honey, 8)
      rod([0, 0.67, 0.868], [-0.016, 0.806, 0.868], 0.015, honey)
      oval(0.07, 0.754, 0.861, 0.064, 0.029, 0.015, honey)
    }
    // Alternating fabric panels, draped sides and a scalloped border.
    for (let i = 0; i < 11; i++) {
      const a = (i - 5.5) * 0.352,
        b = a + 0.352,
        color = i % 2 ? 0xffedc4 : cloth
      for (const s of signs) {
        const r = (u, y, v) => p(u, y, s * v)
        batch.quad(r(a, 2.82, 0), r(a, 2.365, 0.77), r(b, 2.365, 0.77), r(b, 2.82, 0), color)
        batch.quad(r(a, 2.365, 0.77), r(a, 2.263, 1.14), r(b, 2.263, 1.14), r(b, 2.365, 0.77), color)
        batch.quad(r(a, 2.263, 1.14), r(a, 2.077, 1.161), r(b, 2.077, 1.161), r(b, 2.263, 1.14), color)
        batch.tri(r(a, 2.077, 1.161), r((a + b) / 2, 1.981, 1.178), r(b, 2.077, 1.161), color)
      }
    }
    if (goods === 'pottery') {
      for (let i = -3; i <= 3; i++) {
        const color = [0x367b76, 0xc45c31, 0xc78c58][(i + 3) % 3],
          h = 1.4 + rand() * 0.32
        const base = i * 0.432
        profile(base, -0.21, 9, [
          [1.04, 0.115],
          [1.235, 0.208, color],
          [h - 0.127, 0.132, color],
          [h - 0.051, 0.082, color],
          [h, 0.105, honey],
          [h, 0.067, honey],
          [h - 0.066, 0.041, dark],
        ])
        for (let k = 0; k < 2; k++) cylinder(base, 1.04 + k * 0.096, 0.47, 0.091, 0.178, 0.128, color)
        cylinder(base, 1.25, 0.47, 0.14, 0.138, 0.025, 0x70462c)
      }
    } else {
      for (let i = -1; i <= 1; i++) {
        const center = i * 1.027
        for (const s of signs) {
          box(center + s * 0.486, 1.129, 0.034, 0.047, 0.22, 1.381, pine)
          box(center, 1.129, 0.034 + s * 0.653, 0.96, 0.211, 0.047, oak)
          box(center, 1.212, 0.034 + s * 0.675, 0.97, 0.061, 0.041, honey)
        }
        if (goods === 'bread') {
          if (i === -1) {
            for (let k = 0; k < 4; k++) {
              const u = center + 0.18 * sin((k * PI) / 2),
                v = -0.32 + 0.24 * k
              const height = 1.067 + 0.102 * k
              cylinder(u, height, v, 0.245, 0.245, 0.133, 0xd78c31)
              cylinder(u, height + 0.128, v, 0.227, 0.221, 0.016, 0xf5c85a)
            }
          } else {
            for (let j = -1; j <= 1; j++)
              for (let k = 0; k < 4; k++) {
                const u = center + j * 0.285,
                  v = k * 0.27 - 0.381
                oval(u, 1.231, v, 0.147, 0.16, 0.172, rand() > 0.5 ? 0xd78130 : 0xbd611f, 8)
                for (const s of signs) oval(u, 1.371, v + s * 0.041, 0.053, 0.021, 0.012, 0xffcb76, 4)
              }
          }
        } else {
          const colors = [
            [0xad2821, 0xdb4b26],
            [0xa3b540, 0x74923d],
            [0xf0af32, 0xda761e],
          ][i + 1]
          for (let layer = 0; layer < 2; layer++)
            for (let j = 0; j < 4 - layer; j++)
              for (let k = 0; k < 5 - layer; k++) {
                const u = center + (j - 1.5 + layer / 2) * 0.227,
                  v = (k - 2 + layer / 2) * 0.216 + 0.04
                const h = 1.187 + 0.144 * layer + rand() * 0.04
                oval(u, h, v, 0.127, 0.123, 0.119, colors[rand() > 0.45 ? 0 : 1])
                if (layer && i < 1) {
                  const s = rand() > 0.5 ? 1 : -1
                  batch.tri(
                    p(u, h + 0.11, v),
                    p(u + s * 0.067, h + 0.156, v - 0.039),
                    p(u + s * 0.049, h + 0.13, v + 0.034),
                    0x52632b
                  )
                }
              }
        }
      }
    }
  }

  function cart(x, z, angle) {
    const f = frame(x, z, angle)
    const { box, rod, block } = f
    box(0, 0.725, 0, 1.372, 0.145, 2.09, oak)
    box(0, 0.61, -0.12, 2.17, 0.11, 0.12, dark)
    for (const s of signs) {
      box(s * 0.46, 0.47, 1.64, 0.084, 0.085, 2.97, oak)
      box(s * 0.46, 0.246, 2.17, 0.085, 0.592, 0.089, dark)
      for (let j = 0; j < 3; j++) {
        box(s * 0.694, 0.872 + j * 0.19, 0, 0.067, 0.169, 2.05, j === 1 ? oak : pine)
        box(0, 0.872 + j * 0.19, s * 1.015, 1.38, 0.169, 0.076, j === 1 ? pine : oak)
      }
      for (const t of signs) box(s * 0.705, 0.998, t * 0.965, 0.097, 0.778, 0.097, dark)
      const rim = (i, r) => [s * 0.91, 0.61 + r * cos((PI * i) / 8), -0.12 + r * sin((PI * i) / 8)]
      for (let j = 0; j < 16; j++) {
        rod(rim(j, 0.566), rim(j + 1, 0.566), 0.064, dark, 6)
        rod(rim(j, 0.622), rim(j + 1, 0.622), 0.023, iron, 4)
        if (j % 2 === 0) rod(rim(0, 0), rim(j, 0.556), 0.044, pine)
      }
      rod([s * 0.79, 0.61, -0.12], [s * 1.064, 0.61, -0.12], 0.123, oak, 8)
      box(s * 1.069, 0.61, -0.12, 0.021, 0.14, 0.14, iron)
      barrel(f, 0.206 * s, s * 0.434, 0.79, 0.91)
      for (let j = 0; j < 3; j++) block(s * 0.453, 0.69 * (j - 1), 0.501)
      for (let j = 0; j < 3; j++) block(s * 0.46, 1.417 + j * 0.68, 0.27)
    }
  }

  // The mapped town fountains include monuments from different periods.
  // Marble figure above the Stadtbrunnen, weathered metal on the other two.
  function fountain(x, z, name) {
    const main = name === 'Stadtbrunnen',
      duke = name === 'Sigmundsbrunnen',
      abbess = name === 'Magdalena Brunnen'
    const statue = main || duke || abbess
    const radius = main ? 2.17 : statue ? 1.88 : 1.21
    const h = main ? 3.28 : statue ? 2.58 : 1.612
    const n = main ? 32 : abbess ? 8 : 16
    const { p, cylinder, profile, oval, rod, block } = frame(x, z, main ? -1.03 : duke ? -1.87 : 0)
    block(0, 0, radius)
    const bowl = main ? 0xc4856d : marble
    // Recessed water surface, plinth and projecting rim.
    cylinder(0, -0.17, 0, radius + 0.16, radius + 0.135, 0.306, shadow, n)
    profile(0, 0, n, [
      [0.126, radius - 0.32],
      [0.256, radius - 0.192, marble],
      [0.696, radius - 0.097, bowl],
      [0.726, radius - 0.034, shadow],
      [0.748, radius, marble],
      [0.818, radius, edge],
      [0.818, radius - 0.208, edge],
      [0.625, radius - 0.228, shadow],
    ])
    cylinder(0, 0.65, 0, radius - 0.206, radius - 0.205, 0.034, 0x449d9e, n)
    profile(0, 0, 12, [
      [0.651, 0.499],
      [0.847, 0.452, shadow],
      [0.9, 0.328, marble],
      [1.223, 0.235, bowl],
      [1.328, 0.291, shadow],
      [1.493, 0.295, bronze],
      [1.565, 0.236, brass],
    ])
    if (statue) {
      profile(0, 0, 12, [
        [1.553, 0.241],
        [1.675, 0.328, edge],
        [1.75, 0.281, bowl],
        [h - 0.237, 0.206, bowl],
        [h - 0.147, 0.356, marble],
        [h - 0.088, 0.36, edge],
        [h - 0.037, 0.296, shadow],
      ])
      const stone = main ? edge : bronze
      cylinder(0, h - 0.054, 0, 0.365, 0.346, 0.113, stone, 12)
      profile(0, 0, 12, [
        [h, 0.344],
        [h + 0.105, 0.417, stone],
        [h + 0.754, 0.24, stone],
        [h + 0.872, 0.217, stone],
        [h + 1.184, 0.308, stone],
        [h + 1.297, 0.143, stone],
        [h + 1.414, 0.117, stone],
      ])
      for (let i = 0; i < 9; i++) {
        const a = (i * 2 * PI) / 9
        rod(
          [0.368 * cos(a), h + 0.084, 0.368 * sin(a)],
          [0.181 * cos(a + 0.27), h + 0.952, 0.181 * sin(a + 0.27)],
          0.054,
          stone
        )
      }
      cylinder(0, h + 1.313, 0, 0.123, 0.166, 0.211, stone)
      cylinder(0, h + 1.515, 0, 0.166, 0.08, 0.113, stone)
      if (duke) {
        cylinder(0, h + 1.553, 0, 0.237, 0.237, 0.067, bronze)
        cylinder(0, h + 1.616, 0, 0.164, 0.091, 0.115, bronze)
        rod([0.438, h + 0.089, 0.271], [0.438, h + 1.253, 0.271], 0.033, brass)
      } else {
        cylinder(0, h + 1.154, -0.118, 0.21, 0.157, 0.41, stone)
        cylinder(0, h + 1.549, -0.103, 0.157, 0.05, 0.106, stone)
      }
      for (const s of signs) {
        const hand = duke ? s * 0.427 : s * 0.043
        rod([s * 0.217, h + 1.18, 0], [s * 0.359, h + 0.867, 0.081], 0.118, stone, 7)
        rod([s * 0.359, h + 0.867, 0.081], [hand, h + 1.05, 0.292], 0.09, stone, 7)
        oval(hand, h + 1.05, 0.292, 0.082, 0.086, 0.091, stone)
      }
      if (main)
        for (let i = 0; i < 12; i++) {
          const point = (j) => [0.341 * cos((j * PI) / 6), h + 1.457 + 0.341 * sin((j * PI) / 6), -0.179]
          rod(point(i), point(i + 1), 0.013, brass)
          oval(...point(i), 0.047, 0.047, 0.047, brass, 4)
        }
    } else {
      cylinder(0, 1.548, 0, 0.234, 0.291, 0.097, edge)
      oval(0, 1.776, 0, 0.178, 0.233, 0.178, bronze)
    }
    for (let i = 0; i < 4; i++) {
      const a = (i * PI) / 2,
        outward = (r, y) => [cos(a) * r, y, sin(a) * r]
      rod(outward(0.25, 1.41), outward(0.507, 1.41), 0.065, bronze, 8)
      rod(outward(0.443, 1.41), outward(0.494, 1.41), 0.078, brass, 8)
      const jet = (t) => outward(0.502 + t * (radius * 0.627 - 0.502), 1.405 - 0.736 * t * t)
      for (let k = 0; k < 7; k++) rod(jet(k / 7), jet((k + 1) / 7), 0.024, k % 2 ? 0xa9d9d4 : 0xd9fbff, 4)
      splashes.push([...p(...outward(radius * 0.627, 0.699)), rand()])
    }
  }

  function bench(x, z) {
    // Face the closest mapped path.
    let nearest = Infinity,
      angle = 0
    for (const { points } of data.streets)
      for (let i = 1; i < points.length; i++) {
        const [a, b] = points[i - 1],
          [u, v] = points[i]
        const dx = u - a,
          dz = v - b
        const t = T.MathUtils.clamp(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz), 0, 1)
        const d = (a + t * dx - x) ** 2 + (b + t * dz - z) ** 2
        if (d >= nearest || !Number.isFinite(d)) continue
        nearest = d
        angle = Math.atan2(dz, dx) + ((z - b) * dx > (x - a) * dz ? PI : 0)
      }
    const { box, block } = frame(x, z, angle)
    for (const s of signs) {
      box(s * 0.672, 0.176, 0, 0.159, 0.524, 0.43, dark)
      box(s * 0.672, 0.641, -0.207, 0.083, 0.614, 0.086, dark)
      box(0, 0.453, s * 0.12, 1.967, 0.083, 0.226, pine)
      box(0, 0.761 + s * 0.084, -0.175, 1.94, 0.137, 0.063, oak)
    }
    for (const u of [-0.61, 0, 0.61]) block(u, 0, 0.333)
  }

  for (const {
    point: [x, z],
    tags,
  } of data.pois) {
    if (Math.abs(x) > 252 || z < -170 || z > 299) continue
    if (tags.amenity === 'fountain' || tags.name === 'Sigmundsbrunnen') fountain(x, z, tags.name)
    if (tags.amenity === 'bench' && z > -140 && z < 150) bench(x, z)
  }

  // Keep the streets through Oberer Stadtplatz open around the stalls.
  stall(-7, 10, PI + 0.079, 'produce', 0xbd302b)
  stall(-2, 10.48, PI + 0.079, 'bread', 0x2d7566)
  stall(7, -5.5, 0.148, 'pottery', 0xb72d2e)
  stall(-1459, 11.4, 1.22, 'bread', 0xb53220)
  stall(-1459, 16.9, 1.65, 'pottery', 0x2d7566)
  stall(-1440, -12.2, -1.23, 'produce', 0xbd302b)
  cart(-1441.2, 28.6, -0.23)
  cart(-1518, 5.6, -1.64)
  cart(14, -5, 1.69)
  cart(2, 281, -2.16)
  for (const [x, z] of [
    [-10.12, 9.37],
    [12, 9],
    [-21, 95],
    [149, 56],
    [-12.7, 281.84],
  ]) {
    for (const [dx, dz, scale] of [
      [0, 0, 1],
      [0.617, 0.374, 0.84],
      [-0.056, 0.72, 0.72],
    ]) {
      const f = frame(x + dx, z + dz)
      barrel(f, 0, 0, 0, scale)
      f.block(0, 0, 0.372 * scale)
    }
  }
  const stonePbr = pbrSet('stone')
  batch.mesh(group, stonePbr.map, true, {
    side: T.DoubleSide,
    normalMap: stonePbr.normalMap,
    roughnessMap: stonePbr.roughnessMap,
    normalScale: new T.Vector2(0.55, 0.55),
    roughness: 0.78,
    metalness: 0.08,
  })

  const rings = new T.InstancedMesh(
    new T.RingGeometry(0.925, 1, 12).rotateX(-PI / 2),
    new T.MeshBasicMaterial({ color: 0xb8faf2, transparent: true, opacity: 0.6, depthWrite: false }),
    splashes.length * 2
  )
  const matrix = new T.Matrix4()
  rings.instanceMatrix.setUsage(T.DynamicDrawUsage)
  group.add(rings)
  function update(timeSeconds) {
    splashes.forEach(([x, y, z, offset], i) => {
      for (let j = 0; j < 2; j++) {
        const r = 0.041 + 0.217 * ((timeSeconds * 0.949 + offset + j * 0.5) % 1)
        rings.setMatrixAt(2 * i + j, matrix.makeScale(r, 1, r).setPosition(x, y, z))
      }
    })
    rings.instanceMatrix.needsUpdate = true
  }
  update(0)
  return { group, obstacles, update }
}
