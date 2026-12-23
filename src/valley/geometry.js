import * as T from 'three'

export const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
function smooth(x) {
  const t = clamp(x, 0, 1)
  return t * t * (3 - 2 * t)
}

function elevation(x, z) {
  const east = clamp(0.008 * x - 0.052 * z, -11, 7)
  if (x >= -540) return east
  const west = smooth((-540 - x) / 110)
  const hill = 5.8 * Math.sin(x * 0.033) + 4.2 * Math.sin(z * 0.038 + x * 0.009) + 3 * Math.cos(0.017 * x + 0.044 * z)
  const rough = smooth((x + 1330) / 110) * smooth((Math.abs(z) - 62) / 146) * smooth((278 - z) / 75)
  const bank = smooth((-x - 1650) / 250)
  const base = -7 + rough * hill + smooth((-z - 148) / 408) * (67 + hill * 1.8) + bank * (30 + hill * 1.5)
  const plateau = 1 - smooth((Math.hypot(x + 1000, z + 140) - 53) / 70)
  const y = base * (1 - plateau) + 3 * plateau
  return east * (1 - west) + west * y
}

// Sample the rendered plane once. Interpolate each triangle exactly as the
// GPU does, keeping boots, props and ground effects attached to steep slopes.
export const terrainGrid = { width: 3200, depth: 1600, nx: 400, nz: 200, x: -660, z: 120 }
const { width, depth, nx, nz, x: originX, z: originZ } = terrainGrid
const left = originX - width / 2,
  north = originZ - depth / 2,
  stride = nx + 1
const samples = new Float32Array(stride * (nz + 1))
for (let j = 0; j <= nz; j++)
  for (let i = 0; i <= nx; i++) {
    samples[j * stride + i] = elevation(left + (i * width) / nx, north + (j * depth) / nz)
  }
export function heightAt(x, z) {
  const u = ((x - left) * nx) / width,
    v = ((z - north) * nz) / depth
  if (u < 0 || u >= nx || v < 0 || v >= nz) return elevation(x, z)
  const i = Math.floor(u),
    j = Math.floor(v),
    a = u - i,
    b = v - j,
    k = i + j * stride
  if (a + b <= 1) return samples[k] * (1 - a - b) + samples[k + 1] * a + samples[k + stride] * b
  return samples[k + stride + 1] * (a + b - 1) + samples[k + 1] * (1 - b) + samples[k + stride] * (1 - a)
}

export function random(seed) {
  let s = seed >>> 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
}

export function inside(x, z, ring) {
  let result = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = ring[i],
      [c, d] = ring[j]
    if (b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a) result = !result
  }
  return result
}

export function triangles({ outer, holes = [] }) {
  const vecs = (ring) => ring.map(([x, z]) => new T.Vector2(x, z))
  const points = [outer, ...holes].flat()
  return T.ShapeUtils.triangulateShape(vecs(outer), holes.map(vecs)).map((t) => t.map((i) => points[i]))
}

// Static scenery shares buffers. Each flat face gets its own normal and UVs.
export class Batch {
  pos = []
  colors = []
  uv = []
  tri(a, b, c, col, u = [0, 0], v = [1, 0], w = [1, 1]) {
    const color = col.isColor ? col : new T.Color(col)
    this.pos.push(...a, ...b, ...c)
    for (let i = 0; i < 3; i++) this.colors.push(color.r, color.g, color.b)
    this.uv.push(...u, ...v, ...w)
  }
  quad(a, b, c, d, col, u = [0, 0], v = [0, 1], w = [1, 1], f = [1, 0]) {
    this.tri(a, b, c, col, u, v, w)
    this.tri(c, d, a, col, w, f, u)
  }
  box(x, y, z, width, h, depth, col, angle = 0) {
    const dx = Math.cos(angle),
      dz = Math.sin(angle)
    const p = (u, v, w) => [x + width * u * dx - depth * w * dz, y + h * v, z + width * u * dz + depth * w * dx]
    const corners = [
      [-0.5, -0.5],
      [0.5, -0.5],
      [0.5, 0.5],
      [-0.5, 0.5],
    ]
    const top = corners.map(([u, w]) => p(u, 0.5, w)),
      bottom = corners.map(([u, w]) => p(u, -0.5, w))
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      this.quad(bottom[i], top[i], top[j], bottom[j], col)
    }
    this.quad(top[0], top[3], top[2], top[1], col)
    this.quad(...bottom, col)
  }
  cylinder(x, y, z, r1, r2, h, n, col) {
    const point = (i, r, dy) => [
      x + Math.cos((i * Math.PI * 2) / n) * r,
      y + dy,
      z + Math.sin((i * Math.PI * 2) / n) * r,
    ]
    for (let i = 0; i < n; i++) {
      const a = point(i, r1, 0),
        b = point(i, r2, h),
        c = point(i + 1, r2, h),
        d = point(i + 1, r1, 0)
      if (r2) {
        this.tri(a, b, c, col)
        this.tri([x, y + h, z], c, b, col)
      }
      this.tri(a, c, d, col)
    }
  }
  mesh(group, map = null, cast = true, options = {}) {
    if (!this.pos.length) return
    const g = new T.BufferGeometry()
    for (const [k, v, n] of [
      ['position', this.pos, 3],
      ['color', this.colors, 3],
      ['uv', this.uv, 2],
    ])
      g.setAttribute(k, new T.Float32BufferAttribute(v, n))
    g.computeVertexNormals()
    const m = new T.Mesh(
      g,
      new T.MeshStandardMaterial({
        vertexColors: true,
        map,
        roughness: 0.86,
        metalness: 0.04,
        ...options,
      })
    )
    m.receiveShadow = true
    m.castShadow = cast
    group.add(m)
    this.pos = this.colors = this.uv = null
    return m
  }
}

export function canvasTexture(width, height, paint) {
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  paint(c.getContext('2d'), width, height)
  const texture = new T.CanvasTexture(c)
  texture.colorSpace = T.SRGBColorSpace
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.anisotropy = 4
  return texture
}
