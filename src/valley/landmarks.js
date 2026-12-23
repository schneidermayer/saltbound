import * as THREE from 'three'
import { random, triangles } from './geometry.js'
import { pbrSet } from './pbr.js'

// Dimensions are in metres. The site plans follow the OSM data in hall.json.
// Roof sections, decoration and colours are interpretations of the present skyline.
const pi = Math.PI
const ivory = 0xffefd7,
  plaster = 0xf3ddbb,
  ashlar = 0xc3aa8a,
  trim = 0xfff6df
const gold = 0xffbf4b,
  bronze = 0x855627,
  iron = 0x393735,
  timber = 0x744430
const glass = 0x384750,
  dark = 0x2d2929,
  lead = 0x645d56,
  slate = 0x454947
const copper = 0x578477,
  patina = 0x81ad91,
  seam = 0x355d56,
  red = 0xa44c39
const mirror = [-1, 1]

// Build a single vertex-coloured mesh per site, including the small mouldings.
// In a facade's local frame +z points out of the building, y is always up.
export class Builder {
  constructor() {
    this.positions = []
    this.colors = []
    this.smoothNormals = []
    this.frame = [0, 0, 1, 0]
    this.tint = new THREE.Color()
  }
  at(x, z, angle, draw) {
    const old = this.frame
    const [ox, oz, c, s] = old
    const co = Math.cos(angle),
      si = Math.sin(angle)
    this.frame = [ox + c * x - s * z, oz + s * x + c * z, c * co - s * si, s * co + c * si]
    draw()
    this.frame = old
  }
  heightScale(factor, draw) {
    const first = this.positions.length
    draw()
    for (let i = first + 1; i < this.positions.length; i += 3) this.positions[i] *= factor
  }
  face(color, ...vertices) {
    const [ox, oz, c, s] = this.frame
    const { r, g, b } = this.tint.set(color)
    for (let i = 2; i < vertices.length; i++) {
      for (const [x, y, z] of [vertices[0], vertices[i - 1], vertices[i]]) {
        this.positions.push(ox + c * x - s * z, y, oz + s * x + c * z)
        this.colors.push(r, g, b)
        this.smoothNormals.push(NaN, NaN, NaN)
      }
    }
  }
  panel(color, x, y, z, w, h) {
    this.face(color, [x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z])
  }
  box(color, x, y, z, w, h, d) {
    const ring = [
      [x - w / 2, z - d / 2],
      [x + w / 2, z - d / 2],
      [x + w / 2, z + d / 2],
      [x - w / 2, z + d / 2],
    ]
    this.walls(color, ring, y, y + h)
    this.face(color, ...ring.map(([a, b]) => [a, y + h, b]).reverse())
    this.face(color, ...ring.map(([a, b]) => [a, y, b]))
  }
  walls(color, ring, low, high) {
    for (let i = 0; i < ring.length; i++) {
      const [x, z] = ring[i],
        [a, b] = ring[(i + 1) % ring.length]
      this.face(color, [x, low, z], [x, high, z], [a, high, b], [a, low, b])
    }
  }
  plan({ outer, holes = [] }, low, high, color, roof, floor) {
    for (const ring of [outer, ...holes]) this.walls(color, ring, low, high)
    for (const tri of triangles({ outer, holes })) {
      const level = (y) => tri.map(([x, z]) => [x, y, z])
      if (roof) this.face(roof, ...level(high))
      if (floor) this.face(floor, ...level(low))
    }
  }
  passage(building, opening, height, color, roof) {
    for (const part of building.parts) this.plan(part, -5, opening, color)
    this.plan(building, opening, height, color, roof, ashlar)
  }
  // Polygonal lathe around y. The first side faces +z. Smooth radial normals for curved domes/towers (sides >= 8).
  spin(color, sides, profile) {
    const angles = Array.from({ length: sides }, (_, i) => ((2 * i - 1) * pi) / sides)
    const ring = (radius, y) => angles.map((a) => [Math.sin(a) * radius, y, Math.cos(a) * radius])
    const smooth = sides >= 8
    const [ox, oz, c, s] = this.frame
    const pushSmoothFace = (col, verts, norms) => {
      const { r, g, b } = this.tint.set(col)
      for (let i = 2; i < verts.length; i++) {
        for (const k of [0, i - 1, i]) {
          const [x, y, z] = verts[k]
          const [nx, ny, nz] = norms[k]
          this.positions.push(ox + c * x - s * z, y, oz + s * x + c * z)
          this.colors.push(r, g, b)
          this.smoothNormals.push(c * nx - s * nz, ny, s * nx + c * nz)
        }
      }
    }
    let last, lastY, lastR
    for (let idx = 0; idx < profile.length; idx++) {
      const [y, r, band] = profile[idx]
      const current = ring(r, y)
      if (last) {
        if (smooth) {
          const dy = y - lastY
          const dr = r - lastR
          const len = Math.hypot(dy, dr) || 1
          const radN = dy / len
          const upN = -dr / len
          const ringNorm = (i) => [Math.sin(angles[i]) * radN, upN, Math.cos(angles[i]) * radN]
          for (let i = 0; i < sides; i++) {
            const j = (i + 1) % sides
            const ni = ringNorm(i),
              nj = ringNorm(j)
            if (r) pushSmoothFace(band || color, [last[i], last[j], current[j], current[i]], [ni, nj, nj, ni])
            else pushSmoothFace(band || color, [last[i], last[j], current[j]], [ni, nj, [0, 1, 0]])
          }
        } else {
          for (let i = 0; i < sides; i++) {
            const j = (i + 1) % sides
            this.face(band || color, last[i], last[j], current[j], ...(r ? [current[i]] : []))
          }
        }
      }
      last = current
      lastY = y
      lastR = r
    }
    if (profile.at(-1)[1]) this.face(color, ...last)
  }
  around(sides, radius, draw) {
    const d = radius * Math.cos(pi / sides)
    for (let i = 0; i < sides; i++) {
      const a = (i * 2 * pi) / sides
      this.at(-Math.sin(a) * d, Math.cos(a) * d, a, () => draw(i))
    }
  }
  disk(color, x, y, z, r, ry = r) {
    const n = r < 0.2 ? 8 : r < 0.6 ? 14 : 24
    this.face(
      color,
      ...Array.from({ length: n }, (_, i) => [
        x + Math.cos((2 * i * pi) / n) * r,
        y + Math.sin((2 * i * pi) / n) * ry,
        z,
      ])
    )
  }
  arch(color, x, y, z, w, h, pointed = false) {
    const rise = Math.min(pointed ? w * 0.8 : w / 2, h * 0.75)
    const base = y + h - rise
    const top = Array.from({ length: 13 }, (_, i) => {
      const t = (i * pi) / 12
      const u = Math.cos(t)
      return [x + (u * w) / 2, base + rise * (pointed ? Math.sqrt(1 - Math.abs(u)) : Math.sin(t)), z]
    })
    this.face(color, [x - w / 2, y, z], [x + w / 2, y, z], ...top)
  }
  lancet(x, y, w, h, pointed = true) {
    this.arch(ashlar, x, y - 0.16, 0.035, w + 0.58, h + 0.56, pointed)
    this.arch(trim, x, y - 0.06, 0.055, w + 0.26, h + 0.25, pointed)
    this.arch(glass, x, y, 0.08, w, h, pointed)
    this.box(ashlar, x, y - 0.29, 0.12, w + 0.68, 0.24, 0.35)
    this.panel(ashlar, x, y, 0.1, 0.11, h - 0.04)
    const top = h - (pointed ? w * 0.65 : w * 0.35)
    for (const s of mirror) this.panel(ashlar, x + s * w * 0.25, y, 0.1, 0.065, top + 0.15)
    for (let i = 1; i < top; i += 1.3) this.panel(lead, x, y + i, 0.11, w, 0.075)
    if (pointed) {
      this.disk(ashlar, x, y + h - w * 0.36, 0.12, w * 0.17)
      this.disk(glass, x, y + h - w * 0.36, 0.13, w * 0.116)
    }
  }
  portal(x, w, h, pointed = false) {
    this.arch(ashlar, x, -0.5, 0.04, w + 0.8, h + 1.05, pointed)
    this.arch(dark, x, -0.5, 0.07, w + 0.25, h + 0.64, pointed)
    this.arch(timber, x, -0.5, 0.1, w, h + 0.5, pointed)
    this.panel(iron, x, -0.5, 0.13, 0.06, h + 0.5)
    for (const s of mirror) {
      for (const level of [0.18, 0.47]) {
        this.panel(bronze, x + s * w * 0.24, level * h, 0.13, w * 0.34, h * 0.24)
        this.panel(timber, x + s * w * 0.24, level * h + 0.07, 0.14, w * 0.29, h * 0.24 - 0.14)
      }
      this.disk(gold, x + s * 0.16, 1.15, 0.18, 0.075)
    }
  }
  // A steep, seamed metal roof with its ridge along the local x axis.
  gable(x0, x1, z, width, eaves, ridge, wall, roof, edge, divisions = 0) {
    for (const x of [x0, x1]) {
      this.face(wall, [x, eaves, z - width / 2], [x, eaves, z + width / 2], [x, ridge, z])
    }
    for (const s of mirror) {
      const end = z + s * (width / 2 + 0.24),
        start = x0 - 0.2,
        finish = x1 + 0.2
      this.face(roof, [start, ridge, z], [finish, ridge, z], [finish, eaves - 0.26, end], [start, eaves - 0.26, end])
      this.box(edge, (x1 + x0) / 2, eaves - 0.42, end, finish - start, 0.27, 0.25)
      for (let i = 0; i <= divisions && divisions; i++) {
        const x = start + ((finish - start) * i) / divisions
        this.face(
          edge,
          [x - 0.034, ridge + 0.07, z],
          [x + 0.034, ridge + 0.07, z],
          [x + 0.034, eaves - 0.18, end],
          [x - 0.034, eaves - 0.18, end]
        )
      }
    }
    this.box(edge, (x0 + x1) / 2, ridge - 0.08, z, x1 - x0 + 0.62, 0.25, 0.25)
  }
  cross(y, scale = 1) {
    this.box(gold, 0, y, 0, 0.14 * scale, 2.4 * scale, 0.14 * scale)
    this.box(gold, 0, y + 1.5 * scale, 0, 1.45 * scale, 0.14 * scale, 0.14 * scale)
    this.spin(gold, 10, [
      [y, 0.08 * scale],
      [y + 0.21 * scale, 0.32 * scale],
      [y + 0.41 * scale, 0.29 * scale],
      [y + 0.56 * scale, 0],
    ])
  }
  clock(y, r) {
    this.disk(bronze, 0, y, 0.1, r * 1.14)
    this.disk(gold, 0, y, 0.12, r * 1.04)
    this.disk(ivory, 0, y, 0.14, r * 0.92)
    for (let i = 0; i < 12; i++) {
      const a = (i * pi) / 6
      this.disk(iron, r * 0.76 * Math.sin(a), y + r * 0.76 * Math.cos(a), 0.16, r * (i % 3 ? 0.048 : 0.078))
    }
    this.face(iron, [-0.06, y - 0.08, 0.18], [-0.65 * r, y + 0.45 * r, 0.18], [0.065, y + 0.07, 0.18])
    this.face(iron, [0.05, y - 0.08, 0.19], [0.48 * r, y + 0.22 * r, 0.19], [-0.08, y + 0.08, 0.19])
    this.disk(bronze, 0, y, 0.21, 0.115)
  }
  mesh(material) {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3))
    geo.computeVertexNormals()
    const { position, normal } = geo.attributes
    for (let i = 0; i < position.count; i++) {
      const nx = this.smoothNormals[i * 3]
      if (Number.isFinite(nx)) normal.setXYZ(i, nx, this.smoothNormals[i * 3 + 1], this.smoothNormals[i * 3 + 2])
    }
    normal.needsUpdate = true
    // Project the limewash grain in metres, including steep and pitched faces.
    const uv = new Float32Array(position.count * 2)
    for (let i = 0; i < position.count; i++) {
      const x = Math.abs(normal.getX(i)),
        y = Math.abs(normal.getY(i)),
        z = Math.abs(normal.getZ(i))
      uv[i * 2] = (x > z && x > y ? position.getZ(i) : position.getX(i)) / 5
      uv[i * 2 + 1] = (y > x && y > z ? position.getZ(i) : position.getY(i)) / 5
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    const mesh = new THREE.Mesh(geo, material)
    mesh.castShadow = mesh.receiveShadow = true
    return mesh
  }
}

