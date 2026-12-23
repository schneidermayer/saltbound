import { clamp, inside, heightAt } from './geometry.js'
import { bounds, crossings } from './terrain.js'

// Ground collision is polygon-exact, with broad-phase culling in 12 m cells.
// The air corridor uses conservative height ceilings extending past each roof.
const cell = (x, z) => Math.floor(x / 12) + Math.floor(z / 12) * 512
const bellTowers = {
  w1255684299: 70,
  w1318517889: 38,
  w1318517890: 32,
  w1318517891: 54,
  w1332056305: 55,
  w1332468827: 38,
  w47698398: 39,
  w64801553: 43,
  w64801554: 43,
  w440672728: 30,
  w106795077: 29,
  w114892695: 24,
  r1635120: 22,
}
function near(x, z, ring, r) {
  const rr = r * r
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[j],
      b = ring[i]
    const dx = b[0] - a[0],
      dz = b[1] - a[1]
    const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1)
    if ((x - a[0] - t * dx) ** 2 + (z - a[1] - t * dz) ** 2 < rr) return true
  }
  return false
}

export function navigation(data, heights, obstacles) {
  const cells = new Map(),
    cover = new Map()
  function index(map, x0, z0, x1, z1, item) {
    for (let i = Math.floor(x0 / 12); i <= Math.floor(x1 / 12); i++)
      for (let j = Math.floor(z0 / 12); j <= Math.floor(z1 / 12); j++) {
        const key = i + 512 * j
        if (!map.has(key)) map.set(key, [])
        map.get(key).push(item)
      }
  }
  function ceiling(x0, z0, x1, z1, h) {
    const margin = 6
    // Mark all four corners of covered cells, so interpolation never
    // underestimates a roof and approaching it has a continuous climb.
    for (let i = Math.floor((x0 - margin) / 12); i <= Math.floor((x1 + margin) / 12) + 1; i++)
      for (let j = Math.floor((z0 - margin) / 12); j <= Math.floor((z1 + margin) / 12) + 1; j++) {
        const k = i + j * 512
        cover.set(k, Math.max(h, cover.get(k) ?? -Infinity))
      }
  }
  for (const b of data.buildings) {
    const xs = b.outer.map((p) => p[0]),
      zs = b.outer.map((p) => p[1])
    const x0 = Math.min(...xs),
      z0 = Math.min(...zs),
      x1 = Math.max(...xs),
      z1 = Math.max(...zs)
    const h = bellTowers[b.id] ?? heights[b.id]?.[1] ?? 22
    ceiling(x0, z0, x1, z1, heightAt((x0 + x1) / 2, (z0 + z1) / 2) + h + 4)
    for (const part of b.parts ?? [b]) index(cells, x0 - 2, z0 - 2, x1 + 2, z1 + 2, part)
  }
  ceiling(-32, 283, -19, 296, 38)
  for (const [x, z, r, h = 3] of obstacles) {
    const size = r + 2
    index(cells, x - size, z - size, x + size, z + size, { x, z, r })
    if (h > 4) ceiling(x - r, z - r, x + r, z + r, heightAt(x, z) + h + 1)
  }

  const [x0, x1, z0, z1] = bounds
  const decks = crossings.map((d) => ({ ...d, dx: Math.cos(d.yaw), dz: Math.sin(d.yaw) }))
  const water = data.areas.find((a) => a.tags.name === 'Inn').outer
  function blocked(x, z, r = 0.4) {
    if (x < x0 || x > x1 || z < z0 || z > z1) return true
    if (x < -1530 || z > 262) {
      for (const deck of decks) {
        const a = x - deck.x,
          b = z - deck.z
        if (Math.abs(a * deck.dx + b * deck.dz) > deck.half) continue
        const offset = Math.abs(a * deck.dz - b * deck.dx)
        if (offset < 5.4) return offset + r > 4.42
      }
      if (inside(x, z, water)) return true
    }
    const list = cells.get(cell(x, z))
    if (!list) return false
    for (const shape of list) {
      if (shape.r !== undefined) {
        if ((x - shape.x) ** 2 + (z - shape.z) ** 2 < (shape.r + r) ** 2) return true
      } else {
        const { outer, holes } = shape
        if (near(x, z, outer, r)) return true
        if (!inside(x, z, outer)) continue
        let hit = true
        for (const hole of holes)
          if (inside(x, z, hole) && !near(x, z, hole, r)) {
            hit = false
            break
          }
        if (hit) return true
      }
    }
    return false
  }
  function roofAt(x, z) {
    const h = heightAt(x, z)
    const i = cell(x, z),
      u = x / 12 - Math.floor(x / 12),
      v = z / 12 - Math.floor(z / 12)
    const north = (1 - u) * (cover.get(i) ?? h) + u * (cover.get(i + 1) ?? h)
    const south = (1 - u) * (cover.get(i + 512) ?? h) + u * (cover.get(i + 513) ?? h)
    return Math.max(h, (1 - v) * north + v * south)
  }
  return { blocked, roofAt }
}