function pfarrturm(b) {
  b.box(plaster, 0, -4, 0, 8.85, 42.7, 8.2)
  b.box(ashlar, 0, 0, 0, 8.95, 13, 8.3)
  for (const y of [13, 20, 29.8, 37.6, 38.2]) {
    const overhang = y > 37 ? 1 : 0.35
    b.box(y === 37.6 ? lead : ivory, 0, y, 0, 8.85 + overhang, 0.34, 8.2 + overhang)
  }
  for (let i = 0; i < 4; i++) {
    const z = i % 2 ? 4.425 : 4.1
    const w = i % 2 ? 8.2 : 8.85
    b.at(-Math.sin((i * pi) / 2) * z, Math.cos((i * pi) / 2) * z, (i * pi) / 2, () => {
      for (const s of mirror) {
        b.box(ivory, s * (w / 2 - 0.49), 13, 0.025, 0.79, 24.5, 0.23)
        b.arch(ashlar, s * 0.86, 30.2, 0.03, 1.76, 4.4)
        b.arch(dark, s * 0.86, 30.2, 0.06, 1.33, 4.12)
        for (let j = 0; j < 7; j++) b.panel(lead, s * 0.86, 30.5 + 0.45 * j, 0.11, 1.33, 0.092)
      }
      b.panel(iron, 0, 14.2, 0.08, 0.28, 2.15)
      b.panel(lead, 0, 22.6, 0.035, 4.45, 4.55)
      b.panel(trim, 0, 22.84, 0.06, 4, 4.04)
      b.clock(24.85, 1.78)
      b.disk(ashlar, 0, 35.63, 0.045, 0.58)
      b.disk(gold, 0, 35.63, 0.06, 0.36)
      b.face(lead, [-w / 2 - 0.44, 38.56, 0.36], [w / 2 + 0.44, 38.56, 0.36], [0, 40, 0.36])
      b.face(ivory, [-w / 2, 38.56, 0.4], [w / 2, 38.56, 0.4], [0, 39.77, 0.4])
    })
  }
  b.spin(ivory, 8, [
    [38.3, 4.7],
    [39, 4.7],
    [39.35, 4.45, ashlar],
    [45, 4.45],
    [45.5, 4.85],
    [45.82, 4.85, lead],
  ])
  b.around(8, 4.45, (i) => {
    if (i % 2) b.arch(glass, 0, 40.5, 0.055, 1.12, 2.75)
    else b.clock(42.15, 1.44)
    for (const s of mirror) b.box(ashlar, s * 1.54, 39.74, 0.06, 0.21, 5.25, 0.25)
    b.box(iron, 0, 40, 0.32, 3.8, 0.11, 0.11)
    for (let j = -4; j <= 4; j++) b.panel(iron, j * 0.4, 39.1, 0.32, 0.052, 0.89)
  })
  b.spin(copper, 24, [
    [45.8, 4.35],
    [46.4, 4.48, seam],
    [47.4, 5.16],
    [48.7, 5.57],
    [49.9, 5.49],
    [51.1, 4.96, patina],
    [52, 3.85],
    [52.65, 2.54],
    [53, 2.52, seam],
  ])
  b.spin(dark, 12, [
    [52.85, 1.66],
    [57.45, 1.66],
  ])
  b.around(8, 2.4, () => {
    b.box(copper, 0.91, 53, 0, 0.32, 4.35, 0.31)
    b.box(patina, 0.91, 53, 0, 0.47, 0.54, 0.43)
    b.box(patina, 0.91, 56.78, 0, 0.47, 0.55, 0.44)
  })
  b.spin(copper, 16, [
    [56.95, 2.5],
    [57.25, 2.74, seam],
    [57.6, 2.44],
    [58.5, 2.91],
    [59.4, 2.78],
    [60.34, 2.1, patina],
    [60.94, 1.1],
    [61.25, 0.87],
    [64.8, 0.09, seam],
  ])
  b.cross(64.7)
}

function nikolaus(b) {
  // The axis of the Gothic choir is offset to the south of the nave.
  b.box(ivory, 0, -5, 0, 39.3, 24.6, 24.6)
  b.box(ashlar, 0, -5, 0, 39.65, 6, 24.92)
  b.box(plaster, 0, 18.86, 0, 39.7, 0.76, 25)
  b.gable(-19.65, 19.65, 0, 24.6, 19.6, 36.8, ivory, copper, seam, 34)
  for (const s of mirror) {
    b.at(0, s * 12.3, s === 1 ? 0 : pi, () => {
      for (let i = -2; i < 2; i++) b.lancet((i + 0.5) * 9.42, 5.25, 2.45, 11.44)
      for (let i = -2; i <= 2; i++) {
        const base = i === 0 ? 5 : -3
        b.box(plaster, i * 9.42, base, 0.18, 0.62, 18.8 - base, 0.66)
        if (i !== 0) b.box(ashlar, i * 9.42, 2, 0.22, 0.85, 0.39, 0.78)
        b.box(ashlar, i * 9.42, 12.68, 0.22, 0.8, 0.26, 0.78)
      }
      b.at(0, 0.19, 0, () => b.portal(0, 2.5, 3.8, true))
    })
    for (const y of [25.1, 30.6]) b.box(seam, 0, y, s * (36.8 - y) * 0.735, 39.75, 0.15, 0.25)
    for (const x of [-19.45, 19.45])
      b.at(x, s * 11.82, 0, () => {
        b.spin(ashlar, 6, [
          [18.8, 0.58],
          [20.45, 0.47],
          [22.3, 0],
        ])
      })
  }
  const choir = [
    [18, -2.16],
    [32.9, -2.16],
    [36.65, 1.6],
    [36.65, 7.4],
    [32.8, 11.5],
    [18, 11.5],
  ]
  b.plan({ outer: choir }, -4, 20.25, ivory)
  for (let i = 0; i < 5; i++) {
    const [x, z] = choir[i],
      [x1, z1] = choir[i + 1]
    const len = Math.hypot(x1 - x, z1 - z)
    b.at((x + x1) / 2, (z + z1) / 2, Math.atan2(z1 - z, x1 - x) + pi, () => {
      if (i === 4) {
        for (const dx of [-5, 0, 5]) b.lancet(dx, 3.6, 2.86, 13.89)
      } else if (i !== 0) b.lancet(0, 3.6, 2.95, 13.89)
      b.box(lead, 0, 19.54, 0, len + 0.28, 0.72, 0.44)
      b.box(ashlar, 0, -3, 0.025, len, 3.9, 0.36)
      b.box(plaster, len / 2, -3, 0, 0.58, 22.7, 0.7)
    })
    const top = [29.5, 30.75, 4.65]
    const start = [x, 20.25, z],
      end = [x1, 20.25, z1]
    const ridge = [18, 30.75, 4.65]
    b.face(copper, start, end, ...(i === 4 ? [ridge, top] : i === 0 ? [top, ridge] : [top]))
    for (let j = 0; j < Math.ceil(len); j++) {
      const f = j / Math.ceil(len)
      const roof = i === 0 ? 18 + 11.5 * f : i === 4 ? 29.5 - 11.5 * f : 29.5
      const p = x + (x1 - x) * f,
        q = z + (z1 - z) * f
      b.face(
        seam,
        [p - 0.04, 20.38, q - 0.04],
        [p + 0.04, 20.38, q + 0.04],
        [roof + 0.04, 30.88, 4.69],
        [roof - 0.04, 30.88, 4.61]
      )
    }
  }
  b.at(29.5, 4.65, 0, () => b.cross(30.72, 0.76))
  b.box(ivory, 25.9, -4, -6.32, 13.6, 18.4, 8.7)
  b.gable(19.2, 32.7, -6.32, 8.7, 14.4, 19.7, ivory, copper, seam, 13)
  b.at(32.7, -6.32, -pi / 2, () => {
    b.lancet(0, 7.5, 1.5, 4.65)
    b.portal(0, 2.12, 3.94)
  })
  b.at(22.42, -7.7, 0, () => pfarrturm(b))

  const porch = [
    [-18, -5.7],
    [-24.4, -5.5],
    [-28, -1.8],
    [-28, 3.3],
    [-24.5, 6.6],
    [-18, 6.6],
  ]
  b.plan({ outer: porch }, -4, 14.55, ivory)
  for (let i = 0; i < 5; i++) {
    const [x, z] = porch[i],
      [x1, z1] = porch[i + 1]
    b.face(copper, [x, 14.55, z], [x1, 14.55, z1], [-19.5, 23, 0.5])
    b.at((x + x1) / 2, (z + z1) / 2, Math.atan2(z1 - z, x1 - x), () => {
      b.lancet(0, 7.6, 1.62, 5.03)
      if (i > 0 && i < 4) b.portal(0, 2.7, 5, true)
    })
  }
  b.at(-19.6, 0, pi / 2, () => b.lancet(0, 26, 1.46, 5.6))
  b.at(-19.6, 0, 0, () => b.cross(36.8, 0.8))
}

function windowFrame(b, x, y, w = 1.1, h = 1.74, frame = ashlar) {
  b.panel(frame, x, y - 0.14, 0.035, w + 0.34, h + 0.32)
  b.panel(glass, x, y, 0.06, w, h)
  b.panel(frame, x, y, 0.085, 0.075, h)
  b.panel(frame, x, y + h * 0.54, 0.1, w, 0.075)
  b.box(frame, x, y - 0.16, 0.09, w + 0.45, 0.15, 0.23)
}

function eachWall(b, ring, draw) {
  const edges = ring.map(([x, z], i) => [x, z, ...ring[(i + 1) % ring.length]])
  const positive = edges.reduce((a, [x, z, u, v]) => a + x * v - u * z, 0) > 0
  for (const [x, z, u, v] of edges) {
    const length = Math.hypot(u - x, v - z)
    const mx = (x + u) / 2,
      mz = (z + v) / 2
    b.at(mx, mz, Math.atan2(v - z, u - x) + (positive ? pi : 0), () => draw(length, mx, mz))
  }
}

function openArch(b, radius, height, color) {
  for (const s of mirror) b.box(color, s * (radius + 0.21), -1, 0, 0.42, height + 1, 0.32)
  const point = (a, r, z) => [Math.cos(a) * r, height + Math.sin(a) * r, z]
  for (let i = 0; i < 16; i++) {
    const a = (pi * i) / 16,
      c = (pi * (i + 1)) / 16
    const l = point(a, radius, 0.16),
      r = point(c, radius, 0.16)
    b.face(color, l, r, point(c, radius + 0.43, 0.16), point(a, radius + 0.43, 0.16))
    b.face(ashlar, l, r, point(c, radius, -0.39), point(a, radius, -0.39))
    b.face(
      ivory,
      point(a, radius, 0.08),
      point(c, radius, 0.08),
      [r[0], height + radius + 0.12, 0.08],
      [l[0], height + radius + 0.12, 0.08]
    )
  }
}

function stadtplatz(b, shop, arcade, josef) {
  const blush = 0xf0b3a5
  b.passage(shop, 4.4, 4.7, ivory, red)
  b.plan(arcade, -4, 4.84, ivory, slate)
  for (const building of [shop, arcade])
    eachWall(b, building.outer, (length, x, z) => {
      if (length < 3.1 || (x > -20 && z > 8 && z < 14.5)) return
      const n = Math.max(1, Math.floor(length / 3))
      for (let i = 0; i < n; i++) {
        const dx = ((i + 0.5) / n - 0.5) * length
        b.arch(ashlar, dx, -1, 0.035, 2.4, 4.34)
        b.arch(timber, dx, -1, 0.07, 2.08, 4.15)
        b.arch(glass, dx, 0.25, 0.1, 1.82, 2.68)
        b.panel(timber, dx, 0.24, 0.14, 0.12, 2.67)
        b.panel(timber, dx, 2, 0.14, 1.98, 0.12)
      }
      b.box(lead, 0, 4.21, 0.13, length, 0.17, 0.4)
      b.box(ashlar, 0, 3.98, 0.1, length, 0.21, 0.26)
    })
  // Arched stair passage tucked between the shops under the chapel.
  b.at(-14.59, 12.12, -1.89, () => {
    b.box(blush, 0, 4.44, -0.69, 4.17, 1.25, 1.48)
    for (const s of mirror) {
      b.box(trim, s * 1.72, -1, 0.18, 0.48, 6.51, 0.5)
      b.box(ashlar, s * 1.72, -1, 0.19, 0.68, 1.55, 0.61)
      b.box(ashlar, s * 1.72, 3.13, 0.19, 0.64, 0.26, 0.61)
    }
    b.box(trim, 0, 5.48, -0.38, 4.58, 0.33, 1.57)
    openArch(b, 1.21, 3.23, plaster)
    b.arch(blush, 0, 5.76, 0.03, 3.82, 1.32)
    b.arch(trim, 0, 5.76, 0.06, 2.05, 1.89)
    b.arch(blush, 0, 5.76, 0.08, 1.76, 1.76)
    b.arch(lead, 0, 5.86, 0.13, 0.93, 1.42)
    b.disk(gold, 0, 6.72, 0.16, 0.28)
    b.face(ivory, [-0.27, 5.94, 0.18], [0.26, 5.94, 0.18], [0.13, 6.61, 0.18], [-0.13, 6.61, 0.18])
    b.cross(7.43, 0.53)
  })
  b.plan(josef, -3, 9.3, blush, slate)
  eachWall(b, josef.outer, (length) => {
    b.box(ivory, 0, 8.85, 0.13, length + 0.15, 0.31, 0.3)
    b.box(lead, 0, 9.14, 0.11, length + 0.28, 0.22, 0.46)
    if (length > 3.7) b.lancet(0, 5.91, 1.12, 2.17, false)
  })
  b.at(-28.5, 4.13, 0, () => {
    b.spin(slate, 10, [
      [9.3, 4.88],
      [10.78, 3.18],
    ])
    b.spin(blush, 10, [
      [10.75, 3.15],
      [11.98, 3.15],
      [12.25, 3.39, trim],
      [14.5, 0, slate],
    ])
    b.around(10, 3.15, () => b.arch(glass, 0, 11, 0.05, 0.79, 0.79))
  })
  b.at(-22.16, 7.23, -0.76, () => {
    b.box(blush, 0, 4, 0, 1.77, 7.33, 1.77)
    b.spin(ashlar, 8, [
      [10.9, 1.36],
      [11.2, 1.53],
      [11.52, 1.18, slate],
      [13.62, 1.18, trim],
    ])
    b.around(8, 1.18, () => b.arch(dark, 0, 11.63, 0.045, 0.58, 1.56))
    b.spin(copper, 12, [
      [13.6, 1.33],
      [14.28, 1.58],
      [14.89, 1.21],
      [15.23, 0.68],
      [16.32, 0.68, ivory],
      [16.68, 0.89],
      [17.22, 0.68],
      [17.55, 0.27],
      [19, 0.05, seam],
    ])
    b.cross(18.9, 0.45)
  })
}

function rathaus(b) {
  b.box(plaster, 0, -4, 0, 17.7, 17.9, 19.5)
  b.gable(-8.85, 8.85, 0, 19.5, 13.9, 23.12, plaster, 0x966147, 0x734937, 24)
  for (let i = 0; i < 4; i++) {
    const a = (i * pi) / 2,
      d = i % 2 ? 8.85 : 9.75
    b.at(-Math.sin(a) * d, Math.cos(a) * d, a, () => {
      for (let j = -2; j <= 2; j++) {
        const x = j * 3.48
        if (j || i % 2) windowFrame(b, x, 1.47, 1.31, 1.98)
        else b.portal(0, 3.75, 4.03, true)
        windowFrame(b, x, 6.14, 1.34, 2, trim)
        windowFrame(b, x, 10.06, 1.37, 2.18, timber)
        for (const s of mirror) {
          b.panel(0x922f35, x + s * 1.12, 9.97, 0.11, 0.73, 2.31)
          b.panel(ivory, x + s * 1.12, 10.72, 0.13, 0.73, 0.81)
        }
        b.box(timber, x, 9.91, 0.24, 1.72, 0.22, 0.44)
        b.box(0x566338, x, 10.07, 0.26, 1.77, 0.16, 0.41)
        for (let k = -2; k <= 2; k++) b.disk(k % 2 ? 0xb33139 : 0xe66157, x + k * 0.31, 10.17, 0.48, 0.16)
      }
      b.box(ashlar, 0, 4.92, 0, 17.96, 0.28, 0.36)
      b.box(lead, 0, 13.61, 0, 17.96, 0.23, 0.44)
      if (i % 2) {
        for (let j = -1; j <= 1; j++) windowFrame(b, j * 3.45, 15.46, 1.27, 1.63)
        b.disk(ashlar, 0, 19.64, 0.06, 0.71)
        b.disk(glass, 0, 19.64, 0.08, 0.54)
      } else {
        for (let j = -1; j <= 1; j++) {
          b.at(j * 4.85, -1.58, 0, () => {
            b.box(ivory, 0, 15, -1.02, 1.93, 2.02, 2.04)
            b.panel(glass, 0, 15.38, 0.05, 1.22, 1.16)
            b.at(0, 0, pi / 2, () => b.gable(-2.12, 0.08, 0, 1.94, 17, 17.96, ivory, 0x966147, lead))
          })
        }
      }
    })
  }
}

// Sculpted west / north fronts of the two churches around Stiftsplatz.
function stiftsFront(b, jesuit) {
  const frame = jesuit ? 0x997e67 : 0xc1aa96
  b.box(ivory, 0, -3, -0.24, 16.3, 20.42, 0.51)
  for (const y of jesuit ? [10.4, 16.52, 17.3] : [16.52, 17.3]) b.box(frame, 0, y, 0.09, 16.71, 0.32, 0.49)
  for (const s of mirror) {
    b.box(frame, s * 7.61, -2, 0.06, 0.48, 18.55, 0.38)
    b.box(ashlar, s * 7.61, -2, 0.12, 0.77, 4, 0.63)
    if (jesuit) {
      for (const y of [2.67, 9.14]) {
        b.disk(frame, s * 4.26, y, 0.41, 1.24)
        b.disk(glass, s * 4.26, y, 0.43, 1.06)
        b.arch(frame, s * 4.26, y, 0.42, 2.48, 4.63)
        b.arch(glass, s * 4.26, y, 0.44, 2.12, 4.44)
        b.panel(lead, s * 4.26, y - 0.98, 0.46, 0.115, 5.36)
        for (const h of [1, 2.65]) b.panel(lead, s * 4.26, y + h, 0.46, 2.12, 0.1)
      }
    } else {
      b.box(frame, s * 2.39, 0, 0.07, 0.45, 16.52, 0.32)
      b.lancet(s * 4.81, 7.32, 1.56, 3.38, false)
      b.lancet(s * 4.81, 12.32, 1.56, 2.58, false)
      b.disk(frame, s * 4.81, 3.09, 0.07, 1.09)
      b.disk(glass, s * 4.81, 3.09, 0.09, 0.83)
      b.disk(frame, s * 4.81, 4.87, 0.07, 0.98)
      b.disk(plaster, s * 4.81, 4.87, 0.09, 0.68)
    }
    b.box(frame, s * 1.81, -2, 0.39, 0.39, 7.15, 0.84)
    b.box(ashlar, s * 1.81, 4.48, 0.46, 0.59, 0.56, 0.89)
    // Swept gable shoulders.
    const curve = jesuit
      ? [
          [8.11, 17.47],
          [7.28, 18.7],
          [7.11, 20.6],
          [6.27, 21.88],
          [4.23, 22.17],
          [2.65, 23.08],
          [2.02, 24.68],
          [1.28, 25.79],
          [0, 26.35],
        ]
      : [
          [8.11, 17.47],
          [6.75, 18.72],
          [5.3, 19.1],
          [4.92, 21.36],
          [3.32, 22.08],
          [2.4, 22.78],
          [2.17, 25.19],
          [1.24, 25.21],
          [0.72, 26.38],
          [0, 26.51],
        ]
    for (let i = 0; i < curve.length - 1; i++) {
      const [x, y] = curve[i],
        [u, v] = curve[i + 1]
      b.face(ivory, [x * s, 17.4, 0.03], [u * s, 17.4, 0.03], [u * s, v, 0.03], [x * s, y, 0.03])
      b.face(frame, [x * s, y, 0.14], [u * s, v, 0.14], [u * s, v - 0.24, 0.14], [x * s, y - 0.24, 0.14])
      b.face(slate, [x * s, y, 0.14], [u * s, v, 0.14], [u * s, v, -0.72], [x * s, y, -0.72])
    }
    if (jesuit) {
      b.disk(frame, s * 5.61, 19.92, 0.1, 1.34)
      b.disk(plaster, s * 5.61, 19.92, 0.13, 1.11)
      b.disk(frame, s * 5.61, 19.92, 0.15, 0.74)
      b.disk(ivory, s * 5.61, 19.92, 0.18, 0.51)
      b.at(0, 0.08, 0, () => b.lancet(s * 2.88, 18.57, 1.05, 2.17, false))
    } else {
      b.at(0, 0.08, 0, () => b.lancet(s * 3.56, 18.31, 1.39, 2.8, false))
      b.box(frame, s * 1.96, 17.5, 0, 0.34, 7.3, 0.51)
      b.box(frame, s * 3.56, 21.36, 0.1, 2.28, 0.25, 0.5)
    }
  }
  b.portal(0, 2.53, 4.72)
  b.box(frame, 0, 4.99, 0.27, 4.72, 0.41, 1.31)
  b.face(frame, [-2.38, 5.38, 0.34], [2.38, 5.38, 0.34], [0, 6.74, 0.34])
  b.face(plaster, [-1.85, 5.38, 0.37], [1.85, 5.38, 0.37], [0, 6.39, 0.37])
  if (jesuit) {
    b.arch(frame, 0, 6.46, 0.38, 2.44, 8.31)
    b.arch(glass, 0, 6.65, 0.4, 1.96, 7.76)
    b.panel(ashlar, 0, 6.65, 0.43, 0.09, 7.75)
    b.panel(ashlar, 0, 10.51, 0.45, 2.15, 0.15)
    b.disk(gold, 0, 15.65, 0.22, 0.51)
  } else {
    b.lancet(0, 7.32, 1.73, 3.38, false)
    b.lancet(0, 11.86, 1.64, 4.21, false)
    b.disk(frame, 0, 14, 0.14, 1.4)
    b.disk(glass, 0, 14, 0.17, 1.11)
    b.panel(ashlar, 0, 12.2, 0.19, 0.09, 3.66)
  }
  b.arch(frame, 0, 18.13, 0.13, 2.42, 4.5)
  b.arch(0x465570, 0, 18.33, 0.16, 2.1, 4.05)
  b.disk(gold, 0, 21.18, 0.19, 0.61)
  b.disk(trim, 0, 21.09, 0.21, 0.33)
  b.face(ashlar, [-0.68, 18.38, 0.23], [0.59, 18.38, 0.23], [0.28, 20.75, 0.23], [-0.34, 20.75, 0.23])
  b.disk(frame, 0, 24.29, 0.08, 1.08)
  b.disk(ivory, 0, 24.29, 0.11, 0.87)
  b.disk(gold, 0, 24.29, 0.14, 0.47)
  b.cross(26.23, 0.73)
}

function stiftsTurm(b, jesuit) {
  const w = jesuit ? 4.77 : 7.64
  const trimColor = jesuit ? lead : bronze
  const base = jesuit ? 23.2 : 27.1
  const top = base + (jesuit ? 5.2 : 6.74)
  b.box(ivory, 0, -4, 0, w, base + 4, w)
  b.box(jesuit ? ivory : 0xe7bd85, 0, base, 0, w, top - base, w)
  for (const y of [9.5, 17.16, base, top]) b.box(trimColor, 0, y, 0, w + 0.53, 0.48, w + 0.53)
  for (let i = 0; i < 4; i++) {
    const a = (i * pi) / 2
    b.at((-Math.sin(a) * w) / 2, (Math.cos(a) * w) / 2, a, () => {
      for (const s of mirror) {
        b.box(jesuit ? ashlar : 0xc48e51, s * (w / 2 - 0.36), 0, 0, 0.64, top, 0.34)
        b.box(trimColor, s * (w / 2 - 0.36), base + 0.56, 0.12, 0.9, 0.67, 0.47)
      }
      for (let y = 5; y < base - 2; y += 6.7) windowFrame(b, 0, y, 1, 1.47, jesuit ? ashlar : 0xd9a563)
      if (jesuit) b.lancet(0, base + 1, 1.7, 3.1, false)
      else {
        for (const s of mirror) b.lancet(s, base + 1.55, 1.44, 3.44, false)
        b.disk(ashlar, 0, top - 1.11, 0.12, 0.78)
        b.disk(dark, 0, top - 1.11, 0.14, 0.51)
      }
    })
  }
  const r = w * 0.56
  b.spin(plaster, 8, [
    [top + 0.34, r * 1.06],
    [top + 1.04, r],
    [top + 4.72, r],
    [top + 5.23, r * 1.1, trimColor],
  ])
  b.around(8, r, (i) => {
    if (i % 2) b.arch(glass, 0, top + 1.97, 0.06, 0.81, 1.94)
    else b.clock(top + 2.86, jesuit ? 0.86 : 1.24)
  })
  if (jesuit) {
    b.spin(seam, 16, [
      [top + 5.18, 2.76],
      [top + 6.6, 3.77],
      [top + 7.82, 3.94],
      [top + 9.32, 3.46, copper],
      [top + 10.2, 2.54],
      [top + 10.9, 0.67],
      [top + 14.28, 0.07],
    ])
    b.cross(top + 14.28)
  } else {
    b.spin(copper, 16, [
      [top + 5.22, 4.79],
      [top + 6.43, 4.19],
      [top + 7.21, 2.84, patina],
      [top + 8.15, 1.95],
      [top + 11.68, 1.95, dark],
      [top + 12, 2.41],
      [top + 12.42, 2.25, seam],
      [top + 13.19, 2.74],
      [top + 14.22, 2.38, patina],
      [top + 14.87, 0.76],
      [top + 16.06, 0.54],
      [top + 16.6, 1.32],
      [top + 17.25, 1.22],
      [top + 17.98, 0.24],
      [top + 20.55, 0.12],
    ])
    b.around(8, 2.08, () => b.box(patina, 0, top + 8.03, 0, 0.39, 3.85, 0.37))
    b.cross(top + 20.48)
  }
}

function stiftskirche(b, jesuit) {
  const width = jesuit ? 11.6 : 16
  const z = jesuit ? 1.96 : 0.25
  const end = jesuit ? 32.92 : 29.5
  b.box(ivory, end / 2, -5, z, end, 22.1, width)
  b.gable(0, end, z, width, 17.1, jesuit ? 24.36 : 25.13, ivory, jesuit ? lead : 0x875b45, slate, 29)
  for (const s of mirror) {
    b.at(end / 2, z + (s * width) / 2, s === 1 ? 0 : pi, () => {
      for (let i = -2; i <= 2; i++) {
        const x = (i * (end - 2)) / 5
        b.lancet(x, 4.85, 2.18, 6.08, false)
        b.disk(ashlar, x, 13.57, 0.05, 1.12)
        b.disk(glass, x, 13.57, 0.07, 0.87)
        b.box(plaster, x - 2.53, -3, 0.14, 0.64, 19.72, 0.89)
      }
    })
  }
  if (jesuit) {
    b.box(ivory, 3.45, -4, -5.7, 6.9, 20.78, 4)
    b.box(ivory, 35.9, -4, 0.56, 6.4, 19.35, 7.52)
    b.gable(31, 39.14, 0.56, 7.52, 15.35, 20.66, ivory, lead, slate)
    b.box(ivory, 36, 0, 6.76, 4.84, 14.3, 4.68)
    b.box(slate, 36, 14.3, 6.76, 5.13, 0.45, 4.92)
    b.at(36.12, 1.59, 0.096, () => stiftsTurm(b, true))
  } else {
    b.at(34.15, 0.54, 0, () => {
      b.spin(ivory, 10, [
        [-5, 5.73],
        [15.65, 5.73],
        [15.92, 5.98, lead],
        [18.54, 3.41, copper],
        [20.76, 3.41],
      ])
      b.around(10, 5.73, () => b.lancet(0, 7.85, 1.96, 6.36, false))
      b.around(10, 3.41, () => b.arch(glass, 0, 18.75, 0.09, 1.04, 1.74))
      b.spin(patina, 10, [
        [20.76, 3.74],
        [22.33, 1.44],
        [23.58, 1.44, ivory],
        [24.33, 0.58],
        [25.46, 0],
      ])
      b.cross(25.36, 0.63)
    })
    b.at(30.36, 5.78, 0, () => b.heightScale(0.83, () => stiftsTurm(b, false)))
  }
  b.at(0, 0.35, pi / 2, () => stiftsFront(b, jesuit))
}

function munzerturm(b) {
  // The round shaft supports a twelve-sided gallery on projecting corbels.
  b.spin(ivory, 36, [
    [-3, 5.08],
    [1.24, 5.08],
    [1.6, 4.92, plaster],
    [19.63, 4.92],
  ])
  b.around(12, 4.92, (i) => {
    if (i % 2) b.panel(dark, 0, 6.14, 0.18, 0.26, 1.52)
    if (i % 3 === 0) b.at(0, 0.17, 0, () => windowFrame(b, 0, 10.64, 0.73, 1.24))
    if (i % 3 === 1) b.at(0, 0.17, 0, () => windowFrame(b, 0, 14.44, 0.87, 1.28))
    b.box(ashlar, 1.29, 17.53, 0.1, 0.39, 0.61, 0.56)
    b.box(plaster, 1.33, 18.05, 0.32, 0.49, 0.71, 0.83)
    b.box(ivory, 1.4, 18.66, 0.35, 0.55, 0.7, 1.21)
  })
  b.spin(ivory, 12, [
    [19.17, 5.91],
    [19.43, 5.99, ashlar],
    [19.61, 5.84],
    [23.81, 5.84],
    [23.96, 5.91, lead],
    [24.13, 5.84],
    [26.48, 5.84],
    [26.7, 5.98, lead],
  ])
  b.around(12, 5.84, (i) => {
    b.arch(ashlar, 0, 19.65, 0.03, 1.19, 1.85)
    b.arch(dark, 0, 19.71, 0.05, 0.97, 1.61)
    b.panel(timber, 0, 20.52, 0.07, 1.02, 0.08)
    b.panel(timber, 0, 19.71, 0.09, 0.07, 1.61)
    if (i % 2) windowFrame(b, 0, 24.34, 1.18, 1.63, timber)
  })
  b.spin(copper, 12, [
    [26.72, 6.15],
    [31.97, 3.94],
    [32.18, 4, lead],
  ])
  b.around(12, 5.84, (i) => {
    if (i % 2) return
    b.box(ivory, 0, 26.67, -0.8, 2.77, 3.23, 1.84)
    b.face(ivory, [-1.385, 29.89, 0.12], [1.385, 29.89, 0.12], [0.78, 30.77, 0.12], [-0.78, 30.77, 0.12])
    b.face(patina, [-1.52, 29.89, 0.25], [1.52, 29.89, 0.25], [0, 31.72, 0.25])
    b.face(ivory, [-1.26, 29.86, 0.27], [1.26, 29.86, 0.27], [0, 31.41, 0.27])
    for (const s of mirror)
      b.face(copper, [s * 1.52, 29.89, 0.25], [0, 31.72, 0.25], [0, 31.72, -2], [s * 1.52, 29.89, -2])
    b.at(0, 0.12, 0, () => windowFrame(b, 0, 27.61, 1.23, 1.55, timber))
    b.box(gold, 0, 31.72, 0.18, 0.08, 0.71, 0.08)
  })
  b.spin(ivory, 8, [
    [31.98, 4.17],
    [35.42, 4.17],
    [35.59, 4.41, lead],
  ])
  b.around(8, 4.17, () => windowFrame(b, 0, 32.68, 1.28, 1.98, timber))
  b.spin(patina, 16, [
    [35.56, 4.53],
    [36.18, 4.09, copper],
    [43.52, 0.12],
  ])
  b.around(16, 4.53, (i) => {
    b.face(copper, [-0.055, 35.6, 0.01], [0.055, 35.6, 0.01], [0.034, 43.53, -4.18], [-0.034, 43.53, -4.18])
    if (i % 3 === 0) b.box(seam, 0, 37.54, -1.16, 0.5, 0.49, 0.45)
  })
  b.spin(gold, 10, [
    [43.49, 0.085],
    [44.12, 0.085],
    [44.4, 0.31],
    [44.64, 0.085],
    [45.15, 0],
  ])
  b.face(gold, [0, 45, 0], [1.37, 44.82, 0], [0, 44.62, 0])
}

function crenel(b, x, y) {
  b.box(ivory, x, y, 0, 1.21, 1.14, 0.69)
  b.box(red, x, y + 1.12, 0, 1.29, 0.19, 0.83)
}
function castle(b, keep, gate) {
  const sandstone = 0xe7d2b7
  b.passage(keep, 3.7, 10.5, sandstone, slate)
  for (const ring of [keep.outer, ...keep.holes]) {
    const inner = ring !== keep.outer
    eachWall(b, ring, (length, x, z) => {
      if (length < 3.6) return
      const n = Math.round(length / 3.82)
      b.at(0, 0, inner ? pi : 0, () => {
        b.box(ashlar, 0, 10.26, 0, length, 0.25, 0.3)
        for (let i = 0; i < n; i++) {
          const pos = length * ((i + 0.5) / n - 0.5)
          windowFrame(b, pos, 4.63, 0.93, 1.42)
          windowFrame(b, pos, 7.88, 1.02, 1.46)
          if (inner || (z < 264 && z > 255) || (z < 247 && x > -38)) b.arch(timber, pos, -0.23, 0.045, 2.3, 3.4)
        }
      })
    })
  }
  // Hipped wings surround the irregular inner courtyard.
  const ridges = [
    [
      [-60.85, 226.64],
      [-54, 247.38],
      [-38.86, 249.2],
      [-46.87, 232.15],
      [-53.33, 229.24],
      [-47.62, 246.55],
    ],
    [
      [-60.85, 226.64],
      [-19.53, 215.71],
      [-16.18, 226.05],
      [-46.87, 232.15],
      [-53.33, 229.24],
      [-23, 222.05],
    ],
    [
      [-35.25, 230.33],
      [-25.57, 254.3],
      [-16.99, 248.44],
      [-25.1, 228.76],
      [-30.2, 229.12],
      [-20.67, 250.9],
    ],
    [
      [-25.57, 254.3],
      [-17.95, 265.99],
      [-10.29, 261.74],
      [-12.93, 246.46],
      [-19, 251.43],
      [-14.43, 261.5],
    ],
    [
      [-54, 247.38],
      [-45.05, 261.13],
      [-35.84, 255.68],
      [-38.86, 249.2],
      [-47.62, 246.55],
      [-41.7, 258.43],
    ],
  ]
  for (const [a, c, d, e, l, r] of ridges) {
    const low = ([x, z]) => [x, 10.5, z],
      high = ([x, z]) => [x, 15, z]
    b.face(slate, low(a), low(c), high(r), high(l))
    b.face(lead, low(d), low(e), high(l), high(r))
    b.face(lead, low(e), low(a), high(l))
    b.face(slate, low(c), low(d), high(r))
  }
  const rampart = [
    [-33.19, 292.04],
    [-48.04, 262.8],
    [-35.84, 255.68],
    [-29.05, 268.71],
    [-30.74, 270],
    [-27.9, 273.47],
    [-17.95, 265.99],
    [-10.29, 261.74],
    [-9.76, 277.31],
    [-23.36, 286.38],
  ]
  b.plan({ outer: rampart }, 10.5, 16.23, ivory, lead)
  eachWall(b, rampart, (length) => {
    b.box(ashlar, 0, 15.78, 0, length + 0.28, 0.23, 0.47)
    b.box(ivory, 0, 16.19, 0, length + 0.28, 0.52, 0.62)
    const n = Math.max(1, Math.round(length / 2.39))
    for (let j = 0; j < n; j++) {
      const x = length * ((j + 0.5) / n - 0.5)
      crenel(b, x, 16.69)
      if (j % 2) windowFrame(b, x, 12.25, 0.84, 1.43)
    }
  })
  b.at(-44.11, 263.83, 0, () => {
    b.spin(ivory, 20, [
      [0, 4.08],
      [16.18, 4.08],
      [16.32, 4.31, ashlar],
      [16.73, 4.31],
    ])
    b.around(11, 4.09, () => crenel(b, 0, 16.69))
  })
  b.at(-25.65, 290.55, 0, () => munzerturm(b))
  b.passage(gate, 5.36, 16.81, ivory, lead)
  for (const [x, z, angle] of [
    [-4.47, 268.23, pi - 0.221],
    [-4.33, 274.81, -0.428],
  ]) {
    b.at(x, z, angle, () => {
      openArch(b, angle < 0 ? 2.2 : 2.05, 3.22, ashlar)
      b.box(lead, 0, 16.55, 0.02, 11.02, 0.32, 0.46)
      for (const s of mirror) {
        for (const y of [6.15, 9.73, 13.4]) windowFrame(b, s * 3.48, y, 1.06, 1.63)
        b.panel(ashlar, s * 0.79, 6.46, 0.06, 1.49, 2.33)
        b.panel(red, s * 0.79, 6.65, 0.09, 1.15, 1.86)
        b.panel(ivory, s * 0.79, 7.21, 0.12, 1.15, 0.59)
      }
    })
  }
  const peak = [-4.33, 21.15, 271.44]
  for (let i = 0; i < gate.outer.length; i++) {
    const [x, z] = gate.outer[i],
      [u, v] = gate.outer[(i + 1) % gate.outer.length]
    b.face(red, [x, 16.81, z], [u, 16.81, v], peak)
  }
}

function salvator(b) {
  const nave = [
    [-6.75, -6.7],
    [7.8, -6.7],
    [7.8, 8],
    [-6.75, 8],
  ]
  const choir = [
    [7, -4.65],
    [14, -4.88],
    [17.35, -2],
    [17.18, 2.52],
    [14.9, 5.53],
    [7, 6.21],
  ]
  b.plan({ outer: nave }, -3, 14, ivory)
  b.gable(-6.75, 7.8, 0.65, 14.7, 14, 20.54, ivory, slate, lead, 12)
  b.plan({ outer: choir }, -3, 13.43, ivory)
  for (let i = 0; i < 5; i++) {
    const [x, z] = choir[i],
      [u, v] = choir[i + 1]
    b.face(slate, [x, 13.43, z], [u, 13.43, v], [7, 19.65, 0.65])
    b.at((x + u) / 2, (z + v) / 2, Math.atan2(v - z, u - x) + pi, () => {
      b.lancet(0, 4.55, 1.58, 6.39)
      b.box(ashlar, 0, 13.09, 0, Math.hypot(u - x, v - z) + 0.19, 0.28, 0.41)
    })
  }
  for (const s of mirror) {
    b.at(0.5, s === 1 ? 8 : -6.7, s === 1 ? 0 : pi, () => {
      for (const x of [-7, 0, 7]) {
        b.box(plaster, x, -2, 0.18, 0.84, 14.71, 0.8)
        b.box(ashlar, x, -2, 0.32, 1, 6.1, 1.02)
        b.box(lead, x, 12.7, 0.18, 0.89, 0.24, 0.87)
      }
      for (const x of [-3.6, 3.6]) b.lancet(x, 4.43, 1.88, 7.12)
    })
  }
  b.at(-6.75, 0.65, pi / 2, () => {
    b.portal(0, 2.21, 3.66, true)
    b.lancet(0, 5.73, 2.65, 6.65)
  })
  b.at(-4.92, -5, 0, () => {
    b.box(ivory, 0, -2, 0, 3.62, 17.42, 3.28)
    b.spin(slate, 8, [
      [15.39, 2.16],
      [15.78, 1.66],
      [19.41, 1.66],
      [19.66, 1.87],
      [24.33, 0],
    ])
    b.around(8, 1.66, () => b.arch(dark, 0, 15.95, 0.04, 0.89, 3.21))
    b.cross(24.28, 0.6)
  })
}

function spital(b) {
  const ochre = 0xe7b360
  b.box(ochre, 0.42, -3, 0.16, 24.27, 16.9, 11.67)
  b.gable(-11.72, 12.56, 0.16, 11.67, 13.9, 20.71, ochre, 0x904933, lead)
  for (const s of mirror) {
    b.at(0.4, 0.16 + 5.835 * s, s === 1 ? 0 : pi, () => {
      for (const x of [-8, -2.62, 2.62, 8]) b.lancet(x, 4.68, 1.96, 6.21, false)
      b.box(trim, 0, 12.9, 0, 24.53, 0.39, 0.39)
    })
  }
  b.at(-11.72, 0.16, pi / 2, () => {
    b.portal(0, 2.71, 3.47)
    b.lancet(0, 5.32, 1.87, 5.02, false)
    for (const s of mirror) {
      b.lancet(3.57 * s, 1.47, 1.16, 1.87, false)
      b.disk(trim, 2.3 * s, 15.74, 0.06, 0.65)
      b.disk(glass, 2.3 * s, 15.74, 0.08, 0.51)
    }
    b.box(trim, 0, 12.9, 0, 11.94, 0.39, 0.42)
    b.disk(ashlar, 0, 13.57, 0.02, 3.79, 1.11)
    b.disk(0xe4c695, 0, 13.57, 0.03, 3.52, 0.9)
    b.clock(17, 1.03)
    b.cross(20.8, 0.63)
  })
  b.at(-9, 8.2, 0, () => {
    b.box(ochre, 0, -3, 0, 3.93, 19.65, 4.32)
    b.spin(plaster, 8, [
      [16.52, 2.73],
      [16.95, 2.38],
      [20.76, 2.38],
      [20.99, 2.61, ashlar],
    ])
    b.around(8, 2.38, () => b.arch(dark, 0, 17.23, 0.04, 1.16, 3.08))
    b.spin(slate, 16, [
      [20.96, 2.5],
      [21.5, 2.96],
      [22.87, 2.71],
      [23.74, 2.12],
      [24.23, 0.84],
      [24.81, 1.31],
      [25.23, 0.79],
      [27.43, 0.05],
    ])
    b.cross(27.38, 0.67)
  })
}

function franziskaner(b) {
  b.box(ivory, 0.5, -3, 0, 38.13, 15.53, 16.31)
  b.gable(-18.56, 19.56, 0, 16.31, 12.53, 22.17, ivory, 0x745a4c, lead, 29)
  b.box(ivory, -4.61, -2, 9.98, 9.55, 11.34, 3.84)
  b.gable(-9.38, 0.17, 9.98, 3.84, 9.34, 11.53, ivory, lead, slate)
  for (const s of mirror) {
    b.at(0.5, s * 8.15, s === 1 ? 0 : pi, () => {
      for (const x of [-15, -9, -3, 3, 9, 15]) b.lancet(x, 5.27, 2.21, 5.48, false)
    })
  }
  b.at(-18.57, 0, pi / 2, () => {
    b.portal(0, 2.44, 4)
    b.box(ashlar, 0, 4.29, 0, 3.62, 0.31, 0.81)
    b.face(lead, [-2.08, 4.6, 0.33], [2.08, 4.6, 0.33], [0, 6.13, 0.33])
    b.face(plaster, [-1.71, 4.6, 0.36], [1.71, 4.6, 0.36], [0, 5.79, 0.36])
    b.lancet(0, 6, 1.55, 3.71, false)
    for (const s of mirror) {
      b.disk(ashlar, 4.46 * s, 2.83, 0.08, 1.14, 0.91)
      b.disk(glass, 4.46 * s, 2.83, 0.09, 0.92, 0.72)
      b.disk(glass, 3 * s, 14.49, 0.07, 0.45, 0.71)
    }
    b.box(ashlar, 0, 12.44, 0, 16.47, 0.15, 0.37)
    b.disk(ashlar, 0, 16.2, 0.06, 1.11)
    b.disk(glass, 0, 16.2, 0.08, 0.81)
  })
  b.at(-5.3, 0, 0, () => {
    b.box(timber, 0, 19, 0, 2.31, 5.34, 2.31)
    b.around(4, 1.64, () => b.arch(dark, 0, 22.05, 0.05, 1.13, 1.97))
    b.spin(copper, 4, [
      [24.23, 1.98],
      [25, 2.16],
      [25.67, 1.62],
      [26.54, 0],
    ])
    b.cross(26.5, 0.57)
  })
}

export function createLandmarks(data, heightAt) {
  const buildings = new Map(data.buildings.map((b) => [b.id, b]))
  const group = new THREE.Group()
  const skipIds = new Set()
  const stone = pbrSet('stone')
  const material = new THREE.MeshStandardMaterial({
    map: stone.map,
    normalMap: stone.normalMap,
    roughnessMap: stone.roughnessMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughness: 0.86,
    metalness: 0.06,
    vertexColors: true,
    side: THREE.DoubleSide,
  })
  function site(name, ids, x, z, angle, draw) {
    const builder = new Builder()
    builder.at(x, z, angle, () => draw(builder))
    const mesh = builder.mesh(material)
    mesh.position.y = heightAt(x, z)
    mesh.name = name
    group.add(mesh)
    for (const id of ids) skipIds.add(id)
    return mesh
  }
  site('Pfarrkirche St. Nikolaus', ['w47698398', 'w1255684299'], -60, 18, 0.166, nikolaus)
  site('Rathaus', ['w66452217'], -69.84, -21.54, 0.224, rathaus).scale.y = 0.935
  const shops = ['w122564612', 'w106083170', 'w106083179', 'w1332468827']
  const plaza = site('Josefskirche', shops, 0, 0, 0, (b) =>
    stadtplatz(b, ...shops.slice(0, 3).map((id) => buildings.get(id)))
  )
  plaza.position.y = heightAt(-22, 8)
  plaza.scale.y = 0.86
  site('Jesuitenkirche', ['w64801554', 'w1318517891'], 173, 26, -0.13, (b) => stiftskirche(b, true)).scale.y = 0.877
  site('Herz-Jesu-Basilika', ['w64801553', 'w1332056305'], 144, 62, 1.365, (b) => stiftskirche(b, false))
  const mint = ['r1635120', 'w114890533', 'w114890537']
  const castleMesh = site('Burg Hasegg', mint, 0, 0, 0, (b) =>
    castle(b, buildings.get(mint[0]), buildings.get(mint[1]))
  )
  castleMesh.position.y = heightAt(-25, 271)
  site('Salvatorkirche', ['w106795077', 'w1318517889'], -192, 58, 0.475, salvator)
  site('Heilig-Geist-Kirche', ['w114892695', 'w1318517890'], 95, 174, 0.112, spital)
  site('Franziskanerkirche', ['w440672728'], -108.5, -203, -1.525, franziskaner)
  return { group, skipIds }
}
